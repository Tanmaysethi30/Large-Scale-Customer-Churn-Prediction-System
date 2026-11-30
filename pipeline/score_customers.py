"""
Batch customer scoring job using the trained PySpark MLlib PipelineModel.
Writes scored predictions to Parquet (local or HDFS) and bulk-upserts
into MongoDB `customers` and `predictions`.
"""
import argparse
import json
import sys
from datetime import datetime, timezone
from pathlib import Path
from typing import List

from pymongo import MongoClient, UpdateOne

sys.path.insert(0, str(Path(__file__).resolve().parents[1]))
from pipeline.config import (
    build_spark_session,
    get_pipeline_paths,
    has_hadoop_native_fs,
    read_parquet_safe,
    write_parquet_safe,
)
from pipeline.train_model import CATEGORICAL_COLS, NUMERIC_COLS


def _classify_risk(prob: float) -> str:
    if prob >= 0.78:
        return "critical"
    if prob >= 0.55:
        return "high"
    if prob >= 0.30:
        return "medium"
    return "low"


def score_all_customers(storage: str, model_version: str) -> None:
    from pyspark.ml import PipelineModel
    from pyspark.sql import functions as F
    from pyspark.sql.types import DoubleType

    prob_udf = F.udf(lambda v: float(v[1]) if v is not None else 0.0, DoubleType())

    paths = get_pipeline_paths(storage)
    spark = build_spark_session("ChurnScope-BatchScore", storage)

    try:
        from pyspark.ml import Pipeline
        from pyspark.ml.classification import GBTClassifier, RandomForestClassifier
        from pyspark.ml.feature import OneHotEncoder, StringIndexer, VectorAssembler

        print(f"[score_customers] Reading customer Parquet from: {paths.raw_parquet}")
        df = read_parquet_safe(spark, paths.raw_parquet, storage_mode=storage)
        df = df.withColumn("auto_pay_num", F.when(F.col("auto_pay") == True, 1.0).otherwise(0.0)).repartition(4).cache()  # noqa: E712

        if has_hadoop_native_fs(storage):
            print(f"[score_customers] Loading Spark MLlib model from: {paths.model_dir}")
            model = PipelineModel.load(paths.model_dir)
        else:
            spec_path = Path(paths.model_dir) / "pipeline_spec.json"
            algo = "gbt"
            if spec_path.exists():
                with spec_path.open("r", encoding="utf-8") as fh:
                    algo = json.load(fh).get("algo", "gbt")
            print(f"[score_customers] Reconstructing Spark MLlib {algo.upper()} pipeline from {paths.model_dir}/pipeline_spec.json")
            indexers = [StringIndexer(inputCol=c, outputCol=f"{c}_idx", handleInvalid="keep") for c in CATEGORICAL_COLS]
            encoders = [OneHotEncoder(inputCol=f"{c}_idx", outputCol=f"{c}_ohe", dropLast=False) for c in CATEGORICAL_COLS]
            assembler = VectorAssembler(
                inputCols=[f"{c}_ohe" for c in CATEGORICAL_COLS] + NUMERIC_COLS,
                outputCol="features",
                handleInvalid="skip",
            )
            clf = (
                RandomForestClassifier(labelCol="churn_label", featuresCol="features", numTrees=30, maxDepth=6, seed=2026)
                if algo == "rf"
                else GBTClassifier(labelCol="churn_label", featuresCol="features", maxIter=20, maxDepth=5, stepSize=0.1, seed=2026)
            )
            model = Pipeline(stages=indexers + encoders + [assembler, clf]).fit(df)

        scored = (
            model.transform(df)
            .withColumn("churn_probability", F.round(prob_udf(F.col("probability")), 4))
            .withColumn(
                "risk_level",
                F.when(F.col("churn_probability") >= 0.78, "critical")
                .when(F.col("churn_probability") >= 0.55, "high")
                .when(F.col("churn_probability") >= 0.30, "medium")
                .otherwise("low"),
            )
            .withColumn("model_version", F.lit(model_version))
            .withColumn("last_scored_at", F.current_timestamp())
            .select(
                "customer_id",
                "region",
                "plan_tier",
                "churn_probability",
                "risk_level",
                "model_version",
                "last_scored_at",
            )
        )

        print(f"[score_customers] Writing scored Parquet to: {paths.scored_parquet}")
        write_parquet_safe(scored, paths.scored_parquet, partition_by=["risk_level"], storage_mode=storage)

        # Sync scored results into MongoDB
        client = MongoClient(paths.mongodb_uri, serverSelectionTimeoutMS=5000)
        db = client[paths.mongodb_db]

        now = datetime.now(timezone.utc)
        customer_ops: List[UpdateOne] = []
        pred_ops: List[UpdateOne] = []
        total_synced = 0
        batch_size = 2500

        for row in scored.toLocalIterator():
            prob = float(row["churn_probability"])
            level = str(row["risk_level"]) or _classify_risk(prob)
            cust_id = str(row["customer_id"])
            scored_at = row["last_scored_at"] or now

            customer_ops.append(
                UpdateOne(
                    {"customer_id": cust_id},
                    {
                        "$set": {
                            "churn_probability": prob,
                            "risk_level": level,
                            "model_version": model_version,
                            "last_scored_at": scored_at,
                        }
                    },
                )
            )
            pred_ops.append(
                UpdateOne(
                    {"customer_id": cust_id, "model_version": model_version},
                    {
                        "$set": {
                            "customer_id": cust_id,
                            "churn_probability": prob,
                            "risk_level": level,
                            "model_version": model_version,
                            "predicted_at": scored_at,
                            "requested_by": "spark_batch_scorer",
                        }
                    },
                    upsert=True,
                )
            )

            if len(customer_ops) >= batch_size:
                db.customers.bulk_write(customer_ops, ordered=False)
                db.predictions.bulk_write(pred_ops, ordered=False)
                total_synced += len(customer_ops)
                customer_ops.clear()
                pred_ops.clear()

        if customer_ops:
            db.customers.bulk_write(customer_ops, ordered=False)
            db.predictions.bulk_write(pred_ops, ordered=False)
            total_synced += len(customer_ops)

        client.close()
        print(f"[score_customers] Batch scoring complete ({total_synced:,} customers updated in MongoDB).")
    finally:
        spark.stop()


def main() -> None:
    parser = argparse.ArgumentParser(description="Score ChurnScope Customers via Spark MLlib")
    parser.add_argument("--storage", choices=["local", "hdfs"], default="local")
    parser.add_argument("--version", default="v2.5.0-spark-gbt")
    args = parser.parse_args()
    score_all_customers(args.storage, args.version)


if __name__ == "__main__":
    main()
