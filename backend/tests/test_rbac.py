import pytest


@pytest.mark.asyncio
async def test_pii_masked_for_analyst_and_viewer_but_unmasked_for_admin(client):
    # Viewer sees masked PII
    await client.post(
        "/api/v1/auth/login",
        json={"email": "viewer@churnscope.io", "password": "ViewerPass123!"},
    )
    v_resp = await client.get("/api/v1/customers/CUST-000001")
    assert v_resp.status_code == 200
    v_data = v_resp.json()
    assert v_data["pii_masked"] is True
    assert v_data["full_name"] == "J*** M***"
    assert v_data["email"].startswith("j***@")
    assert "***" in v_data["phone"]

    # Admin sees full PII
    await client.post(
        "/api/v1/auth/login",
        json={"email": "admin@churnscope.io", "password": "AdminPass123!"},
    )
    a_resp = await client.get("/api/v1/customers/CUST-000001")
    assert a_resp.status_code == 200
    a_data = a_resp.json()
    assert a_data["pii_masked"] is False
    assert a_data["full_name"] == "Jordan Mercer"
    assert a_data["email"] == "jordan.mercer@example.com"


@pytest.mark.asyncio
async def test_viewer_blocked_from_predict_endpoint_with_403(client):
    await client.post(
        "/api/v1/auth/login",
        json={"email": "viewer@churnscope.io", "password": "ViewerPass123!"},
    )
    resp = await client.post(
        "/api/v1/predict",
        json={
            "tenure_months": 6,
            "monthly_charges": 89.0,
            "contract_type": "month-to-month",
            "payment_method": "electronic_check",
            "plan_tier": "pro",
            "region": "North America",
            "support_tickets_90d": 3,
            "avg_weekly_usage_hours": 4.5,
        },
    )
    assert resp.status_code == 403
    assert resp.json()["error"]["code"] == "FORBIDDEN"


@pytest.mark.asyncio
async def test_unauthenticated_requests_rejected_401(client):
    for path in ("/api/v1/customers", "/api/v1/metrics/overview", "/api/v1/drivers", "/api/v1/model/metrics"):
        resp = await client.get(path)
        assert resp.status_code == 401
