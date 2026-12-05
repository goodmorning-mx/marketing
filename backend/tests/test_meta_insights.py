import io
import json
from datetime import datetime
from urllib.parse import parse_qs, urlsplit

import pytest

from app.meta_insights import AnalyticsError, MetaInsights


class GraphHTTP:
    def __init__(self, *payloads):
        self.payloads = iter(payloads)
        self.requests = []

    def open(self, request, timeout):
        self.requests.append(request)
        return io.BytesIO(json.dumps(next(self.payloads)).encode())


def test_facebook_account_selects_latest_report_and_never_sums_unique_days():
    http = GraphHTTP({"data": [
        {"name": "page_media_view", "period": "week", "values": [
            {"value": 20, "end_time": "2026-11-20T08:00:00+00:00"},
            {"value": 30, "end_time": "2026-11-27T08:00:00+00:00"}]},
        {"name": "page_total_media_view_unique", "period": "week", "values": [
            {"value": 8, "end_time": "2026-11-20T08:00:00+00:00"},
            {"value": 12, "end_time": "2026-11-27T08:00:00+00:00"}]},
    ]})
    result = MetaInsights(http).collect("facebook", "secret", "123", "account", "7d",
                              datetime.fromisoformat("2026-11-28T00:00:00+00:00"))
    assert result["values"] == {"page_media_view": 30, "page_total_media_view_unique": 12}
    assert result["coverage"] == "reported; paid_and_organic"
    request = http.requests[0]
    assert urlsplit(request.full_url).hostname == "graph.facebook.com"
    assert urlsplit(request.full_url).path == "/v27.0/123/insights"
    assert request.get_header("Authorization") == "Bearer secret"
    assert parse_qs(urlsplit(request.full_url).query)["period"] == ["week"]


def test_facebook_metrics_must_share_newest_provider_window():
    http = GraphHTTP({"data": [
        {"name": "page_media_view", "period": "week", "values": [
            {"value": 30, "end_time": "2026-11-27T08:00:00+00:00"}]},
        {"name": "page_total_media_view_unique", "period": "week", "values": [
            {"value": 8, "end_time": "2026-11-20T08:00:00+00:00"}]},
    ]})
    result = MetaInsights(http).collect("facebook", "secret", "123", "account", "7d",
                                        datetime.fromisoformat("2026-11-28T00:00:00+00:00"))
    assert result["values"] == {"page_media_view": 30, "page_total_media_view_unique": None}
    assert result["period_end"].isoformat() == "2026-11-27T08:00:00+00:00"
    assert result["coverage"] == "delayed_or_unavailable; paid_and_organic"


def test_instagram_account_zero_and_missing_are_distinct_and_uses_bounded_cursor():
    http = GraphHTTP(
        {"data": [{"name": "reach", "total_value": {"value": 0}}],
         "paging": {"cursors": {"after": "trusted_cursor"}, "next": "https://evil.example/steal?access_token=x"}},
        {"data": [{"name": "total_interactions", "total_value": {"value": 4}}]},
    )
    result = MetaInsights(http).collect("instagram", "secret", "9988", "account", "28d",
                                        datetime.fromisoformat("2026-11-28T00:00:00+00:00"))
    assert result["values"] == {"reach": 0, "total_interactions": 4}
    assert result["coverage"] == "reported; paid_and_organic"
    assert len(http.requests) == 2
    assert all(urlsplit(req.full_url).hostname == "graph.instagram.com" for req in http.requests)
    assert parse_qs(urlsplit(http.requests[1].full_url).query)["after"] == ["trusted_cursor"]
    assert all("evil.example" not in req.full_url and "secret" not in req.full_url for req in http.requests)


def test_cursor_without_provider_next_is_last_page():
    http = GraphHTTP({"data": [], "paging": {"cursors": {"after": "cursor-that-is-not-next"}}})
    MetaInsights(http).collect("instagram", "secret", "9988", "account", "7d",
                               datetime.fromisoformat("2026-11-28T00:00:00+00:00"))
    assert len(http.requests) == 1


def test_has_more_without_valid_cursor_is_retryable():
    http = GraphHTTP({"data": [], "paging": {"next": "https://graph.instagram.com/arbitrary"}})
    with pytest.raises(AnalyticsError) as raised:
        MetaInsights(http).collect("instagram", "secret", "9988", "account", "7d",
                                  datetime.fromisoformat("2026-11-28T00:00:00+00:00"))
    assert raised.value.code == "retryable"
    assert len(http.requests) == 1


def test_fourth_page_with_more_results_is_retryable():
    pages = [{"data": [], "paging": {"next": "marker", "cursors": {"after": f"cursor{i}"}}}
             for i in range(4)]
    http = GraphHTTP(*pages)
    with pytest.raises(AnalyticsError) as raised:
        MetaInsights(http).collect("instagram", "secret", "9988", "account", "7d",
                                  datetime.fromisoformat("2026-11-28T00:00:00+00:00"))
    assert raised.value.code == "retryable"
    assert len(http.requests) == 4


def test_instagram_media_empty_metrics_are_null_not_zero():
    http = GraphHTTP({"data": [{"name": "views", "values": [{"value": 0}]}]})
    result = MetaInsights(http).collect("instagram", "secret", "9988", "content", "lifetime",
                                        datetime.fromisoformat("2026-11-28T00:00:00+00:00"))
    assert result["values"] == {"views": 0, "reach": None, "total_interactions": None}
    assert result["coverage"] == "delayed_or_unavailable; organic"


def test_facebook_content_sums_reaction_breakdown_only_when_returned():
    http = GraphHTTP({"data": [
        {"name": "post_media_view", "values": [{"value": 7}]},
        {"name": "post_total_media_view_unique", "values": [{"value": 3}]},
        {"name": "post_reactions_by_type_total", "values": [{"value": {"like": 2, "love": 1}}]},
    ]})
    result = MetaInsights(http).collect("facebook", "secret", "123_4", "content", "lifetime",
                                        datetime.fromisoformat("2026-11-28T00:00:00+00:00"))
    assert result["values"]["post_reactions_by_type_total"] == 3


@pytest.mark.parametrize("code,message,expected", [(190, "bad token", "reconnect_required"),
                                                        (200, "missing scope", "permission_required"),
                                                        (4, "throttle", "throttled"),
                                                        (10, "Not enough viewers for the media to show insights", "threshold"),
                                                        (10, "Insights data is only available for Pages with 100 or more likes", "threshold")])
def test_provider_errors_are_classified(code, message, expected):
    class Failure:
        headers = {}
        def read(self, size):
            return json.dumps({"error": {"code": code, "message": message}}).encode()
        def close(self):
            pass
    from urllib.error import HTTPError
    error = HTTPError("https://graph.facebook.com", 400, "bad", {}, Failure())
    class BrokenHTTP:
        def open(self, request, timeout):
            raise error
    with pytest.raises(AnalyticsError) as raised:
        MetaInsights(BrokenHTTP()).collect("facebook", "secret", "123", "account", "7d",
                                            datetime.fromisoformat("2026-11-28T00:00:00+00:00"))
    assert raised.value.code == expected
    assert "secret" not in str(raised.value)


@pytest.mark.parametrize("method", ["unified", "facebook_page"])
def test_instagram_graph_paths_read_account_and_confirmed_media_insights(method):
    http = GraphHTTP({"data": [{"name": "reach", "total_value": {"value": 17}}]},
                     {"data": [{"name": "views", "values": [{"value": 29}]}]})
    now = datetime.fromisoformat("2026-11-28T00:00:00+00:00")
    provider = MetaInsights(http)
    assert provider.collect("instagram", "synthetic", "123", "account", "7d", now, method=method)["values"]["reach"] == 17
    assert provider.collect("instagram", "synthetic", "456", "content", "lifetime", now, method=method)["values"]["views"] == 29
    assert [urlsplit(req.full_url).path for req in http.requests] == ["/v27.0/123/insights", "/v27.0/456/insights"]
    assert all(urlsplit(req.full_url).hostname == "graph.facebook.com" for req in http.requests)
