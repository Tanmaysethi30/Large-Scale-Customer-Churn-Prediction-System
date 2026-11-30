import json
import math
from pathlib import Path
from typing import Any, Dict, List, Optional, Tuple

from app.config import get_settings
from app.models.schemas import ContributingFactor, PredictRequest, RiskLevelType

DEFAULT_WEIGHTS: Dict[str, Any] = {
    "model_version": "v2.4.0-gbt",
    "intercept": -0.75,
    "weights": {
        "contract_month_to_month": 1.18,
        "contract_one_year": -0.32,
        "contract_two_year": -1.15,
        "tenure_months": -0.036,
        "monthly_charges": 0.011,
        "support_tickets_90d": 0.42,
        "avg_weekly_usage_hours": -0.095,
        "usage_trend_pct": -0.018,
        "days_since_last_login": 0.038,
        "electronic_check": 0.48,
        "no_auto_pay": 0.36,
        "plan_basic": 0.24,
        "plan_enterprise": -0.45,
    },
}


def load_model_artifact() -> Dict[str, Any]:
    """Load Spark-exported scoring artifact if available, else fall back to calibrated defaults."""
    settings = get_settings()
    candidates = [
        Path(settings.model_artifact_path),
        Path(__file__).resolve().parents[3] / settings.model_artifact_path,
    ]
    for path in candidates:
        if path.exists():
            try:
                with path.open("r", encoding="utf-8") as fh:
                    data = json.load(fh)
                if "weights" in data and "model_version" in data:
                    return data
            except (OSError, json.JSONDecodeError):
                pass
    return DEFAULT_WEIGHTS


def classify_risk(probability: float) -> RiskLevelType:
    if probability >= 0.78:
        return "critical"
    if probability >= 0.55:
        return "high"
    if probability >= 0.30:
        return "medium"
    return "low"


def _sigmoid(x: float) -> float:
    if x >= 0:
        z = math.exp(-x)
        return 1.0 / (1.0 + z)
    z = math.exp(x)
    return z / (1.0 + z)


def score_features(payload: PredictRequest) -> Tuple[float, RiskLevelType, List[ContributingFactor], str]:
    """Compute calibrated churn probability and top contributing factors."""
    artifact = load_model_artifact()
    w = artifact.get("weights", DEFAULT_WEIGHTS["weights"])
    logit = float(artifact.get("intercept", DEFAULT_WEIGHTS["intercept"]))
    contributions: List[Tuple[str, str, float, str]] = []

    # Contract type
    if payload.contract_type == "month-to-month":
        c = float(w.get("contract_month_to_month", 1.18))
        logit += c
        contributions.append(("contract_type", "Month-to-month contract", c, "month-to-month"))
    elif payload.contract_type == "one-year":
        c = float(w.get("contract_one_year", -0.32))
        logit += c
        contributions.append(("contract_type", "One-year contract", c, "one-year"))
    else:
        c = float(w.get("contract_two_year", -1.15))
        logit += c
        contributions.append(("contract_type", "Two-year contract", c, "two-year"))

    # Tenure (centered around 18 months for interpretability)
    tenure_delta = (payload.tenure_months - 18) * float(w.get("tenure_months", -0.036))
    logit += payload.tenure_months * float(w.get("tenure_months", -0.036))
    contributions.append(("tenure_months", "Account tenure", tenure_delta, f"{payload.tenure_months} mo"))

    # Support tickets (baseline 1 ticket)
    ticket_contrib = (payload.support_tickets_90d - 1) * float(w.get("support_tickets_90d", 0.42))
    logit += payload.support_tickets_90d * float(w.get("support_tickets_90d", 0.42))
    contributions.append((
        "support_tickets_90d",
        "Support tickets (90d)",
        ticket_contrib,
        f"{payload.support_tickets_90d} tickets",
    ))

    # Weekly usage hours (baseline 12 hrs)
    usage_contrib = (payload.avg_weekly_usage_hours - 12.0) * float(w.get("avg_weekly_usage_hours", -0.095))
    logit += payload.avg_weekly_usage_hours * float(w.get("avg_weekly_usage_hours", -0.095))
    contributions.append((
        "avg_weekly_usage_hours",
        "Weekly product usage",
        usage_contrib,
        f"{payload.avg_weekly_usage_hours:.1f} hrs/wk",
    ))

    # Usage trend
    trend_contrib = payload.usage_trend_pct * float(w.get("usage_trend_pct", -0.018))
    logit += trend_contrib
    contributions.append((
        "usage_trend_pct",
        "30-day usage trend",
        trend_contrib,
        f"{payload.usage_trend_pct:+.0f}%",
    ))

    # Monthly charges (centered around $70)
    charge_contrib = (payload.monthly_charges - 70.0) * float(w.get("monthly_charges", 0.011))
    logit += payload.monthly_charges * float(w.get("monthly_charges", 0.011))
    contributions.append((
        "monthly_charges",
        "Monthly charge level",
        charge_contrib,
        f"${payload.monthly_charges:.2f}",
    ))

    # Days since last login (centered around 5 days)
    inactivity_contrib = (payload.days_since_last_login - 5) * float(w.get("days_since_last_login", 0.038))
    logit += payload.days_since_last_login * float(w.get("days_since_last_login", 0.038))
    if payload.days_since_last_login > 7 or abs(inactivity_contrib) > 0.15:
        contributions.append((
            "days_since_last_login",
            "Days since last activity",
            inactivity_contrib,
            f"{payload.days_since_last_login} days",
        ))

    # Payment method & auto-pay
    if payload.payment_method == "electronic_check":
        ec = float(w.get("electronic_check", 0.48))
        logit += ec
        contributions.append(("payment_method", "Electronic check payment", ec, "electronic_check"))

    if not payload.auto_pay:
        nap = float(w.get("no_auto_pay", 0.36))
        logit += nap
        contributions.append(("auto_pay", "Manual billing (no auto-pay)", nap, "disabled"))

    # Plan tier
    if payload.plan_tier == "basic":
        pb = float(w.get("plan_basic", 0.24))
        logit += pb
        contributions.append(("plan_tier", "Basic plan tier", pb, "basic"))
    elif payload.plan_tier == "enterprise":
        pe = float(w.get("plan_enterprise", -0.45))
        logit += pe
        contributions.append(("plan_tier", "Enterprise plan tier", pe, "enterprise"))

    prob = round(min(0.99, max(0.01, _sigmoid(logit))), 4)
    risk = classify_risk(prob)

    contributions.sort(key=lambda item: abs(item[2]), reverse=True)
    top_factors = [
        ContributingFactor(
            factor=f,
            label=lbl,
            impact=round(abs(val), 3),
            direction="increases_risk" if val >= 0 else "reduces_risk",
            value=val_str,
        )
        for f, lbl, val, val_str in contributions[:5]
    ]

    return prob, risk, top_factors, str(artifact.get("model_version", "v2.4.0-gbt"))
