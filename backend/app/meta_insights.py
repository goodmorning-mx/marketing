"""Read-only Meta Graph v27.0 Insights transport."""

import json
import re
from datetime import datetime, timedelta, timezone
from urllib.error import HTTPError, URLError
from urllib.parse import urlencode
from urllib.request import Request, build_opener

from app.meta_delivery import HOSTS, VERSION, DeliveryError, NoRedirect, graph_host, provider_id
MAX_PAGES = 4
MAX_BODY = 262_144


class AnalyticsError(Exception):
    def __init__(self, code, retry_after=None):
        self.code = code
        self.retry_after = retry_after
        super().__init__(code)


def _id(value):
    try:
        return provider_id(value)
    except DeliveryError:
        raise AnalyticsError("provider_rejected") from None


def _integer(value):
    if isinstance(value, bool):
        return None
    if isinstance(value, int) and value >= 0:
        return value
    if isinstance(value, float) and value.is_integer() and value >= 0:
        return int(value)
    return None


class MetaInsights:
    def __init__(self, opener=None):
        self.opener = opener or build_opener(NoRedirect)

    def _get(self, host, path, token, params):
        url = f"https://{host}/{VERSION}/{path}?{urlencode(params)}"
        req = Request(url, headers={"Authorization": f"Bearer {token}", "Accept": "application/json"})
        try:
            with self.opener.open(req, timeout=12) as response:
                raw = response.read(MAX_BODY + 1)
            if len(raw) > MAX_BODY:
                raise AnalyticsError("retryable")
            payload = json.loads(raw)
        except HTTPError as exc:
            try:
                body = json.loads(exc.read(16_385))
                err = body.get("error", {}) if isinstance(body, dict) else {}
            except (ValueError, OSError):
                err = {}
            finally:
                exc.close()
            retry = None
            try:
                retry = max(0, min(86400, int(exc.headers.get("Retry-After"))))
            except (AttributeError, TypeError, ValueError):
                pass
            code = err.get("code") if isinstance(err, dict) and isinstance(err.get("code"), int) else None
            message = err.get("message", "") if isinstance(err, dict) else ""
            if code == 10 and isinstance(message, str) and "not enough viewers" in message.lower():
                raise AnalyticsError("threshold") from None
            if isinstance(message, str) and "100 or more likes" in message.lower():
                raise AnalyticsError("threshold") from None
            if exc.code == 429 or code in {4, 17, 32, 341, 613, 80002, 80004, 9007}:
                raise AnalyticsError("throttled", retry) from None
            if exc.code == 401 or code in {190, 102}:
                raise AnalyticsError("reconnect_required") from None
            if code in {10, 200, 294, 283}:
                raise AnalyticsError("permission_required") from None
            if exc.code >= 500 or exc.code in {408, 409} or (isinstance(err, dict) and err.get("is_transient")):
                raise AnalyticsError("retryable", retry) from None
            raise AnalyticsError("provider_rejected") from None
        except (URLError, OSError, TimeoutError):
            raise AnalyticsError("retryable") from None
        except (ValueError, TypeError):
            raise AnalyticsError("provider_rejected") from None
        if not isinstance(payload, dict) or "error" in payload:
            raise AnalyticsError("provider_rejected")
        return payload

    def _data(self, platform, token, remote_id, metrics, params, *, method="legacy"):
        host = graph_host(platform, method)
        path = f"{_id(remote_id)}/insights"
        rows, cursor = [], None
        seen_cursors = set()
        for page in range(MAX_PAGES):
            query = dict(params)
            query["metric"] = ",".join(metrics)
            if cursor:
                query["after"] = cursor
            result = self._get(host, path, token, query)
            data = result.get("data")
            if not isinstance(data, list):
                raise AnalyticsError("provider_rejected")
            rows.extend(row for row in data if isinstance(row, dict))
            paging = result.get("paging")
            has_more = False
            next_cursor = None
            if isinstance(paging, dict):
                next_link = paging.get("next")
                has_more = isinstance(next_link, str) and bool(next_link.strip())
                cursors = paging.get("cursors")
                candidate = cursors.get("after") if isinstance(cursors, dict) else None
                if isinstance(candidate, str) and 1 <= len(candidate) <= 512 and re.fullmatch(r"[A-Za-z0-9._~=-]+", candidate):
                    next_cursor = candidate
            if not has_more:
                break
            if not next_cursor or next_cursor in seen_cursors or page == MAX_PAGES - 1:
                raise AnalyticsError("retryable")
            seen_cursors.add(next_cursor)
            cursor = next_cursor
        return rows

    @staticmethod
    def _date(value):
        if not isinstance(value, str):
            return None
        try:
            parsed = datetime.fromisoformat(value.replace("Z", "+00:00"))
            return parsed.astimezone(timezone.utc) if parsed.utcoffset() is not None else None
        except ValueError:
            return None

    def collect(self, platform, token, remote_id, subject, period, as_of, *, method="legacy"):
        valid_periods = {"1d", "7d", "28d", "30d", "365d", "lifetime"}
        if platform not in HOSTS or subject not in {"account", "content"} or period not in valid_periods:
            raise AnalyticsError("provider_rejected")
        if not isinstance(token, str) or not token or not isinstance(as_of, datetime) or as_of.utcoffset() is None:
            raise AnalyticsError("provider_rejected")
        as_of = as_of.astimezone(timezone.utc)
        if platform == "facebook":
            if subject == "account":
                if period == "lifetime":
                    raise AnalyticsError("provider_rejected")
                period_name = {"1d": "day", "7d": "week", "28d": "days_28"}.get(period)
                if period_name is None:
                    raise AnalyticsError("unsupported_period")
                names = ["page_media_view", "page_total_media_view_unique"]
                rows = self._data(platform, token, remote_id, names, {"period": period_name})
                vals, candidates_by_metric = {}, {}
                for name in names:
                    candidates = []
                    for row in rows:
                        if row.get("name") != name or row.get("period") != period_name:
                            continue
                        for item in row.get("values", []) if isinstance(row.get("values"), list) else []:
                            if not isinstance(item, dict):
                                continue
                            end = self._date(item.get("end_time"))
                            if end and end <= as_of:
                                candidates.append((end, _integer(item.get("value"))))
                    candidates_by_metric[name] = candidates
                all_ends = [end for candidates in candidates_by_metric.values() for end, _ in candidates]
                end = max(all_ends) if all_ends else None
                for name, candidates in candidates_by_metric.items():
                    vals[name] = next((value for sample_end, value in candidates if sample_end == end), None)
                start = end - timedelta(days={"1d": 1, "7d": 7, "28d": 28}[period]) if end else None
                coverage = "reported" if all(v is not None for v in vals.values()) else ("delayed_or_unavailable" if any(v is not None for v in vals.values()) else "unavailable")
                return {"values": vals, "coverage": f"{coverage}; paid_and_organic", "period_start": start, "period_end": end}
            if period != "lifetime":
                raise AnalyticsError("provider_rejected")
            names = ["post_media_view", "post_total_media_view_unique", "post_reactions_by_type_total"]
            rows = self._data(platform, token, remote_id, names, {"period": "lifetime"})
            vals = {name: None for name in names}
            for row in rows:
                name = row.get("name")
                if name not in vals:
                    continue
                values = row.get("values")
                if isinstance(values, list) and values:
                    value = values[0].get("value") if isinstance(values[0], dict) else None
                    if name == "post_reactions_by_type_total" and isinstance(value, dict):
                        nums = [_integer(v) for v in value.values()]
                        vals[name] = sum(v for v in nums if v is not None) if nums else None
                    else:
                        vals[name] = _integer(value)
            return {"values": vals, "coverage": "lifetime; paid_and_organic", "period_start": None, "period_end": as_of}

        if subject == "account":
            names = ["reach", "total_interactions"]
            delta = {"1d": 1, "7d": 7, "28d": 28, "30d": 30, "365d": 365}.get(period)
            if period == "lifetime":
                start = None
                params = {"period": "lifetime", "metric_type": "total_value"}
            elif delta is None:
                raise AnalyticsError("unsupported_period")
            else:
                start = as_of - timedelta(days=delta)
                params = {
                    "period": "day" if period in {"7d", "28d"} else "total_over_range",
                    "metric_type": "total_value", "since": int(start.timestamp()), "until": int(as_of.timestamp()),
                }
            rows = self._data(platform, token, remote_id, names, params, method=method)
            vals = {name: None for name in names}
            for row in rows:
                if row.get("name") in vals:
                    total = row.get("total_value")
                    vals[row["name"]] = _integer(total.get("value")) if isinstance(total, dict) else None
            populated = sum(v is not None for v in vals.values())
            coverage = "reported" if populated == len(names) else ("delayed_or_unavailable" if populated else "unavailable")
            return {"values": vals, "coverage": f"{coverage}; paid_and_organic", "period_start": start, "period_end": as_of}
        if period != "lifetime":
            raise AnalyticsError("provider_rejected")
        names = ["views", "reach", "total_interactions"]
        rows = self._data(platform, token, remote_id, names, {"period": "lifetime"}, method=method)
        vals = {name: None for name in names}
        for row in rows:
            if row.get("name") in vals:
                values = row.get("values")
                if isinstance(values, list) and values:
                    vals[row["name"]] = _integer(values[0].get("value")) if isinstance(values[0], dict) else None
        populated = sum(v is not None for v in vals.values())
        coverage = "reported" if populated == len(names) else ("delayed_or_unavailable" if populated else "unavailable")
        return {"values": vals, "coverage": f"{coverage}; organic", "period_start": None, "period_end": as_of}
