"""Verified deletion requests and staff fulfillment for a single owned workspace."""

import argparse
import hashlib
import os
import secrets
from uuid import UUID, uuid4

from fastapi import HTTPException
from gm_auth.passwords import verify_password
from sqlalchemy import text

from app.database import engine

LOCK = "SELECT pg_advisory_xact_lock(hashtextextended(:workspace, 71))"


def _digest(value):
    return hashlib.sha256(value.encode()).hexdigest()


def _owner(connection, workspace, user):
    return connection.execute(text("""
        SELECT u.email, u.password_hash FROM gm_auth_users u
        JOIN gm_auth_memberships m ON m.user_id=u.id
        WHERE u.id=:user AND m.organization_id=:workspace AND u.is_active
          AND jsonb_exists(m.roles::jsonb, 'owner')
        FOR UPDATE OF u, m
    """), {"workspace": workspace, "user": user}).mappings().first()


def request_deletion(database, workspace, user, password, scope):
    """Use current password proof in addition to the signed-in owner session."""
    receipt = secrets.token_urlsafe(32)
    with database.begin() as connection:
        connection.execute(text(LOCK), {"workspace": workspace})
        owner = _owner(connection, workspace, user)
        if not owner or not verify_password(password, owner["password_hash"]):
            raise HTTPException(403, "Could not verify workspace ownership.")
        duplicate = connection.scalar(text("""
            SELECT 1 FROM goodmarketing_data_deletion_requests
            WHERE workspace_id=:workspace AND user_id=:user AND scope=:scope AND status='pending'
        """), {"workspace": workspace, "user": user, "scope": scope})
        if duplicate:
            raise HTTPException(409, "A deletion request for this scope is already pending.")
        request_id = uuid4()
        connection.execute(text("""
            INSERT INTO goodmarketing_data_deletion_requests (id, receipt_digest, user_id, workspace_id, scope)
            VALUES (:id, :receipt, :user, :workspace, :scope)
        """), {"id": request_id, "receipt": _digest(receipt), "user": user, "workspace": workspace, "scope": scope})
    return {"id": str(request_id), "receipt": receipt, "status": "pending"}


def request_status(database, receipt):
    with database.connect() as connection:
        row = connection.execute(text("""
            SELECT status, requested_at, completed_at, disposition FROM goodmarketing_data_deletion_requests
            WHERE receipt_digest=:receipt
        """), {"receipt": _digest(receipt)}).mappings().first()
    if row is None:
        raise HTTPException(404, "Deletion request not found.")
    return dict(row)


def fulfill(request_id, *, database=engine, provider_outcomes_reviewed=False):
    """Staff-only CLI entry point. Remove primary data and detach the status record."""
    with database.begin() as connection:
        workspace = connection.scalar(text("""
            SELECT workspace_id FROM goodmarketing_data_deletion_requests WHERE id=:id
        """), {"id": request_id})
        if not workspace:
            raise ValueError("No pending request with that ID")
        connection.execute(text(LOCK), {"workspace": workspace})
        request = connection.execute(text("""
            SELECT * FROM goodmarketing_data_deletion_requests
            WHERE id=:id AND status='pending' FOR UPDATE
        """), {"id": request_id}).mappings().first()
        if request is None:
            raise ValueError("No pending request with that ID")
        user, scope = request["user_id"], request["scope"]
        owner = _owner(connection, workspace, user)
        if not owner:
            raise ValueError("Ownership changed; manual review required")
        params = {"workspace": workspace, "user": user, "email": owner["email"], "platform": scope}

        if scope == "account":
            connection.execute(text("SELECT id FROM gm_auth_organizations WHERE id=:workspace FOR UPDATE"), params)
            memberships = connection.execute(text("""
                SELECT user_id, organization_id FROM gm_auth_memberships
                WHERE user_id=:user OR organization_id=:workspace FOR UPDATE
            """), params).all()
            if len(memberships) != 1:
                raise ValueError("Shared accounts or workspaces require manual review")

        # Jobs with a persisted send intent require provider read-back before deletion.
        # Taking the job locks before purging lets an in-flight transaction settle.
        jobs = connection.execute(text("""
            SELECT phase, status FROM publish_jobs WHERE workspace_id=:workspace
              AND (:platform='account' OR platform=:platform)
            FOR UPDATE
        """), params).all()
        if any(phase in {"sending", "submitting", "confirm", "reconcile"} for phase, _ in jobs):
            raise ValueError("A provider send is unresolved; reconcile it before deletion")
        if not provider_outcomes_reviewed and any(status == "awaiting_confirmation" for _, status in jobs):
            raise ValueError("Review ambiguous provider outcomes before deletion")
        for sql in (
            "DELETE FROM publish_jobs WHERE workspace_id=:workspace AND (:platform='account' OR platform=:platform)",
            "DELETE FROM meta_oauth_states WHERE workspace_id=:workspace AND (:platform='account' OR platform=:platform)",
            "DELETE FROM platform_connections WHERE workspace_id=:workspace AND (:platform='account' OR platform=:platform)",
        ):
            connection.execute(text(sql), params)

        if scope == "account":
            for sql in (
                "DELETE FROM goodmarketing_account_consents WHERE user_id=:user",
                "DELETE FROM goodmarketing_email_verifications WHERE email=:email",
                "DELETE FROM goodmarketing_invitations WHERE organization_id=:workspace OR email=:email",
                "DELETE FROM goodmarketing_workspace_profiles WHERE organization_id=:workspace",
                "DELETE FROM brands WHERE tenant_id=:workspace",
                "DELETE FROM gm_auth_password_resets WHERE user_id=:user",
                "DELETE FROM gm_auth_refresh_sessions WHERE user_id=:user OR organization_id=:workspace",
                "DELETE FROM gm_auth_audit_events WHERE user_id=:user OR organization_id=:workspace",
                "DELETE FROM gm_auth_memberships WHERE user_id=:user AND organization_id=:workspace",
                "DELETE FROM gm_auth_users WHERE id=:user",
                "DELETE FROM gm_auth_organizations WHERE id=:workspace",
            ):
                connection.execute(text(sql), params)
            # The consumed DEV slot is intentionally not reopened. Drop its account email.
            connection.execute(text("""
                UPDATE goodmarketing_dev_enrollment SET email=NULL
                WHERE email=:email
            """), params)

        connection.execute(text("""
            UPDATE goodmarketing_data_deletion_requests
            SET status='completed', completed_at=now(), user_id=NULL, workspace_id=NULL
            WHERE id=:id OR (:platform='account' AND workspace_id=:workspace AND user_id=:user)
        """), {**params, "id": request_id})


def decline(request_id, reason, *, database=engine):
    with database.begin() as connection:
        updated = connection.execute(text("""
            UPDATE goodmarketing_data_deletion_requests
            SET status='declined', disposition=:reason, completed_at=now(), user_id=NULL, workspace_id=NULL
            WHERE id=:id AND status='pending' RETURNING id
        """), {"id": request_id, "reason": reason}).scalar()
        if not updated:
            raise ValueError("No pending request with that ID")


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("operation", choices=["list", "review", "fulfill", "decline"])
    parser.add_argument("--request-id", type=UUID)
    parser.add_argument("--primary-data-approved", action="store_true")
    parser.add_argument("--provider-outcomes-reviewed", action="store_true")
    parser.add_argument("--reason", choices=["withdrawn", "ownership_changed", "shared_workspace"])
    args = parser.parse_args()
    if not os.environ.get("DATABASE_URL"):
        parser.error("An explicit application database binding is required")
    if args.operation == "list":
        with engine.connect() as connection:
            rows = connection.execute(text("""
                SELECT id, scope, requested_at FROM goodmarketing_data_deletion_requests
                WHERE status='pending' ORDER BY requested_at LIMIT 100
            """))
            for request_id, scope, requested_at in rows:
                print(request_id, scope, requested_at.isoformat())
        return
    if args.operation == "review":
        if not args.request_id:
            parser.error("Review requires a request ID")
        with engine.connect() as connection:
            request = connection.execute(text("""
                SELECT workspace_id, scope FROM goodmarketing_data_deletion_requests
                WHERE id=:id AND status='pending'
            """), {"id": args.request_id}).mappings().first()
            if not request:
                parser.error("No pending request with that ID")
            rows = connection.execute(text("""
                SELECT platform, status, phase, count(*) FROM publish_jobs
                WHERE workspace_id=:workspace_id AND (:scope='account' OR platform=:scope)
                GROUP BY platform,status,phase ORDER BY platform,status,phase
            """), request)
            print("Workspace", request["workspace_id"], "scope", request["scope"])
            for platform, status, phase, count in rows:
                print(platform, status, phase, count)
        return
    if not args.request_id or not args.primary_data_approved:
        parser.error("Resolution requires a reviewed request ID and explicit approval")
    try:
        if args.operation == "decline":
            if not args.reason:
                parser.error("Declining a request requires a disposition")
            decline(args.request_id, args.reason)
        else:
            fulfill(args.request_id, provider_outcomes_reviewed=args.provider_outcomes_reviewed)
    except ValueError as exc:
        parser.error(str(exc))


if __name__ == "__main__":
    main()
