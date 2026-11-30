import pytest


@pytest.mark.asyncio
async def test_customers_pagination_filtering_and_sorting(client):
    await client.post(
        "/api/v1/auth/login",
        json={"email": "analyst@churnscope.io", "password": "AnalystPass123!"},
    )

    # Page 1, page_size 2, sorted by churn_probability desc
    resp = await client.get("/api/v1/customers?page=1&page_size=2&sort_by=churn_probability&sort_order=desc")
    assert resp.status_code == 200
    data = resp.json()
    assert data["pagination"]["total"] == 4
    assert data["pagination"]["total_pages"] == 2
    assert len(data["items"]) == 2
    assert data["items"][0]["customer_id"] == "CUST-000001"
    assert data["items"][1]["customer_id"] == "CUST-000004"

    # Filter by risk_level and region
    filtered = await client.get("/api/v1/customers?risk_level=low&region=Europe")
    assert filtered.status_code == 200
    f_data = filtered.json()
    assert f_data["pagination"]["total"] == 1
    assert f_data["items"][0]["customer_id"] == "CUST-000002"

    # Filter by tenure range
    tenure_filtered = await client.get("/api/v1/customers?tenure_min=10&tenure_max=20")
    assert tenure_filtered.status_code == 200
    assert tenure_filtered.json()["items"][0]["customer_id"] == "CUST-000003"


@pytest.mark.asyncio
async def test_invalid_tenure_range_and_sort_field_return_422(client):
    await client.post(
        "/api/v1/auth/login",
        json={"email": "analyst@churnscope.io", "password": "AnalystPass123!"},
    )
    bad_range = await client.get("/api/v1/customers?tenure_min=30&tenure_max=10")
    assert bad_range.status_code == 422
    assert bad_range.json()["error"]["code"] == "VALIDATION_ERROR"

    bad_sort = await client.get("/api/v1/customers?sort_by=password_hash")
    assert bad_sort.status_code == 422


@pytest.mark.asyncio
async def test_etag_returns_304_on_overview_and_security_headers_present(client):
    await client.post(
        "/api/v1/auth/login",
        json={"email": "analyst@churnscope.io", "password": "AnalystPass123!"},
    )
    first = await client.get("/api/v1/metrics/overview")
    assert first.status_code == 200
    assert "ETag" in first.headers
    assert "Cache-Control" in first.headers
    assert first.headers["X-Content-Type-Options"] == "nosniff"
    assert first.headers["X-Frame-Options"] == "DENY"

    second = await client.get(
        "/api/v1/metrics/overview",
        headers={"If-None-Match": first.headers["ETag"]},
    )
    assert second.status_code == 304
