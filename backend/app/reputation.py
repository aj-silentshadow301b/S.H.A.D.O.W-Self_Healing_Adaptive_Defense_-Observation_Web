"""Optional, hostname-only lookup of recent urlscan.io reputation results."""

import json
import os
from urllib.error import HTTPError, URLError
from urllib.parse import urlencode
from urllib.request import Request, urlopen

from .analyzer import parse


def lookup_reputation(raw_url: str) -> dict:
    """Search historical scans; never submit or open the user's URL."""
    _, _, host, ip = parse(raw_url)
    if ip:
        return {
            "status": "unknown",
            "host": host,
            "message": "urlscan hostname history is not checked for raw IP addresses.",
            "matches": [],
        }

    query = f"page.domain:{host}"
    endpoint = "https://urlscan.io/api/v1/search/?" + urlencode(
        {"q": query, "size": 20}
    )
    headers = {
        "Accept": "application/json",
        "User-Agent": "S.H.A.D.O.W.-URL-Reputation/0.2.0",
    }
    api_key = os.getenv("URLSCAN_API_KEY", "").strip()
    if api_key:
        headers["API-Key"] = api_key

    try:
        request = Request(endpoint, headers=headers, method="GET")
        with urlopen(request, timeout=8) as response:
            payload = json.load(response)
    except HTTPError as exc:
        if exc.code == 429:
            message = "urlscan.io is rate limiting reputation lookups. Try again later."
        elif exc.code in {401, 403}:
            message = "urlscan.io rejected the lookup. Check the configured API key and quota."
        else:
            message = "urlscan.io could not complete the reputation lookup."
        return {"status": "unknown", "host": host, "message": message, "matches": []}
    except (TimeoutError, URLError, OSError, ValueError):
        return {
            "status": "unknown",
            "host": host,
            "message": "urlscan.io is unavailable; the local URL checks are still shown.",
            "matches": [],
        }

    results = payload.get("results")
    if not isinstance(results, list):
        return {
            "status": "unknown",
            "host": host,
            "message": "urlscan.io returned an unexpected response.",
            "matches": [],
        }

    matches = []
    for result in results:
        if not isinstance(result, dict):
            continue
        verdicts = result.get("verdicts") or {}
        urlscan = verdicts.get("urlscan") or {}
        community = verdicts.get("community") or {}
        categories = verdicts.get("categories") or urlscan.get("categories") or []
        if isinstance(categories, str):
            categories = [categories]
        malicious = (
            urlscan.get("malicious") is True
            or community.get("malicious") is True
            or "phishing" in {str(category).lower() for category in categories}
        )
        if not malicious:
            continue
        scan_id = result.get("_id") or (result.get("task") or {}).get("uuid")
        task = result.get("task") or {}
        matches.append(
            {
                "scan_id": str(scan_id) if scan_id else "",
                "date": str(task.get("time") or "")[:40],
                "categories": [str(category)[:50] for category in categories[:5]],
            }
        )
        if len(matches) == 5:
            break

    if matches:
        return {
            "status": "warning",
            "host": host,
            "message": "urlscan.io has recent historical scans of this hostname with malicious or phishing verdicts. Review the evidence; verdicts can be wrong or outdated.",
            "matches": matches,
        }
    if results:
        message = "Recent urlscan.io history was found, but none of the returned scans had a malicious or phishing verdict. This does not prove the link is safe."
    else:
        message = "No recent urlscan.io scan history was found for this hostname. This does not prove the link is safe."
    return {"status": "unknown", "host": host, "message": message, "matches": []}
