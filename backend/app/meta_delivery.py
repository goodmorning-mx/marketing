"""Graph v27.0 publishing transport. All credentials stay in backend requests."""

import json
import re
from datetime import datetime
from urllib.error import HTTPError, URLError
from urllib.parse import urlencode, urlsplit
from urllib.request import HTTPRedirectHandler, Request, build_opener

HOSTS = {"facebook": "graph.facebook.com", "instagram": "graph.instagram.com"}
VERSION = "v27.0"
THROTTLED = {4, 17, 32, 341, 613, 80002, 80004, 9007}
UNAUTHORIZED = {10, 102, 190, 200, 283, 294}
REJECTED = {100, 2207001, 2207009, 2207027, 2207028, 324, 368}


class DeliveryError(Exception):
    def __init__(self, reason):
        super().__init__(reason)
        self.reason = reason


class NoRedirect(HTTPRedirectHandler):
    def redirect_request(self, req, fp, code, msg, headers, newurl):
        return None


def provider_id(value):
    if isinstance(value, str) and re.fullmatch(r"[0-9]{1,64}(?:_[0-9]{1,64})?", value):
        return value
    raise DeliveryError("ambiguous")


def publication_time(value):
    if isinstance(value, str):
        try:
            instant = datetime.fromisoformat(value.replace("Z", "+00:00"))
            if instant.utcoffset() is not None:
                return instant
        except ValueError:
            pass
    return None


def permalink(value, platform):
    if not isinstance(value, str) or len(value) > 2048:
        return None
    try:
        url = urlsplit(value)
        domain = "facebook.com" if platform == "facebook" else "instagram.com"
        if (url.scheme == "https" and (url.hostname == domain or (url.hostname or "").endswith("." + domain))
                and not url.username and not url.password and url.port in {None, 443}):
            return value
    except ValueError:
        pass
    return None


def graph_host(platform, method="legacy"):
    if platform == "instagram" and method in {"unified", "facebook_page"}:
        return HOSTS["facebook"]
    return HOSTS[platform]


class MetaDelivery:
    def __init__(self, opener=None):
        self.opener = opener or build_opener(NoRedirect)

    def request(self, platform, token, object_id, edge="", *, fields=None, payload=None, method="legacy"):
        object_id = provider_id(object_id)
        url = f"https://{graph_host(platform, method)}/{VERSION}/{object_id}{edge}"
        if fields:
            url += "?" + urlencode({"fields": fields})
        request = Request(
            url, data=urlencode(payload).encode() if payload is not None else None,
            headers={"Authorization": f"Bearer {token}", "Accept": "application/json"},
            method="POST" if payload is not None else "GET",
        )
        try:
            with self.opener.open(request, timeout=12) as response:
                result = json.loads(response.read(524_289))
        except HTTPError as exc:
            try:
                data = json.loads(exc.read(65_536))
                error = data.get("error", {}) if isinstance(data, dict) else {}
            except (ValueError, OSError):
                error = {}
            finally:
                exc.close()
            code = error.get("code") if isinstance(error, dict) else None
            if exc.code >= 500 or exc.code in {408, 409}:
                raise DeliveryError("ambiguous") from None
            if exc.code == 429 or code in THROTTLED:
                raise DeliveryError("throttled") from None
            if exc.code == 401 or code in UNAUTHORIZED:
                raise DeliveryError("reconnect_required") from None
            if not (isinstance(error, dict) and error.get("is_transient")) and code in REJECTED:
                raise DeliveryError("provider_rejected") from None
            raise DeliveryError("ambiguous") from None
        except (URLError, OSError, ValueError):
            raise DeliveryError("ambiguous") from None
        if not isinstance(result, dict) or "error" in result:
            raise DeliveryError("ambiguous")
        return result

    def send_facebook(self, job, item, token, media_url):
        payload = {"message": item.copy}
        edge = "/feed"
        if item.kind == "link":
            payload["link"] = item.link_url
        if item.kind == "photo":
            payload = {"url": media_url, "caption": item.copy, "published": "true"}
            edge = "/photos"
        result = self.request("facebook", token, job["destination_id"], edge, payload=payload)
        return provider_id(result.get("post_id" if item.kind == "photo" else "id"))

    def quota_available(self, job, token):
        result = self.request("instagram", token, job["destination_id"], "/content_publishing_limit",
                              fields="config,quota_usage", method=job.get("onboarding_method", "legacy"))
        try:
            data = result["data"][0]
            return int(data["quota_usage"]) < int(data["config"]["quota_total"])
        except (KeyError, TypeError, ValueError, IndexError):
            raise DeliveryError("ambiguous") from None

    def create_container(self, job, item, token, media_url):
        payload = {"caption": item.copy, "image_url": media_url}
        if item.kind == "reel":
            payload = {"caption": item.copy, "video_url": media_url, "media_type": "REELS"}
        result = self.request("instagram", token, job["destination_id"], "/media", payload=payload, method=job.get("onboarding_method", "legacy"))
        return provider_id(result.get("id"))

    def container_status(self, job, token):
        result = self.request("instagram", token, job["container_id"], fields="status_code", method=job.get("onboarding_method", "legacy"))
        code = result.get("status_code")
        if code not in {"FINISHED", "IN_PROGRESS", "PUBLISHED", "ERROR", "EXPIRED"}:
            raise DeliveryError("ambiguous")
        return code

    def send_instagram(self, job, token):
        result = self.request("instagram", token, job["destination_id"], "/media_publish",
                              payload={"creation_id": job["container_id"]}, method=job.get("onboarding_method", "legacy"))
        return provider_id(result.get("id"))

    def confirm(self, job, token):
        platform, identifier = job["platform"], job["remote_post_id"]
        facebook = platform == "facebook"
        time_field, link_field = ("created_time", "permalink_url") if facebook else ("timestamp", "permalink")
        fields = f"id,{time_field},{link_field}" + (",is_published" if facebook else "")
        result = self.request(platform, token, identifier, fields=fields, method=job.get("onboarding_method", "legacy"))
        if provider_id(result.get("id")) != identifier or (facebook and result.get("is_published") is not True):
            raise DeliveryError("ambiguous")
        published = publication_time(result.get(time_field))
        if published is None:
            raise DeliveryError("ambiguous")
        return published, permalink(result.get(link_field), platform)
