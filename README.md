# ChurnScope — Large-Scale Customer Churn Prediction System

ChurnScope is an end-to-end Big Data analytics and churn prediction platform that models 50,000+ subscriber accounts across **Hadoop/HDFS (Parquet)**, **Apache Spark MLlib**, **MongoDB**, **FastAPI**, and a calm, editorial **React + Plotly** workspace.

---

## Architecture

The web application never talks to Hadoop or HDFS directly. Apache Spark performs distributed ingestion, MLlib training, and batch scoring from Parquet data lakes and writes serving results into MongoDB; FastAPI serves those results with role-based access control, PII masking, caching headers, and Server-Sent Events (SSE).

```mermaid
flowchart LR
    RAW["Raw Subscriber Telemetry (CSV / JSON)"] --> ING["PySpark Ingestion (spark_ingest.py)"]
    ING --> HDFS_RAW["HDFS / Local Parquet Lake (customers.parquet)"]
    HDFS_RAW --> TRAIN["Spark MLlib Training (train_model.py)"]
    HDFS_RAW --> SCORE["Spark Batch Scoring (score_customers.py)"]
    TRAIN --> MODEL["Saved MLlib Pipeline + model_artifact.json"]
    MODEL --> SCORE
    SCORE --> HDFS_SCORED["Scored Parquet (predictions.parquet)"]
    TRAIN --> MONGO[("MongoDB Serving Store")]
    HDFS_SCORED --> UPSERT["Bulk Upsert (spark_ingest.py)"] --> MONGO
    MONGO --> API["FastAPI + Motor (/api/v1)"]
    MODEL -. "Low-latency /predict weights" .-> API
    API -->|"REST + SSE + httpOnly JWT"| UI["React + TypeScript + Plotly UI"]
```

---

## Project Structure

```text
├── .env.example                 # Environment template (no committed secrets)
├── docker-compose.yml           # MongoDB 7.0 + FastAPI API services
├── backend/
│   ├── Dockerfile
│   ├── requirements.txt
│   ├── app/
│   │   ├── main.py              # Security headers, CORS, GZip, SlowAPI rate limiter, error handlers
│   │   ├── config.py            # Pydantic Settings
│   │   ├── db.py                # Motor async client + MongoDB collection indexes
│   │   ├── security.py          # JWT access/refresh cookies, refresh rotation, bcrypt, RBAC, PII masking
│   │   ├── models/schemas.py    # Strict Pydantic v2 schemas
│   │   ├── services/            # Predictor scoring + audit logger
│   │   └── routers/             # auth, customers, predict, metrics, stream (SSE), health
│   └── tests/                   # pytest suite (auth, RBAC, pagination, predict validation, rate limit)
├── pipeline/
│   ├── requirements.txt
│   ├── config.py                # HDFS & local Parquet lake configuration
│   ├── spark_ingest.py          # Raw CSV -> Parquet & Scored Parquet -> MongoDB bulk upsert
│   ├── train_model.py           # StringIndexer, OneHotEncoder, VectorAssembler, GBT/RF evaluation
│   └── score_customers.py       # Batch scoring -> Parquet + MongoDB
├── data/
│   ├── seed_data.py             # Generates 50,000+ realistic Telco + Sparkify customers
│   └── sample/                  # Sample 1,000-row dataset
└── frontend/                    # Vite + React + TypeScript + Tailwind + Zustand + TanStack Query + Plotly + Zod
```

---

## Quickstart & Setup

### 1. Environment Configuration
```bash
cp .env.example .env
cp frontend/.env.example frontend/.env
```

### 2. Single-Command, Single-Port Launch (UI + API on `:8000`)
On Windows:
```powershell
.\start.ps1
```
Or cross-platform with Python:
```bash
python start.py
```
This automatically ensures MongoDB is running, seeds 50,000 customers if empty, builds `frontend/dist` if needed, and serves the entire React UI, FastAPI `/api/v1`, and `/docs` from **`http://localhost:8000`**.

### 3. Or Start via Docker Compose (UI + API + MongoDB)
```bash
docker compose up --build -d
```
Then open `http://localhost:8000`.

### 3. Seed 50,000+ Realistic Customer Records
```bash
python -m venv .venv
.\.venv\Scripts\activate      # Windows (or `source .venv/bin/activate` on Linux/macOS)
pip install -r backend/requirements.txt
python data/seed_data.py --count 50000
```

### 4. Run the PySpark MLlib Pipeline
**Local Mode (no Hadoop cluster required):**
```bash
pip install -r pipeline/requirements.txt
python pipeline/spark_ingest.py --mode ingest-raw --storage local
python pipeline/train_model.py --storage local --algo gbt --version v2.5.0-spark-gbt
python pipeline/score_customers.py --storage local --version v2.5.0-spark-gbt
python pipeline/spark_ingest.py --mode upsert-scores --storage local
```

**Hadoop / HDFS Cluster Mode:**
- Raw landing CSV: `hdfs://namenode:9000/churnscope/landing/customers_raw.csv`
- Raw Parquet lake: `hdfs://namenode:9000/churnscope/lake/raw/customers.parquet`
- Scored Parquet lake: `hdfs://namenode:9000/churnscope/lake/scored/predictions.parquet`
- Saved MLlib model: `hdfs://namenode:9000/churnscope/models/churn_model`
```bash
spark-submit pipeline/spark_ingest.py --mode ingest-raw --storage hdfs
spark-submit pipeline/train_model.py --storage hdfs --algo gbt --version v2.5.0-spark-gbt
spark-submit pipeline/score_customers.py --storage hdfs --version v2.5.0-spark-gbt
```

### 5. Optional: Frontend Dev Server (Hot Reload)
If developing UI changes with hot reload, you can still run Vite separately (it proxies `/api` to `http://127.0.0.1:8000`):
```bash
cd frontend
npm install
npm run dev
```
Otherwise, `.\start.ps1` / `python start.py` and `docker compose up` serve the compiled frontend directly from `http://localhost:8000`.

### 6. Run Backend Tests
```bash
set PYTHONPATH=backend
pytest -v backend/tests
```

---

## Demo Accounts & RBAC Matrix

| Role | Email | Password | Capabilities |
| :--- | :--- | :--- | :--- |
| **Admin** | `admin@churnscope.io` | `AdminPass123!` | Unmasked PII, all analytics, live `/predict`, SSE stream |
| **Analyst** | `analyst@churnscope.io` | `AnalystPass123!` | Masked PII (`J*** M***`), all analytics, live `/predict`, SSE stream |
| **Viewer** | `viewer@churnscope.io` | `ViewerPass123!` | Masked PII, read-only dashboards & stream (`403` on `/predict`) |

---

## API Contract (`/api/v1`)

| Method | Endpoint | Auth / Role | Description |
| :--- | :--- | :--- | :--- |
| `POST` | `/auth/login` | Public (5/min limit) | Verifies bcrypt password, sets httpOnly/Secure/SameSite=Lax JWT cookies |
| `POST` | `/auth/refresh` | Refresh cookie | Rotates refresh token family with reuse detection |
| `POST` | `/auth/logout` | Authenticated | Revokes refresh token & clears auth cookies |
| `GET` | `/auth/me` | Authenticated | Returns active user profile & role |
| `GET` | `/customers` | Authenticated | Paginated, searchable, filterable & sortable subscriber directory (PII masked for non-admins) |
| `GET` | `/customers/{id}` | Authenticated | Customer 360 profile, churn probability, top factors, recent telemetry |
| `POST` | `/predict` | `admin`, `analyst` | Real-time feature scoring returning probability, risk tier, and top factors |
| `GET` | `/metrics/overview` | Authenticated | Portfolio KPIs, 12-month trend, risk distribution, newly flagged ticker (`ETag` + `Cache-Control`) |
| `GET` | `/drivers` | Authenticated | Spark feature importance & cohort segment comparison (`ETag` + `Cache-Control`) |
| `GET` | `/model/metrics` | Authenticated | Active AUC-ROC, precision, recall, F1, confusion matrix, version history |
| `GET` | `/stream` | Authenticated | Server-Sent Events (SSE) replaying risk alerts with `?speed=` multiplier |
| `GET` | `/health` | Public | MongoDB ping & collection counts |

Interactive OpenAPI documentation is available at `http://localhost:8000/docs`.

---

## Screenshots

| Overview (Paper Theme) | Customer Directory & PII Masking | API Headers & Response (`/docs`) |
| :---: | :---: | :---: |
| ![Overview](docs/screenshots/overview-paper.png) | ![Viewer Masked PII](docs/screenshots/viewer-pii-masked.png) | ![Swagger API](docs/screenshots/phase1-swagger-api.png) |

---

## Big Data Pipeline (Viva Reference)

1. **Why HDFS + Apache Parquet (`spark_ingest.py`)?**
   Raw subscriber records (demographics, contract terms, billing, support tickets, and Sparkify-style weekly usage telemetry) are validated and stored in **Apache Parquet** partitioned by `region` (raw lake) and `risk_level` (scored lake). Parquet is a columnar, Snappy-compressed format: Spark reads only the columns needed for training/scoring and prunes partitions at the storage layer, drastically reducing I/O on large datasets compared to row-based CSVs.

2. **How Spark MLlib trains & evaluates (`train_model.py`)?**
   Spark MLlib executes a reproducible `Pipeline` across distributed partitions:
   - `StringIndexer` maps categorical strings (`contract_type`, `plan_tier`, `payment_method`, `region`) to indices.
   - `OneHotEncoder` converts indices into sparse binary vectors without ordinal bias.
   - `VectorAssembler` merges encoded categoricals with numerical behavioral features (`tenure_months`, `monthly_charges`, `support_tickets_90d`, `avg_weekly_usage_hours`, `usage_trend_pct`, `days_since_last_login`, `auto_pay_num`) into a unified `features` vector.
   - `GBTClassifier` (or `RandomForestClassifier`) trains on an 80/20 split, evaluated via `BinaryClassificationEvaluator` (`AUC-ROC`) and confusion-matrix metrics (`Precision`, `Recall`, `F1`), then writes evaluation history and normalized feature importances to MongoDB.

3. **Why MongoDB sits between Spark and FastAPI (Decoupled Serving Layer)?**
   HDFS and Spark are optimized for high-throughput batch scans and distributed ML, **not** sub-50ms random point lookups or paginated web queries. `score_customers.py` and `spark_ingest.py` materialize batch predictions into **MongoDB** with compound B-tree indexes on `(risk_level, plan_tier, region, tenure_months)` and `churn_probability`. FastAPI (`Motor` async driver) queries MongoDB directly—so the web app never touches HDFS—and uses an exported `model_artifact.json` for instant single-customer What-If `/predict` simulations without spinning up a Spark JVM per HTTP request.

4. **How Plotly completes the analytical loop (`frontend/`)?**
   Plotly.js (`plotly.js-dist-min`) renders interactive, theme-aware charts—12-month churn rate trajectories, portfolio risk distributions, feature attribution bars, segment comparisons, and confusion matrix heatmaps—using flat editorial palettes driven by CSS variables (`Paper`, `Cool Gray`, `Sand`, `Mist`).
