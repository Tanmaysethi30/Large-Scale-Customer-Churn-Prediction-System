import pytest


@pytest.mark.asyncio
async def test_login_rate_limiting_triggers_429_after_5_attempts(client):
    for idx in range(5):
        resp = await client.post(
            "/api/v1/auth/login",
            json={"email": "analyst@churnscope.io", "password": "WrongPassword!"},
        )
        assert resp.status_code == 401, f"Attempt {idx + 1} should return 401"

    blocked = await client.post(
        "/api/v1/auth/login",
        json={"email": "analyst@churnscope.io", "password": "AnalystPass123!"},
    )
    assert blocked.status_code == 429
    body = blocked.json()
    assert body["error"]["code"] == "RATE_LIMITED"
    assert "Retry-After" in blocked.headers
