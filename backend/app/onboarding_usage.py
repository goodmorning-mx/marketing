"""Durable, zero-charge records for onboarding assistant generations."""
from __future__ import annotations

import os
from dataclasses import dataclass
from decimal import Decimal

import psycopg
from fastapi import HTTPException
from psycopg.rows import dict_row


@dataclass(frozen=True)
class ObservedUsage:
    """Usage metadata returned by the provider; None means the value is unknown."""

    generation_id: str
    model: str
    input_tokens: int | None = None
    output_tokens: int | None = None
    cached_tokens: int | None = None
    provider_cost: Decimal | None = None


def _connection():
    url = os.getenv("DATABASE_URL", "")
    if not url:
        raise HTTPException(status_code=503, detail="Usage storage is not configured.")
    url = url.replace("postgresql+psycopg://", "postgresql://", 1)
    try:
        return psycopg.connect(url, row_factory=dict_row, connect_timeout=5)
    except psycopg.Error as exc:
        raise HTTPException(status_code=503, detail="Usage storage is temporarily unavailable.") from exc


def record_usage(organization_id: str, user_id: str, usage: ObservedUsage) -> bool:
    """Record one provider generation; return False for an idempotent duplicate."""
    if not usage.generation_id or not usage.model:
        raise ValueError("generation_id and model are required")
    try:
        with _connection() as connection:
            inserted = connection.execute(
                """INSERT INTO goodmarketing_onboarding_usage (
                       organization_id, user_id, provider, generation_id, model,
                       input_tokens, output_tokens, cached_tokens, provider_cost
                   ) VALUES (%s, %s, 'openrouter', %s, %s, %s, %s, %s, %s)
                   ON CONFLICT (organization_id, generation_id) DO NOTHING
                   RETURNING generation_id""",
                (
                    organization_id,
                    user_id,
                    usage.generation_id,
                    usage.model,
                    usage.input_tokens,
                    usage.output_tokens,
                    usage.cached_tokens,
                    usage.provider_cost,
                ),
            ).fetchone()
        return inserted is not None
    except psycopg.Error as exc:
        raise HTTPException(status_code=503, detail="Usage storage is temporarily unavailable.") from exc
