"""Optional, hostname-only lookup of recent urlscan.io reputation results."""

import json
import os
from urllib.error import HTTPError, URLError
from urllib.parse import urlencode
from urllib.request import Request, urlopen

from .analyzer import parse
from .schemas import VERSION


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

    if "." not in host or host.endswith((".internal", ".local", ".localhost", ".test", ".invalid", ".example", ".home.arpa")):
        return {"status": "unknown", "host": host, "message": "Private or reserved hostname. No public history lookup was made.", "matches": []}

    query = f'page.domain.keyword:"{host}" AND task.visibility:public'
    endpoint = "https://urlscan.io/api/v1/search/?" + urlencode(
        {"q": query, "size": 20}
    )
    headers = {
        "Accept": "application/json",
        "User-Agent": f"S.H.A.D.O.W.-URL-Reputation/{VERSION}",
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

    results = payload.get("results") if isinstance(payload, dict) else None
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
        page, task = result.get("page"), result.get("task")
        if not isinstance(page, dict) or not isinstance(task, dict):
            continue
        if page.get("domain") != host or task.get("visibility") != "public":
            continue
        verdicts = result.get("verdicts")
        verdicts = verdicts if isinstance(verdicts, dict) else {}
        urlscan = verdicts.get("urlscan")
        urlscan = urlscan if isinstance(urlscan, dict) else {}
        community = verdicts.get("community")
        community = community if isinstance(community, dict) else {}
        categories = verdicts.get("categories") or urlscan.get("categories") or []
        if isinstance(categories, str):
            categories = [categories]
        if not isinstance(categories, list):
            categories = []
        feed_match = task.get("domain") == host and task.get("source") in ("openphish", "phishtank")
        if feed_match:
            categories = [*categories, f"Phishing feed: {task['source']}"]
        malicious = (
            urlscan.get("malicious") is True
            or community.get("malicious") is True
            or feed_match
            or "phishing" in {str(category).lower() for category in categories}
        )
        if not malicious:
            continue
        scan_id = result.get("_id") or task.get("uuid")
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
            "message": "A public scan of this hostname carries a malicious verdict or came from a phishing feed. Check the scan date and the affected page before acting.",
            "matches": matches,
        }
    if results:
        message = "The available public scan records did not supply a matching threat signal. The link's reputation is unknown."
    else:
        message = "No recent urlscan.io scan history was found for this hostname. This does not prove the link is safe."
    return {"status": "unknown", "host": host, "message": message, "matches": []}
