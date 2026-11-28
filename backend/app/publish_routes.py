"""Owner delivery APIs and per-attempt Meta media delivery."""

import hashlib
import logging
import re

from fastapi import APIRouter, Depends, Header, HTTPException, Query, Request, Response
from sqlalchemy import text
from sqlalchemy.orm import Session

from app.adapters import require_marketing_read, require_marketing_write
from app.database import get_db
from app.publish_jobs import ScheduleDelivery, cancel, list_jobs, schedule
from app.publish_worker import publishing_configured

router = APIRouter()
MEDIA_PATH = "/publish-media/"
RANGE = re.compile(r"bytes=(\d{0,10})-(\d{0,10})")


class RedactMediaAccess(logging.Filter):
    def filter(self, record):
        # Uvicorn's access logger stores the request target in the third arg.
        if isinstance(record.args, tuple) and len(record.args) >= 3:
            return not str(record.args[2]).startswith(MEDIA_PATH)
        return True


logging.getLogger("uvicorn.access").addFilter(RedactMediaAccess())


@router.get("/workspace/deliveries")
def deliveries(response: Response, campaign_id: int | None = Query(None, ge=1, le=2147483647),
               identity=Depends(require_marketing_read), db: Session = Depends(get_db)):
    response.headers["Cache-Control"] = "private, no-store"
    return {"ready": publishing_configured(),
            "deliveries": list_jobs(db, identity.organization_id, campaign_id)}


@router.post("/workspace/content/{content_id}/deliveries", status_code=202)
def schedule_delivery(content_id: int, payload: ScheduleDelivery, response: Response,
                      identity=Depends(require_marketing_write), db: Session = Depends(get_db),
                      if_match: str | None = Header(None), idempotency_key: str | None = Header(None)):
    if not publishing_configured():
        raise HTTPException(503, "Publishing is not enabled on this environment.")
    response.headers["Cache-Control"] = "private, no-store"
    return {"deliveries": schedule(db, identity.organization_id, identity.user_id,
                                   content_id, if_match, idempotency_key, payload)}


@router.delete("/workspace/deliveries/{job_id}")
def cancel_delivery(job_id: int, response: Response,
                    identity=Depends(require_marketing_write), db: Session = Depends(get_db)):
    response.headers["Cache-Control"] = "private, no-store"
    return {"delivery": cancel(db, identity.organization_id, identity.user_id, job_id)}


@router.api_route(MEDIA_PATH + "{credential}", methods=["GET", "HEAD"], include_in_schema=False)
def publish_media(credential: str, request: Request, db: Session = Depends(get_db)):
    cache_headers = {"Cache-Control": "private, no-store", "X-Content-Type-Options": "nosniff",
                     "Referrer-Policy": "no-referrer"}
    if not publishing_configured() or not re.fullmatch(r"[A-Za-z0-9_-]{43}", credential):
        return Response(status_code=404, headers=cache_headers)
    grant = hashlib.sha256(credential.encode()).hexdigest()
    # Authorization and media slicing share the same statement snapshot.
    media_scope = """
        FROM publish_jobs j
        JOIN content_items i ON i.id = j.content_id AND i.revision = j.content_revision
        JOIN campaigns c ON c.id = i.campaign_id
        LEFT JOIN brands b ON b.id = c.brand_id
        JOIN content_media m ON m.id = j.media_id AND m.content_id = i.id
          AND m.workspace_id = j.workspace_id AND m.sha256 = j.media_sha256
        JOIN platform_connections pc ON pc.id = j.connection_id AND pc.workspace_id = j.workspace_id
          AND pc.generation = j.connection_generation AND pc.status = 'connected'
          AND pc.platform = j.platform AND pc.remote_account_id = j.destination_id
        WHERE j.media_grant_digest = :grant AND j.media_grant_expires_at > clock_timestamp()
          AND j.status = 'publishing' AND j.phase IN ('sending', 'poll', 'submit', 'submitting')
          AND i.status = 'approved' AND i.approved_at = j.approved_at
          AND i.approved_by_user_id = j.approved_by_user_id AND i.deleted_at IS NULL
          AND c.archived_at IS NULL
          AND (c.workspace_id = j.workspace_id OR (c.workspace_id IS NULL AND b.tenant_id = j.workspace_id))
    """
    row = db.execute(text("SELECT m.media_type, m.size_bytes, m.sha256 " + media_scope),
                     {"grant": grant}).first()
    if row is None:
        return Response(status_code=404, headers=cache_headers)
    total = row.size_bytes
    start, end, status = 0, total - 1, 200
    range_header = request.headers.get("range")
    if range_header:
        match = RANGE.fullmatch(range_header)
        if not match or not any(match.groups()):
            return Response(status_code=416, headers={**cache_headers, "Content-Range": f"bytes */{total}"})
        if match[1]:
            start = int(match[1])
            end = min(end, int(match[2])) if match[2] else end
        else:
            start = max(0, total - int(match[2]))
        if start >= total or end < start:
            return Response(status_code=416, headers={**cache_headers, "Content-Range": f"bytes */{total}"})
        status = 206
        cache_headers["Content-Range"] = f"bytes {start}-{end}/{total}"
    length = end - start + 1
    cache_headers.update({"Accept-Ranges": "bytes", "Content-Length": str(length), "ETag": f'"{row.sha256}"'})
    content = b""
    if request.method != "HEAD":
        content = db.scalar(text("SELECT substring(m.media_bytes, :start, :length) " + media_scope),
                            {"grant": grant, "start": start + 1, "length": length})
        if content is None:
            return Response(status_code=404, headers={"Cache-Control": "private, no-store"})
    return Response(content=content, status_code=status, media_type=row.media_type, headers=cache_headers)
