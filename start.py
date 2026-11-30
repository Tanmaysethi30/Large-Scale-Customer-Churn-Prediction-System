"""
Single-command launcher for ChurnScope on http://localhost:8000.
Starts MongoDB if not already listening, seeds 50,000 customers if empty,
ensures frontend/dist is built, and launches FastAPI serving both UI + API.
"""
import os
import shutil
import socket
import subprocess
import sys
import time
from pathlib import Path

ROOT = Path(__file__).resolve().parent
SCRATCH_BASE = Path(
    os.path.expandvars(r"%USERPROFILE%\.gemini\antigravity\brain\ba8df467-8a3a-4303-99ff-0c8bd9096005\scratch")
)


def port_open(host: str, port: int) -> bool:
    with socket.socket(socket.AF_INET, socket.SOCK_STREAM) as s:
        s.settimeout(0.6)
        return s.connect_ex((host, port)) == 0


def find_mongod() -> Path | None:
    on_path = shutil.which("mongod")
    if on_path:
        return Path(on_path)
    for base in (ROOT / ".mongodb", SCRATCH_BASE / "mongodb_bin"):
        if base.exists():
            matches = list(base.rglob("mongod.exe" if os.name == "nt" else "mongod"))
            if matches:
                return matches[0]
    return None


def ensure_mongodb() -> subprocess.Popen | None:
    if port_open("127.0.0.1", 27017):
        print("[start] MongoDB already listening on 127.0.0.1:27017")
        return None

    mongod_bin = find_mongod()
    if mongod_bin is None:
        print("[start] mongod binary not found locally; attempting 'docker compose up -d mongodb'...")
        res = subprocess.run(["docker", "compose", "up", "-d", "mongodb"], cwd=ROOT)
        if res.returncode != 0:
            raise RuntimeError("Could not start MongoDB. Start Docker Desktop or install mongod.")
        proc = None
    else:
        dbpath = SCRATCH_BASE / "mongodata" if (SCRATCH_BASE / "mongodata").exists() else ROOT / ".mongodata"
        dbpath.mkdir(parents=True, exist_ok=True)
        print(f"[start] Starting MongoDB ({mongod_bin.name}) on 127.0.0.1:27017...")
        proc = subprocess.Popen(
            [str(mongod_bin), "--dbpath", str(dbpath), "--bind_ip", "127.0.0.1", "--port", "27017"],
            stdout=subprocess.DEVNULL,
            stderr=subprocess.DEVNULL,
        )

    for _ in range(30):
        if port_open("127.0.0.1", 27017):
            print("[start] MongoDB is ready.")
            return proc
        time.sleep(0.5)
    raise RuntimeError("MongoDB failed to start on port 27017 within 15s.")


def ensure_seeded() -> None:
    from dotenv import load_dotenv
    from pymongo import MongoClient

    load_dotenv(ROOT / ".env")
    uri = os.getenv("MONGODB_URI", "mongodb://localhost:27017")
    db_name = os.getenv("MONGODB_DB", "churnscope")
    client = MongoClient(uri, serverSelectionTimeoutMS=4000)
    count = client[db_name].customers.count_documents({})
    client.close()
    if count == 0:
        print("[start] Database empty — seeding 50,000 customer records...")
        subprocess.run([sys.executable, str(ROOT / "data" / "seed_data.py"), "--count", "50000"], check=True)
    else:
        print(f"[start] MongoDB ready ({count:,} customer records).")


def ensure_frontend_build() -> None:
    dist_index = ROOT / "frontend" / "dist" / "index.html"
    if not dist_index.exists():
        print("[start] Building frontend bundle (frontend/dist)...")
        npm_cmd = "npm.cmd" if os.name == "nt" else "npm"
        subprocess.run([npm_cmd, "run", "build"], cwd=ROOT / "frontend", check=True)


def main() -> None:
    mongo_proc = ensure_mongodb()
    try:
        ensure_seeded()
        ensure_frontend_build()
        print("[start] Launching ChurnScope (UI + API + Docs) on http://localhost:8000")
        env = os.environ.copy()
        env["PYTHONPATH"] = str(ROOT / "backend")
        uvicorn_proc = subprocess.Popen(
            [sys.executable, "-m", "uvicorn", "app.main:app", "--host", "127.0.0.1", "--port", "8000"],
            cwd=ROOT,
            env=env,
        )
        uvicorn_proc.wait()
    except KeyboardInterrupt:
        print("\n[start] Shutting down ChurnScope...")
    finally:
        if mongo_proc is not None and mongo_proc.poll() is None:
            mongo_proc.terminate()


if __name__ == "__main__":
    main()
