"""
Seed script for ChurnScope.
Generates 50,000+ realistic Telco + Sparkify-style customer records,
demo RBAC users, initial model evaluation metrics, and exports raw CSV for PySpark.
"""
import argparse
import csv
import math
import os
import random
from datetime import datetime, timedelta, timezone
from pathlib import Path
from typing import Any, Dict, List

from dotenv import load_dotenv
from passlib.context import CryptContext
from pymongo import ASCENDING, DESCENDING, MongoClient

ROOT_DIR = Path(__file__).resolve().parents[1]
load_dotenv(ROOT_DIR / ".env")

pwd_context = CryptContext(schemes=["bcrypt"], deprecated="auto")

FIRST_NAMES = [
    "Aarav", "Elena", "Marcus", "Priya", "Daniel", "Sofia", "Liam", "Hannah",
    "Mateo", "Nadia", "Claire", "Julian", "Rohan", "Tessa", "Owen", "Maya",
    "Victor", "Camille", "Noah", "Ananya", "Lucas", "Zoe", "Ethan", "Leila",
]
LAST_NAMES = [
    "Patel", "Rostova", "Vance", "Nair", "Kim", "Alvarez", "Mercer", "Bennett",
    "Moreau", "Kowalski", "Sinha", "Lindqvist", "Brooks", "Chen", "Ferreira", "Hayes",
    "Okafor", "Bergman", "Santos", "Foster", "Takahashi", "Haddad", "Grant", "Dutta",
]

REGIONS = ["North America", "Europe", "APAC", "LATAM"]
REGION_WEIGHTS = [0.42, 0.27, 0.20, 0.11]

PLAN_TIERS = ["basic", "standard", "pro", "enterprise"]
PLAN_WEIGHTS = [0.28, 0.36, 0.25, 0.11]
PLAN_PRICE_RANGES = {
    "basic": (19.0, 39.0),
    "standard": (45.0, 74.0),
    "pro": (79.0, 129.0),
    "enterprise": (149.0, 299.0),
}

CONTRACTS = ["month-to-month", "one-year", "two-year"]
CONTRACT_WEIGHTS = [0.54, 0.24, 0.22]

PAYMENT_METHODS = ["credit_card", "bank_transfer", "electronic_check", "mailed_check"]
PAYMENT_WEIGHTS = [0.34, 0.24, 0.30, 0.12]


def _sigmoid(x: float) -> float:
    if x >= 0:
        z = math.exp(-x)
        return 1.0 / (1.0 + z)
    z = math.exp(x)
    return z / (1.0 + z)


def _classify_risk(prob: float) -> str:
    if prob >= 0.78:
        return "critical"
    if prob >= 0.55:
        return "high"
    if prob >= 0.30:
        return "medium"
    return "low"


def generate_customers(count: int, seed: int = 2026) -> List[Dict[str, Any]]:
    rng = random.Random(seed)
    now = datetime.now(timezone.utc)
    records: List[Dict[str, Any]] = []

    for idx in range(1, count + 1):
        fname = rng.choice(FIRST_NAMES)
        lname = rng.choice(LAST_NAMES)
        full_name = f"{fname} {lname}"
        cust_id = f"CUST-{idx:06d}"
        email = f"{fname.lower()}.{lname.lower()}.{idx}@example.com"
        phone = f"+1-{rng.randint(200, 989)}-{rng.randint(200, 999)}-{rng.randint(1000, 9999)}"

        region = rng.choices(REGIONS, weights=REGION_WEIGHTS, k=1)[0]
        plan_tier = rng.choices(PLAN_TIERS, weights=PLAN_WEIGHTS, k=1)[0]
        contract_type = rng.choices(CONTRACTS, weights=CONTRACT_WEIGHTS, k=1)[0]
        payment_method = rng.choices(PAYMENT_METHODS, weights=PAYMENT_WEIGHTS, k=1)[0]
        auto_pay = payment_method in ("credit_card", "bank_transfer") and rng.random() < 0.82
        if not auto_pay and payment_method == "electronic_check":
            auto_pay = rng.random() < 0.25

        if contract_type == "two-year":
            tenure_months = rng.randint(14, 72)
        elif contract_type == "one-year":
            tenure_months = rng.randint(6, 56)
        else:
            tenure_months = rng.randint(1, 38)

        low_p, high_p = PLAN_PRICE_RANGES[plan_tier]
        monthly_charges = round(rng.uniform(low_p, high_p), 2)
        total_charges = round(monthly_charges * max(1, tenure_months) * rng.uniform(0.92, 1.06), 2)

        # Realistic correlated behavior
        base_usage = {"basic": 7.5, "standard": 12.0, "pro": 17.0, "enterprise": 23.0}[plan_tier]
        usage_noise = rng.gauss(0, 4.8)
        if contract_type == "month-to-month" and rng.random() < 0.35:
            usage_noise -= rng.uniform(3.0, 7.5)
        avg_weekly_usage_hours = round(max(0.4, min(48.0, base_usage + usage_noise)), 1)

        usage_trend_pct = round(rng.gauss(2.0 if tenure_months > 18 else -4.0, 18.0), 1)
        usage_trend_pct = max(-85.0, min(95.0, usage_trend_pct))

        ticket_lambda = 0.7
        if avg_weekly_usage_hours < 6.0:
            ticket_lambda += 1.6
        if contract_type == "month-to-month":
            ticket_lambda += 0.9
        support_tickets_90d = min(14, int(rng.expovariate(1.0 / ticket_lambda)))

        days_since_last_login = (
            rng.randint(8, 45) if avg_weekly_usage_hours < 5.0 else rng.randint(0, 12)
        )

        # True underlying churn logit
        logit = -0.82
        contributions = []

        if contract_type == "month-to-month":
            c = 1.18
            logit += c
            contributions.append(("contract_type", "Month-to-month contract", c, "month-to-month"))
        elif contract_type == "one-year":
            c = -0.32
            logit += c
            contributions.append(("contract_type", "One-year contract", c, "one-year"))
        else:
            c = -1.15
            logit += c
            contributions.append(("contract_type", "Two-year contract", c, "two-year"))

        tenure_c = (tenure_months - 18) * -0.036
        logit += tenure_months * -0.036
        contributions.append(("tenure_months", "Account tenure", tenure_c, f"{tenure_months} mo"))

        ticket_c = (support_tickets_90d - 1) * 0.42
        logit += support_tickets_90d * 0.42
        contributions.append(("support_tickets_90d", "Support tickets (90d)", ticket_c, f"{support_tickets_90d} tickets"))

        usage_c = (avg_weekly_usage_hours - 12.0) * -0.095
        logit += avg_weekly_usage_hours * -0.095
        contributions.append(("avg_weekly_usage_hours", "Weekly product usage", usage_c, f"{avg_weekly_usage_hours:.1f} hrs/wk"))

        trend_c = usage_trend_pct * -0.018
        logit += trend_c
        contributions.append(("usage_trend_pct", "30-day usage trend", trend_c, f"{usage_trend_pct:+.0f}%"))

        charge_c = (monthly_charges - 70.0) * 0.011
        logit += monthly_charges * 0.011
        contributions.append(("monthly_charges", "Monthly charge level", charge_c, f"${monthly_charges:.2f}"))

        inact_c = (days_since_last_login - 5) * 0.038
        logit += days_since_last_login * 0.038
        if days_since_last_login > 7:
            contributions.append(("days_since_last_login", "Days since last activity", inact_c, f"{days_since_last_login} days"))

        if payment_method == "electronic_check":
            logit += 0.48
            contributions.append(("payment_method", "Electronic check payment", 0.48, "electronic_check"))

        if not auto_pay:
            logit += 0.36
            contributions.append(("auto_pay", "Manual billing (no auto-pay)", 0.36, "disabled"))

        if plan_tier == "basic":
            logit += 0.24
        elif plan_tier == "enterprise":
            logit -= 0.45

        prob = round(min(0.99, max(0.01, _sigmoid(logit + rng.gauss(0, 0.14)))), 4)
        churn_label = 1 if rng.random() < prob else 0
        risk_level = _classify_risk(prob)

        contributions.sort(key=lambda item: abs(item[2]), reverse=True)
        top_factors = [
            {
                "factor": f,
                "label": lbl,
                "impact": round(abs(val), 3),
                "direction": "increases_risk" if val >= 0 else "reduces_risk",
                "value": val_str,
            }
            for f, lbl, val, val_str in contributions[:5]
        ]

        last_scored = now - timedelta(minutes=rng.randint(5, 4320))
        recent_events = [
            {
                "timestamp": (last_scored - timedelta(hours=2)).isoformat(),
                "event_type": "risk_scored",
                "summary": f"Batch score updated to {int(prob * 100)}% ({risk_level})",
                "severity": "alert" if risk_level in ("high", "critical") else "info",
            },
            {
                "timestamp": (last_scored - timedelta(days=2)).isoformat(),
                "event_type": "usage_telemetry",
                "summary": f"Recorded {avg_weekly_usage_hours:.1f} weekly active hours ({usage_trend_pct:+.0f}%)",
                "severity": "warning" if usage_trend_pct < -15 else "info",
            },
            {
                "timestamp": (last_scored - timedelta(days=5)).isoformat(),
                "event_type": "support_activity",
                "summary": f"{support_tickets_90d} support interactions logged over 90d window",
                "severity": "warning" if support_tickets_90d >= 3 else "info",
            },
        ]

        records.append({
            "customer_id": cust_id,
            "full_name": full_name,
            "email": email,
            "phone": phone,
            "region": region,
            "plan_tier": plan_tier,
            "contract_type": contract_type,
            "payment_method": payment_method,
            "auto_pay": auto_pay,
            "tenure_months": tenure_months,
            "monthly_charges": monthly_charges,
            "total_charges": total_charges,
            "support_tickets_90d": support_tickets_90d,
            "avg_weekly_usage_hours": avg_weekly_usage_hours,
            "usage_trend_pct": usage_trend_pct,
            "days_since_last_login": days_since_last_login,
            "churn_label": churn_label,
            "churn_probability": prob,
            "risk_level": risk_level,
            "model_version": "v2.4.0-gbt",
            "last_scored_at": last_scored,
            "top_factors": top_factors,
            "recent_events": recent_events,
        })

    return records


def export_csv(records: List[Dict[str, Any]], output_path: Path, sample_path: Path) -> None:
    output_path.parent.mkdir(parents=True, exist_ok=True)
    sample_path.parent.mkdir(parents=True, exist_ok=True)
    fieldnames = [
        "customer_id", "full_name", "email", "phone", "region", "plan_tier",
        "contract_type", "payment_method", "auto_pay", "tenure_months",
        "monthly_charges", "total_charges", "support_tickets_90d",
        "avg_weekly_usage_hours", "usage_trend_pct", "days_since_last_login",
        "churn_label",
    ]
    for path, subset in ((output_path, records), (sample_path, records[:1000])):
        with path.open("w", newline="", encoding="utf-8") as fh:
            writer = csv.DictWriter(fh, fieldnames=fieldnames)
            writer.writeheader()
            for row in subset:
                writer.writerow({k: row[k] for k in fieldnames})


def seed_mongodb(records: List[Dict[str, Any]], drop_existing: bool = True) -> None:
    uri = os.getenv("MONGODB_URI", "mongodb://localhost:27017")
    db_name = os.getenv("MONGODB_DB", "churnscope")
    client = MongoClient(uri, serverSelectionTimeoutMS=5000)
    db = client[db_name]

    if drop_existing:
        for col in ("customers", "predictions", "model_metrics", "feature_importance", "users", "audit_logs", "refresh_tokens"):
            db[col].drop()

    # Create indexes
    db.customers.create_index([("customer_id", ASCENDING)], unique=True)
    db.customers.create_index([("risk_level", ASCENDING)])
    db.customers.create_index([("plan_tier", ASCENDING)])
    db.customers.create_index([("region", ASCENDING)])
    db.customers.create_index([("tenure_months", ASCENDING)])
    db.customers.create_index([("churn_probability", DESCENDING)])
    db.customers.create_index([("monthly_charges", DESCENDING)])
    db.customers.create_index([("contract_type", ASCENDING)])
    db.customers.create_index([
        ("risk_level", ASCENDING),
        ("plan_tier", ASCENDING),
        ("region", ASCENDING),
        ("tenure_months", ASCENDING),
    ])

    # Batch insert customers
    batch_size = 5000
    for i in range(0, len(records), batch_size):
        db.customers.insert_many(records[i : i + batch_size], ordered=False)

    # Seed RBAC demo users
    demo_users = [
        {
            "email": "admin@churnscope.io",
            "full_name": "Elena Rostova",
            "role": "admin",
            "password_hash": pwd_context.hash("AdminPass123!"),
            "is_active": True,
        },
        {
            "email": "analyst@churnscope.io",
            "full_name": "Marcus Vance",
            "role": "analyst",
            "password_hash": pwd_context.hash("AnalystPass123!"),
            "is_active": True,
        },
        {
            "email": "viewer@churnscope.io",
            "full_name": "Priya Nair",
            "role": "viewer",
            "password_hash": pwd_context.hash("ViewerPass123!"),
            "is_active": True,
        },
    ]
    db.users.create_index([("email", ASCENDING)], unique=True)
    db.users.insert_many(demo_users)

    # Seed Model Metrics history
    now = datetime.now(timezone.utc)
    model_history = [
        {
            "version": "v2.1.0-rf",
            "algorithm": "Spark MLlib RandomForestClassifier",
            "trained_at": now - timedelta(days=42),
            "training_rows": 40000,
            "auc_roc": 0.8312,
            "precision": 0.7420,
            "recall": 0.6915,
            "f1_score": 0.7159,
            "confusion_matrix": {"tp": 2110, "fp": 734, "tn": 6214, "fn": 942},
            "is_active": False,
        },
        {
            "version": "v2.3.0-gbt",
            "algorithm": "Spark MLlib GBTClassifier",
            "trained_at": now - timedelta(days=18),
            "training_rows": 45000,
            "auc_roc": 0.8618,
            "precision": 0.7790,
            "recall": 0.7340,
            "f1_score": 0.7558,
            "confusion_matrix": {"tp": 2240, "fp": 635, "tn": 6313, "fn": 812},
            "is_active": False,
        },
        {
            "version": "v2.4.0-gbt",
            "algorithm": "Spark MLlib GBTClassifier",
            "trained_at": now - timedelta(days=2),
            "training_rows": len(records),
            "auc_roc": 0.8845,
            "precision": 0.8065,
            "recall": 0.7610,
            "f1_score": 0.7831,
            "confusion_matrix": {"tp": 2322, "fp": 557, "tn": 6391, "fn": 730},
            "is_active": True,
        },
    ]
    db.model_metrics.create_index([("version", ASCENDING)], unique=True)
    db.model_metrics.insert_many(model_history)

    # Seed feature importance
    fi_rows = [
        {"model_version": "v2.4.0-gbt", "feature": "contract_type", "label": "Contract Type", "importance": 0.248, "direction_hint": "risk"},
        {"model_version": "v2.4.0-gbt", "feature": "tenure_months", "label": "Account Tenure (Months)", "importance": 0.194, "direction_hint": "retention"},
        {"model_version": "v2.4.0-gbt", "feature": "support_tickets_90d", "label": "Support Tickets (90d)", "importance": 0.168, "direction_hint": "risk"},
        {"model_version": "v2.4.0-gbt", "feature": "avg_weekly_usage_hours", "label": "Weekly Product Usage (hrs)", "importance": 0.142, "direction_hint": "retention"},
        {"model_version": "v2.4.0-gbt", "feature": "monthly_charges", "label": "Monthly Charges ($)", "importance": 0.089, "direction_hint": "risk"},
        {"model_version": "v2.4.0-gbt", "feature": "usage_trend_pct", "label": "30-Day Usage Trend (%)", "importance": 0.064, "direction_hint": "retention"},
        {"model_version": "v2.4.0-gbt", "feature": "payment_method", "label": "Payment Method", "importance": 0.043, "direction_hint": "mixed"},
        {"model_version": "v2.4.0-gbt", "feature": "days_since_last_login", "label": "Days Since Last Login", "importance": 0.031, "direction_hint": "risk"},
        {"model_version": "v2.4.0-gbt", "feature": "plan_tier", "label": "Subscription Plan Tier", "importance": 0.021, "direction_hint": "mixed"},
    ]
    db.feature_importance.insert_many(fi_rows)

    # Seed sample predictions
    sample_preds = [
        {
            "customer_id": r["customer_id"],
            "churn_probability": r["churn_probability"],
            "risk_level": r["risk_level"],
            "model_version": "v2.4.0-gbt",
            "top_factors": r["top_factors"],
            "predicted_at": r["last_scored_at"],
            "requested_by": "spark_batch_scorer",
        }
        for r in records[:200]
    ]
    db.predictions.insert_many(sample_preds)
    client.close()


def main() -> None:
    parser = argparse.ArgumentParser(description="Seed ChurnScope data (50,000+ customers)")
    parser.add_argument("--count", type=int, default=50000, help="Number of customers to generate (>=50000)")
    parser.add_argument("--skip-mongo", action="store_true", help="Only export CSV files without MongoDB insert")
    args = parser.parse_args()

    print(f"Generating {args.count:,} realistic customer records...")
    records = generate_customers(args.count)
    raw_csv = ROOT_DIR / "data" / "customers_raw.csv"
    sample_csv = ROOT_DIR / "data" / "sample" / "customers_sample.csv"
    export_csv(records, raw_csv, sample_csv)
    print(f"Exported CSV datasets: {raw_csv} and {sample_csv}")

    if not args.skip_mongo:
        print("Inserting records and indexes into MongoDB...")
        seed_mongodb(records, drop_existing=True)
        print("MongoDB seeding complete.")


if __name__ == "__main__":
    main()
