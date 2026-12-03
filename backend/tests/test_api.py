import pytest
from app.limits import RequestLimits
from app.main import app
from fastapi.testclient import TestClient

client = TestClient(app)
BASE = "/api/v1"


def test_health_rules_and_playbook():
    assert client.get(BASE + "/health").json()["status"] == "ok"
    assert client.get(BASE + "/health").json()["version"] == "2.0.0"
    assert len(client.get(BASE + "/rules").json()) == 10
    book = client.get(BASE + "/playbooks/clicked-suspicious-link").json()
    assert len(book["steps"]) == 6 and all(s["confirm"] for s in book["steps"])
    assert client.get(BASE + "/playbooks/another").status_code == 404


def test_reports_match_results_and_hide_url_secrets():
    response = client.post(
        BASE + "/analyze",
        json={
            "url": "https://private-user:private-pass@sample.example/private-path?token=private-query#private-hash"
        },
    )
    assert response.status_code == 200
    result = response.json()
    assert "private-" not in response.text
    assert result["artifact"] == "https://sample.example"
    assert response.headers["cache-control"] == "no-store"
    payload = {"analysis": result, "confirmed_steps": ["close"], "format": "json"}
    report = client.post(BASE + "/report", json=payload)
    assert report.status_code == 200
    assert all(report.json()[key] == value for key, value in result.items())
    assert [s["id"] for s in report.json()["recovery"]["steps"] if s["confirmed"]] == [
        "close"
    ]
    pdf = client.post(BASE + "/report", json={**payload, "format": "pdf"})
    assert (
        pdf.content.startswith(b"%PDF")
        and pdf.headers["content-type"] == "application/pdf"
    )
    assert str(result["report_id"]) in pdf.headers["content-disposition"]
    assert (
        client.post(
            BASE + "/report", json={**payload, "confirmed_steps": ["made-up"]}
        ).status_code
        == 422
    )
    result["findings"].reverse()
    assert client.post(BASE + "/report", json=payload).status_code == 422


@pytest.mark.parametrize(
    "body",
    [
        {},
        {"url": "x" * 2049},
        {"url": 123},
        {"url": "ftp://sample.example"},
        {"url": [], "extra": "sensitive-marker"},
    ],
)
def test_malformed_requests(body):
    response = client.post(BASE + "/analyze", json=body)
    assert response.status_code == 422 and "sensitive-marker" not in response.text


def test_body_limit():
    assert client.post(BASE + "/analyze", content=b"x" * 33000).status_code == 413


def test_legacy_report_still_exports():
    snapshot = client.post(BASE + "/analyze", json={"url": "https://example.org"}).json()
    snapshot["findings"] = snapshot["findings"][:7]
    for finding in snapshot["findings"]:
        finding["module_version"] = "0.1.0"
    payload = {"analysis": snapshot, "format": "json"}
    response = client.post(BASE + "/report", json=payload)
    assert response.status_code == 200 and response.json()["module_version"] == "0.1.0"
    snapshot["findings"][0]["module_version"] = "2.0.0"
    assert client.post(BASE + "/report", json=payload).status_code == 422


def test_rate_budget_and_expiry(monkeypatch):
    clock = [0.0]
    monkeypatch.setattr("app.limits.monotonic", lambda: clock[0])
    limiter = RequestLimits(app, limit=1, window=60, max_clients=2)
    assert limiter.allow("a") and limiter.allow("b")
    assert not limiter.allow("a") and not limiter.allow("c")
    clock[0] = 61
    assert limiter.allow("c") and limiter.allow("a")


def test_rate_limit_http_status():
    limited = TestClient(RequestLimits(app, limit=2))
    for _ in range(2):
        assert (
            limited.post(
                BASE + "/analyze", json={"url": "https://example.org"}
            ).status_code
            == 200
        )
    blocked = limited.post(BASE + "/analyze", json={"url": "https://example.org"})
    assert blocked.status_code == 429 and blocked.headers["Retry-After"] == "60"
