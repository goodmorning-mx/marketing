import io
import json
from types import SimpleNamespace
from urllib.error import HTTPError
from urllib.parse import parse_qs, urlsplit

import pytest

from app.meta_delivery import DeliveryError, MetaDelivery


class GraphHTTP:
    def __init__(self, *payloads):
        self.payloads = iter(payloads)
        self.requests = []

    def open(self, request, timeout):
        self.requests.append((request.get_method(), request.full_url, request.data, timeout))
        assert request.get_header("Authorization") == "Bearer fixture-token"
        value = next(self.payloads)
        if isinstance(value, Exception):
            raise value
        return io.BytesIO(json.dumps(value).encode())


def test_v27_facebook_feed_link_photo_and_post_readback():
    http = GraphHTTP({"id": "123_9"}, {"id": "123_10"},
                     {"id": "805", "post_id": "123_11"},
                     {"id": "123_11", "is_published": True,
                      "created_time": "2026-11-28T10:00:00+00:00",
                      "permalink_url": "https://www.facebook.com/123/posts/11"})
    provider = MetaDelivery(http)
    job = {"destination_id": "123", "platform": "facebook", "remote_post_id": "123_11"}
    item = SimpleNamespace(kind="text", copy="Caption", link_url="https://example.net/")
    assert provider.send_facebook(job, item, "fixture-token", None) == "123_9"
    item.kind = "link"
    assert provider.send_facebook(job, item, "fixture-token", None) == "123_10"
    item.kind = "photo"
    assert provider.send_facebook(job, item, "fixture-token", "https://media.example.net/one") == "123_11"
    assert provider.confirm(job, "fixture-token")[1] == "https://www.facebook.com/123/posts/11"
    assert [urlsplit(req[1]).path for req in http.requests] == [
        "/v27.0/123/feed", "/v27.0/123/feed", "/v27.0/123/photos", "/v27.0/123_11",
    ]
    assert parse_qs(http.requests[1][2].decode())["link"] == ["https://example.net/"]
    assert parse_qs(http.requests[2][2].decode())["caption"] == ["Caption"]


def test_v27_ig_media_formats_readiness_limit_publish_and_readback():
    http = GraphHTTP({"data": [{"quota_usage": 4, "config": {"quota_total": 100}}]},
                     {"id": "20"}, {"id": "21"}, {"status_code": "FINISHED"}, {"id": "22"},
                     {"id": "22", "timestamp": "2026-11-28T10:00:00+00:00",
                      "permalink": "https://www.instagram.com/reel/synthetic/"})
    provider = MetaDelivery(http)
    job = {"destination_id": "123", "platform": "instagram", "container_id": "21", "remote_post_id": "22"}
    item = SimpleNamespace(kind="photo", copy="Caption")
    assert provider.quota_available(job, "fixture-token")
    assert provider.create_container(job, item, "fixture-token", "https://media.example.net/photo") == "20"
    item.kind = "reel"
    assert provider.create_container(job, item, "fixture-token", "https://media.example.net/reel") == "21"
    assert provider.container_status(job, "fixture-token") == "FINISHED"
    assert provider.send_instagram(job, "fixture-token") == "22"
    assert provider.confirm(job, "fixture-token")[1] == "https://www.instagram.com/reel/synthetic/"
    assert all(urlsplit(req[1]).hostname == "graph.instagram.com" for req in http.requests)
    assert parse_qs(http.requests[1][2].decode())["image_url"] == ["https://media.example.net/photo"]
    assert parse_qs(http.requests[2][2].decode())["media_type"] == ["REELS"]
    assert parse_qs(http.requests[4][2].decode())["creation_id"] == ["21"]


@pytest.mark.parametrize("status,code,expected", [
    (400, 100, "provider_rejected"), (400, 190, "reconnect_required"),
    (429, 4, "throttled"), (502, 2, "ambiguous"),
])
def test_provider_failure_classification_does_not_expose_details(status, code, expected):
    sensitive_error = io.BytesIO(json.dumps({"error": {"code": code, "message": "fixture-token"}}).encode())
    error = HTTPError("https://graph.facebook.com/", status, "failed", {}, sensitive_error)
    provider = MetaDelivery(GraphHTTP(error))
    with pytest.raises(DeliveryError, match=expected) as raised:
        provider.request("facebook", "fixture-token", "123")
    assert "fixture-token" not in str(raised.value)


@pytest.mark.parametrize("method", ["unified", "facebook_page"])
def test_instagram_graph_paths_publish_with_the_facebook_graph_host(method):
    http = GraphHTTP({"id": "20"}, {"status_code": "FINISHED"}, {"id": "22"})
    provider = MetaDelivery(http)
    job = {"destination_id": "123", "platform": "instagram", "container_id": "20", "onboarding_method": method}
    item = SimpleNamespace(kind="reel", copy="Caption")
    assert provider.create_container(job, item, "fixture-token", "https://media.example.net/reel") == "20"
    assert provider.container_status(job, "fixture-token") == "FINISHED"
    assert provider.send_instagram(job, "fixture-token") == "22"
    assert all(urlsplit(req[1]).hostname == "graph.facebook.com" for req in http.requests)
