import hashlib
import json
from typing import Any, Optional
from fastapi import Request, Response


def compute_etag(payload: Any) -> str:
    serialized = json.dumps(payload, sort_keys=True, default=str).encode("utf-8")
    digest = hashlib.sha256(serialized).hexdigest()[:24]
    return f'W/"{digest}"'


def apply_cache_headers(
    request: Request,
    response: Response,
    payload: Any,
    max_age: int = 30,
) -> Optional[Response]:
    """Attach ETag and Cache-Control headers; return 304 Response if client ETag matches."""
    etag = compute_etag(payload)
    cache_control = f"private, max-age={max_age}, must-revalidate"
    if request.headers.get("if-none-match") == etag:
        return Response(
            status_code=304,
            headers={
                "ETag": etag,
                "Cache-Control": cache_control,
            },
        )
    response.headers["ETag"] = etag
    response.headers["Cache-Control"] = cache_control
    return None
