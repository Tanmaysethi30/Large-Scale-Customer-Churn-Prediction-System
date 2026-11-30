import pytest


@pytest.mark.asyncio
async def test_predict_returns_calibrated_risk_and_factors(client):
    await client.post(
        "/api/v1/auth/login",
        json={"email": "analyst@churnscope.io", "password": "AnalystPass123!"},
    )

    high_risk_payload = {
        "customer_id": "CUST-000001",
        "tenure_months": 2,
        "monthly_charges": 115.0,
        "contract_type": "month-to-month",
        "payment_method": "electronic_check",
        "plan_tier": "pro",
        "region": "North America",
        "support_tickets_90d": 5,
        "avg_weekly_usage_hours": 1.5,
        "usage_trend_pct": -40.0,
        "days_since_last_login": 18,
        "auto_pay": False,
    }
    high_resp = await client.post("/api/v1/predict", json=high_risk_payload)
    assert high_resp.status_code == 200
    high_data = high_resp.json()
    assert high_data["churn_probability"] >= 0.78
    assert high_data["risk_level"] in ("high", "critical")
    assert len(high_data["top_factors"]) >= 3

    low_risk_payload = {
        "tenure_months": 48,
        "monthly_charges": 180.0,
        "contract_type": "two-year",
        "payment_method": "bank_transfer",
        "plan_tier": "enterprise",
        "region": "Europe",
        "support_tickets_90d": 0,
        "avg_weekly_usage_hours": 28.0,
        "usage_trend_pct": 15.0,
        "days_since_last_login": 1,
        "auto_pay": True,
    }
    low_resp = await client.post("/api/v1/predict", json=low_risk_payload)
    assert low_resp.status_code == 200
    low_data = low_resp.json()
    assert low_data["churn_probability"] < 0.30
    assert low_data["risk_level"] == "low"


@pytest.mark.asyncio
async def test_predict_validation_rejects_out_of_bounds_values(client):
    await client.post(
        "/api/v1/auth/login",
        json={"email": "analyst@churnscope.io", "password": "AnalystPass123!"},
    )
    bad_resp = await client.post(
        "/api/v1/predict",
        json={
            "tenure_months": -5,
            "monthly_charges": 2.0,
            "contract_type": "lifetime",
            "payment_method": "crypto",
            "plan_tier": "pro",
            "region": "North America",
            "support_tickets_90d": 1,
            "avg_weekly_usage_hours": 10.0,
        },
    )
    assert bad_resp.status_code == 422
    assert bad_resp.json()["error"]["code"] == "VALIDATION_ERROR"
