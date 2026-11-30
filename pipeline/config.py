"""
Storage & path resolution for the ChurnScope PySpark pipeline.
Supports `local` mode (no Hadoop cluster required) and `hdfs` mode
for running against a live Hadoop NameNode.
"""
import os
import shutil
from dataclasses import dataclass
from pathlib import Path
from typing import List, Optional
from dotenv import load_dotenv

ROOT_DIR = Path(__file__).resolve().parents[1]
load_dotenv(ROOT_DIR / ".env")

HDFS_NAMENODE = os.getenv("HDFS_NAMENODE", "hdfs://namenode:9000")
HDFS_BASE_PATH = f"{HDFS_NAMENODE}/churnscope"


@dataclass(frozen=True)
class PipelinePaths:
    storage_mode: str
    raw_csv: str
    raw_parquet: str
    scored_parquet: str
    model_dir: str
    artifact_json: str
    mongodb_uri: str
    mongodb_db: str


def get_pipeline_paths(storage_mode: str = "local") -> PipelinePaths:
    mongodb_uri = os.getenv("MONGODB_URI", "mongodb://localhost:27017")
    mongodb_db = os.getenv("MONGODB_DB", "churnscope")
    artifact_json = str(ROOT_DIR / "data" / "model_artifact.json")

    if storage_mode == "hdfs":
        return PipelinePaths(
            storage_mode="hdfs",
            raw_csv=f"{HDFS_BASE_PATH}/landing/customers_raw.csv",
            raw_parquet=f"{HDFS_BASE_PATH}/lake/raw/customers.parquet",
            scored_parquet=f"{HDFS_BASE_PATH}/lake/scored/predictions.parquet",
            model_dir=f"{HDFS_BASE_PATH}/models/churn_model",
            artifact_json=artifact_json,
            mongodb_uri=mongodb_uri,
            mongodb_db=mongodb_db,
        )

    return PipelinePaths(
        storage_mode="local",
        raw_csv=str(ROOT_DIR / "data" / "customers_raw.csv"),
        raw_parquet=str(ROOT_DIR / "data" / "lake" / "raw" / "customers.parquet"),
        scored_parquet=str(ROOT_DIR / "data" / "lake" / "scored" / "predictions.parquet"),
        model_dir=str(ROOT_DIR / "models" / "churn_model"),
        artifact_json=artifact_json,
        mongodb_uri=mongodb_uri,
        mongodb_db=mongodb_db,
    )


def has_hadoop_native_fs(storage_mode: str) -> bool:
    if storage_mode == "hdfs" or os.name != "nt":
        return True
    hadoop_home = os.environ.get("HADOOP_HOME", "").strip()
    return bool(hadoop_home and Path(hadoop_home, "bin", "winutils.exe").exists())


def write_parquet_safe(
    df,
    output_path: str,
    partition_by: Optional[List[str]] = None,
    storage_mode: str = "local",
) -> None:
    """Write Spark DataFrame to Parquet via Spark/Hadoop, or PyArrow on Windows without winutils."""
    if has_hadoop_native_fs(storage_mode):
        writer = df.write.mode("overwrite")
        if partition_by:
            writer = writer.partitionBy(*partition_by)
        writer.parquet(output_path)
        return

    import pyarrow as pa
    import pyarrow.parquet as pq

    target = Path(output_path)
    if target.exists():
        shutil.rmtree(target)
    target.mkdir(parents=True, exist_ok=True)

    rows = [row.asDict(recursive=True) for row in df.toLocalIterator()]
    table = pa.Table.from_pylist(rows)
    if partition_by:
        pq.write_to_dataset(table, root_path=str(target), partition_cols=partition_by)
    else:
        pq.write_table(table, str(target / "part-00000.parquet"))


def read_parquet_safe(spark, input_path: str, storage_mode: str = "local"):
    """Read Parquet into a Spark DataFrame via Spark/Hadoop, or PyArrow on Windows without winutils."""
    if has_hadoop_native_fs(storage_mode):
        return spark.read.parquet(input_path)

    import pyarrow.dataset as ds

    dataset = ds.dataset(input_path, format="parquet", partitioning="hive")
    table = dataset.to_table()
    # Convert timestamps to ISO strings or keep primitives cleanly for createDataFrame
    rows = table.to_pylist()
    return spark.createDataFrame(rows)


def build_spark_session(app_name: str, storage_mode: str = "local"):
    from pyspark.sql import SparkSession

    builder = (
        SparkSession.builder
        .appName(app_name)
        .config("spark.driver.memory", "2g")
        .config("spark.sql.shuffle.partitions", "8")
        .config("spark.sql.session.timeZone", "UTC")
        .config("spark.sql.parquet.compression.codec", "snappy")
        .config("spark.ui.enabled", "false")
    )
    if storage_mode == "local":
        builder = builder.master("local[*]")
    else:
        builder = builder.config("spark.hadoop.fs.defaultFS", HDFS_NAMENODE)

    spark = builder.getOrCreate()
    spark.sparkContext.setLogLevel("WARN")
    return spark
