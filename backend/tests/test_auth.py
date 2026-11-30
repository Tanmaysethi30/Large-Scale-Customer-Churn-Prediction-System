import pytest


@pytest.mark.asyncio
async def test_login_sets_httponly_cookies_and_returns_profile(client):
    resp = await client.post(
        "/api/v1/auth/login",
        json={"email": "admin@churnscope.io", "password": "AdminPass123!"},
    )
    assert resp.status_code == 200
    data = resp.json()
    assert data["user"]["email"] == "admin@churnscope.io"
    assert data["user"]["role"] == "admin"

    # Both cookies present
    assert "churnscope_access" in resp.cookies
    assert "churnscope_refresh" in resp.cookies
    set_cookie_headers = resp.headers.get_list("set-cookie")
    assert any(
        "httponly" in h.lower() and "samesite=lax" in h.lower() and "secure" in h.lower()
        for h in set_cookie_headers
    )

    # /auth/me works with cookie jar
    me = await client.get("/api/v1/auth/me")
    assert me.status_code == 200
    assert me.json()["role"] == "admin"


@pytest.mark.asyncio
async def test_invalid_login_returns_standard_error_shape(client):
    resp = await client.post(
        "/api/v1/auth/login",
        json={"email": "admin@churnscope.io", "password": "WrongPassword!"},
    )
    assert resp.status_code == 401
    body = resp.json()
    assert body["error"]["code"] == "UNAUTHORIZED"
    assert "Invalid" in body["error"]["message"]


@pytest.mark.asyncio
async def test_refresh_token_rotation_and_reuse_detection(client):
    login = await client.post(
        "/api/v1/auth/login",
        json={"email": "analyst@churnscope.io", "password": "AnalystPass123!"},
    )
    assert login.status_code == 200
    old_refresh = login.cookies["churnscope_refresh"]

    # First refresh succeeds and rotates token
    refreshed = await client.post("/api/v1/auth/refresh")
    assert refreshed.status_code == 200
    new_refresh = refreshed.cookies["churnscope_refresh"]
    assert new_refresh != old_refresh

    # Replaying old rotated refresh token must fail (reuse detection)
    client.cookies.set("churnscope_refresh", old_refresh)
    replay = await client.post("/api/v1/auth/refresh")
    assert replay.status_code == 401
    assert replay.json()["error"]["code"] == "UNAUTHORIZED"


@pytest.mark.asyncio
async def test_logout_revokes_and_clears_session(client):
    await client.post(
        "/api/v1/auth/login",
        json={"email": "viewer@churnscope.io", "password": "ViewerPass123!"},
    )
    out = await client.post("/api/v1/auth/logout")
    assert out.status_code == 200
    me = await client.get("/api/v1/auth/me")
    assert me.status_code == 401
