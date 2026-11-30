"""
PySpark ingestion & MongoDB bulk-upsert job.

Usage:
  python pipeline/spark_ingest.py --mode ingest-raw --storage local
  python pipeline/spark_ingest.py --mode upsert-scores --storage local
  python pipeline/spark_ingest.py --mode ingest-raw --storage hdfs
"""
import argparse
import sys
from pathlib import Path
from typing import List

from pymongo import MongoClient, UpdateOne

sys.path.insert(0, str(Path(__file__).resolve().parents[1]))
from pipeline.config import (
    build_spark_session,
    get_pipeline_paths,
    read_parquet_safe,
    write_parquet_safe,
)


def ingest_raw_to_parquet(storage: str) -> None:
    from pyspark.sql import functions as F
    from pyspark.sql.types import BooleanType, DoubleType, IntegerType

    paths = get_pipeline_paths(storage)
    spark = build_spark_session("ChurnScope-IngestRaw", storage)

    try:
        print(f"[spark_ingest] Reading raw CSV from: {paths.raw_csv}")
        df = spark.read.option("header", "true").option("inferSchema", "false").csv(paths.raw_csv)

        cleaned = (
            df.withColumn("auto_pay", F.lower(F.col("auto_pay")).isin("true", "1", "yes").cast(BooleanType()))
            .withColumn("tenure_months", F.col("tenure_months").cast(IntegerType()))
            .withColumn("monthly_charges", F.col("monthly_charges").cast(DoubleType()))
            .withColumn("total_charges", F.col("total_charges").cast(DoubleType()))
            .withColumn("support_tickets_90d", F.col("support_tickets_90d").cast(IntegerType()))
            .withColumn("avg_weekly_usage_hours", F.col("avg_weekly_usage_hours").cast(DoubleType()))
            .withColumn("usage_trend_pct", F.col("usage_trend_pct").cast(DoubleType()))
            .withColumn("days_since_last_login", F.col("days_since_last_login").cast(IntegerType()))
            .withColumn("churn_label", F.col("churn_label").cast(IntegerType()))
            .dropna(subset=["customer_id", "tenure_months", "monthly_charges", "churn_label"])
            .withColumn("ingested_at", F.current_timestamp())
        )

        row_count = cleaned.count()
        print(f"[spark_ingest] Writing {row_count:,} cleaned rows to Parquet: {paths.raw_parquet}")
        write_parquet_safe(cleaned, paths.raw_parquet, partition_by=["region"], storage_mode=storage)
        print("[spark_ingest] Raw Parquet ingestion complete.")
    finally:
        spark.stop()


def upsert_scored_parquet_to_mongodb(storage: str, batch_size: int = 2000) -> None:
    paths = get_pipeline_paths(storage)
    spark = build_spark_session("ChurnScope-UpsertScores", storage)

    try:
        print(f"[spark_ingest] Reading scored Parquet from: {paths.scored_parquet}")
        df = read_parquet_safe(spark, paths.scored_parquet, storage_mode=storage)
        total = df.count()
        print(f"[spark_ingest] Upserting {total:,} scored records into MongoDB ({paths.mongodb_db})...")

        client = MongoClient(paths.mongodb_uri, serverSelectionTimeoutMS=5000)
        db = client[paths.mongodb_db]

        customer_ops: List[UpdateOne] = []
        pred_ops: List[UpdateOne] = []
        processed = 0

        for row in df.toLocalIterator():
            doc = row.asDict(recursive=True)
            cust_id = doc["customer_id"]
            customer_ops.append(
                UpdateOne(
                    {"customer_id": cust_id},
                    {
                        "$set": {
                            "churn_probability": float(doc["churn_probability"]),
                            "risk_level": str(doc["risk_level"]),
                            "model_version": str(doc["model_version"]),
                            "last_scored_at": doc["last_scored_at"],
                        }
                    },
                    upsert=False,
                )
            )
            pred_ops.append(
                UpdateOne(
                    {"customer_id": cust_id, "model_version": str(doc["model_version"])},
                    {
                        "$set": {
                            "customer_id": cust_id,
                            "churn_probability": float(doc["churn_probability"]),
                            "risk_level": str(doc["risk_level"]),
                            "model_version": str(doc["model_version"]),
                            "predicted_at": doc["last_scored_at"],
                            "requested_by": "spark_ingest_upsert",
                        }
                    },
                    upsert=True,
                )
            )

            if len(customer_ops) >= batch_size:
                db.customers.bulk_write(customer_ops, ordered=False)
                db.predictions.bulk_write(pred_ops, ordered=False)
                processed += len(customer_ops)
                customer_ops.clear()
                pred_ops.clear()

        if customer_ops:
            db.customers.bulk_write(customer_ops, ordered=False)
            db.predictions.bulk_write(pred_ops, ordered=False)
            processed += len(customer_ops)

        client.close()
        print(f"[spark_ingest] Bulk upsert complete ({processed:,} records synced to MongoDB).")
    finally:
        spark.stop()


def main() -> None:
    parser = argparse.ArgumentParser(description="ChurnScope PySpark Ingestion & MongoDB Sync")
    parser.add_argument("--mode", choices=["ingest-raw", "upsert-scores"], default="ingest-raw")
    parser.add_argument("--storage", choices=["local", "hdfs"], default="local")
    args = parser.parse_args()

    if args.mode == "ingest-raw":
        ingest_raw_to_parquet(args.storage)
    else:
        upsert_scored_parquet_to_mongodb(args.storage)


if __name__ == "__main__":
    main()
