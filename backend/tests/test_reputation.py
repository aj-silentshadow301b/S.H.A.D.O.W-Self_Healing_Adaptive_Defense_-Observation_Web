from io import BytesIO
from json import dumps
from urllib.parse import parse_qs, urlsplit

from app.reputation import lookup_reputation


def test_public_history_requires_exact_host_and_omits_private_url_parts(monkeypatch):
    def record(host, visibility):
        return {
            "page": {"domain": host},
            "task": {"visibility": visibility, "domain": host, "source": "openphish", "uuid": "public-id"},
        }

    records = [record("other.example.org", "public"), record("example.org", "private")]

    def search(request, timeout):
        query = parse_qs(urlsplit(request.full_url).query)["q"]
        assert query == ['page.domain.keyword:"example.org" AND task.visibility:public']
        return BytesIO(dumps({"results": records}).encode())

    monkeypatch.setattr("app.reputation.urlopen", search)
    url = "https://example.org/private?token=secret"
    assert lookup_reputation(url)["status"] == "unknown"
    records.append(record("example.org", "public"))
    result = lookup_reputation(url)
    assert result["status"] == "warning" and len(result["matches"]) == 1
