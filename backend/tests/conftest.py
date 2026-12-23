import pytest


@pytest.fixture(autouse=True)
def synthetic_approved_account_policies(monkeypatch):
    """Tests use explicitly synthetic versions; production approval stays fail-closed."""
    from app import self_service

    monkeypatch.setattr(self_service, "APPROVED_ACCOUNT_POLICY_VERSIONS", {
        "terms": "synthetic-terms-v1",
        "privacy": "synthetic-privacy-v1",
    })
