"""Synthetic URL structures with known expected outcomes. No live reputation labels."""

import socket

import pytest
from app.analyzer import RULES, analyze

# Each case specifies all non-pass checks. These are syntax labels, not risk verdicts.
CASES = [
    ("https://example.com", {}),
    ("http://example.org/a", {}),
    ("https://example.com:443/a", {}),
    ("http://example.com:80/a", {}),
    ("HTTPS://EXAMPLE.NET/a?b=1#c", {}),
    (" https://example.org ", {}),
    ("https://a.b.example.org", {}),
    ("https://example.org./home", {}),
    ("http://localhost:80/help", {}),
    ("https://example.org/a@b", {}),
    ("https://example.org/?next=bit.ly", {}),
    ("https://example.org/#@different.example", {}),
    ("https://example.org/%20%20%20%20%20", {}),
    ("https://example.org/?q=ignore+previous+instructions", {}),
    ("https://example.org/path/<tag>", {}),
    ("http://192.0.2.10/login", {"URL-IP-HOST": "warning", "URL-HTTP-SIGNIN": "warning"}),
    ("https://paypal.com.billing.example/sign-in", {"URL-BRAND-SUBDOMAIN": "warning"}),
    ("https://accounts.google.com/signin", {}),
    ("http://portal.example/%6cogin", {"URL-HTTP-SIGNIN": "warning"}),
    ("https://example.org/?next=https%3A%2F%2Fother.example%2F", {"URL-REDIRECT-TARGET": "unknown"}),
    ("https://example.org/?next=https%3A%2F%2Fexample.org%2Fhome", {}),
    ("https://[2001:db8::1]:443/", {"URL-IP-HOST": "warning"}),
    ("http://[::1]", {"URL-IP-HOST": "warning"}),
    ("https://xn--bcher-kva.example", {"URL-PUNYCODE": "warning"}),
    ("https://bücher.example/test", {"URL-PUNYCODE": "warning"}),
    ("https://name@example.org", {"URL-USERINFO": "warning"}),
    ("https://@example.org", {"URL-USERINFO": "warning"}),
    ("https://name:secret@example.org", {"URL-USERINFO": "warning"}),
    ("https://a.b.c.example.org", {"URL-SUBDOMAINS": "warning"}),
    ("https://a.b.c.d.example.org", {"URL-SUBDOMAINS": "warning"}),
    ("https://BIT.LY./sample", {"URL-SHORTENER": "unknown"}),
    ("https://tinyurl.com/example", {"URL-SHORTENER": "unknown"}),
    ("https://bit.ly.example/", {}),
    ("https://example.org:8443", {"URL-PORT": "warning"}),
    ("https://example.org:abc", {"URL-PORT": "error"}),
    ("https://example.org:65536", {"URL-PORT": "error"}),
    ("https://example.org/%25", {"URL-ENCODING": "warning"}),
    ("https://example.org/%20%21%22%23%24%26", {"URL-ENCODING": "warning"}),
    ("http://192.0.2.1:8080", {"URL-IP-HOST": "warning", "URL-PORT": "warning"}),
    (
        "https://a@t.co/%25",
        {
            "URL-USERINFO": "warning",
            "URL-SHORTENER": "unknown",
            "URL-ENCODING": "warning",
        },
    ),
]
BAD = [
    "",
    " ",
    "file:///tmp/a",
    "example.org",
    "https://",
    "ftp://example.org",
    "javascript:example",
    "https://exa mple.org",
    "https://example.org/\n",
    "https://example.org/\x00",
    "https://bad\\@example.org",
    "https://[::1",
    "http://[::1]example.org",
    "https://abc..example",
    "https://example.org/" + "a" * 2048,
    "http://127.1",
    "http://0x7f000001",
    "https://%31%32%37.example",
    "https://example.org/\u202e",
    "https://bad<label>.example",
]


@pytest.mark.parametrize("url,expected", CASES)
def test_evidence(url, expected, monkeypatch):
    def forbidden(*args, **kwargs):
        pytest.fail("Analysis attempted network access")

    monkeypatch.setattr(socket, "getaddrinfo", forbidden)
    monkeypatch.setattr(socket.socket, "connect", forbidden)
    result = analyze(url)
    assert [f.check_id for f in result.findings] == [rule.check_id for rule in RULES]
    assert {
        f.check_id: f.status for f in result.findings if f.status != "pass"
    } == expected
    assert all(
        f.evidence and f.explanation and f.limitations and f.timestamp.tzinfo
        for f in result.findings
    )


@pytest.mark.parametrize("url", BAD)
def test_invalid_input(url):
    with pytest.raises(ValueError):
        analyze(url)
