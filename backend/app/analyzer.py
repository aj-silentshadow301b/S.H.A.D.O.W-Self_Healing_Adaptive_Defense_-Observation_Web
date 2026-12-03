"""Local URL-text inspection. This module performs no I/O."""

import ipaddress
import re
import unicodedata
from urllib.parse import parse_qsl, unquote, urlsplit

from .schemas import Analysis, Finding, Rule

RULES = [
    Rule(
        check_id="URL-IP-HOST",
        title="IP address host",
        description="Checks whether the host is written as a raw IP address.",
    ),
    Rule(
        check_id="URL-PUNYCODE",
        title="Internationalized domain",
        description="Looks for Unicode or Punycode labels in the host.",
    ),
    Rule(
        check_id="URL-USERINFO",
        title="Embedded credentials",
        description="Looks for text placed before an @ sign in the authority.",
    ),
    Rule(
        check_id="URL-SUBDOMAINS",
        title="Subdomain depth",
        description="Counts labels that can make the destination harder to read.",
    ),
    Rule(
        check_id="URL-SHORTENER",
        title="Link shortener",
        description="Matches the host against a small list of URL shortening services.",
    ),
    Rule(
        check_id="URL-PORT",
        title="Unusual port",
        description="Checks the port written after the hostname.",
    ),
    Rule(
        check_id="URL-ENCODING",
        title="Percent encoding",
        description="Looks for dense encoding and encoded percent signs.",
    ),
    Rule(
        check_id="URL-BRAND-SUBDOMAIN",
        title="Familiar domain in a subdomain",
        description="Looks for a familiar domain name followed by extra hostname labels.",
    ),
    Rule(
        check_id="URL-HTTP-SIGNIN",
        title="Sign-in over HTTP",
        description="Checks for a sign-in or password path in an unencrypted link.",
    ),
    Rule(
        check_id="URL-REDIRECT-TARGET",
        title="Redirect to another host",
        description="Checks common redirect parameters for a different destination hostname.",
    ),
]
FAMILIAR_DOMAINS = ("apple.com", "google.com", "microsoft.com", "office.com", "paypal.com", "amazon.com", "github.com")
SIGNIN_SEGMENTS = {"login", "log-in", "signin", "sign-in", "password", "reset-password"}
REDIRECT_KEYS = {"redirect", "redirect_url", "redirect_uri", "return", "returnurl", "next", "continue", "url", "target"}
SHORTENERS = {"bit.ly", "tinyurl.com", "t.co", "goo.gl", "is.gd", "cutt.ly", "rb.gy"}
LABEL = re.compile(r"[a-z0-9](?:[a-z0-9-]{0,61}[a-z0-9])?")
NUMERIC_END = re.compile(r"(?:[0-9]+|0x[0-9a-f]*)", re.IGNORECASE)


def parse(raw):
    if len(raw) > 2048 or any(unicodedata.category(c) in {"Cc", "Cf"} for c in raw):
        raise ValueError("Use a URL under 2,049 characters without control characters.")
    raw = raw.strip(" ")
    if "\\" in raw or any(c.isspace() for c in raw):
        raise ValueError("Remove spaces or backslashes from the URL.")
    try:
        parts = urlsplit(raw)
        host = parts.hostname
    except ValueError:
        raise ValueError("The URL contains an invalid hostname.") from None
    if parts.scheme not in {"http", "https"} or not host:
        raise ValueError("Enter a complete http:// or https:// URL with a hostname.")
    host = host.removesuffix(".")
    if not host or "%" in host:
        raise ValueError("Enter a valid hostname or IP address.")
    authority = parts.netloc.rsplit("@", 1)[-1]
    if ("[" in authority or "]" in authority) and not re.fullmatch(
        r"\[[0-9a-fA-F:.]+\](?::[^:]*)?", authority
    ):
        raise ValueError("Invalid bracketed IP address.")
    try:
        ip = ipaddress.ip_address(host)
    except ValueError:
        ip = None
    if ip:
        return raw, parts, str(ip), ip
    try:
        host = host.encode("idna").decode("ascii").lower()
    except UnicodeError:
        raise ValueError("Enter a valid internationalized hostname.") from None
    labels = host.split(".")
    if len(host) > 253 or not all(LABEL.fullmatch(label) for label in labels):
        raise ValueError("Enter a valid domain name or IP address.")
    if NUMERIC_END.fullmatch(labels[-1]):
        raise ValueError("Write an IP address in standard dotted or IPv6 notation.")
    return raw, parts, host, None


def analyze(raw):
    raw, parts, host, ip = parse(raw)
    findings = []

    def add(rule, status, severity, evidence, why, limit):
        findings.append(
            Finding(
                **rule.model_dump(),
                status=status,
                severity=severity,
                evidence=evidence,
                explanation=why,
                limitations=limit,
            )
        )

    add(
        RULES[0],
        "warning" if ip else "pass",
        "medium" if ip else "informational",
        f"The host is the IP address {host}." if ip else "The host is a domain name.",
        "A raw IP gives you fewer clues about the organization behind an address.",
        "Internal devices often use IP addresses. A readable domain can also host harmful content.",
    )
    labels = host.split(".") if not ip else []
    encoded = (
        any(label.startswith("xn--") for label in labels)
        or not parts.hostname.isascii()
    )
    add(
        RULES[1],
        "warning" if encoded else "pass",
        "medium" if encoded else "informational",
        "The hostname contains an internationalized label."
        if encoded
        else "No internationalized hostname labels found.",
        "Characters from different writing systems can resemble familiar letters.",
        "Many genuine domains use internationalized names. Plain ASCII can also imitate a brand.",
    )
    userinfo = "@" in parts.netloc
    add(
        RULES[2],
        "warning" if userinfo else "pass",
        "high" if userinfo else "informational",
        f"An @ separates user information from the host {host[:96]}."
        if userinfo
        else "No user information appears in the authority.",
        "A familiar name before @ can distract from the actual destination.",
        "User information can have legitimate uses. Its value is omitted from the evidence.",
    )
    deep = len(labels) > 4
    add(
        RULES[3],
        "warning" if deep else "pass",
        "low" if deep else "informational",
        f"The hostname contains {len(labels)} domain labels."
        if labels
        else "An IP address has no subdomain labels.",
        "Long chains of labels can make the destination harder to identify.",
        "Deep subdomains also appear on legitimate platforms. Label count cannot establish ownership.",
    )
    short = host in SHORTENERS
    add(
        RULES[4],
        "unknown" if short else "pass",
        "low" if short else "informational",
        f"{host} is on the built-in shortener list."
        if short
        else "No match in the built-in shortener list.",
        "A shortened link conceals its final destination.",
        "Redirects are never followed. The list covers only a few known services.",
    )
    try:
        port = parts.port
    except ValueError:
        add(
            RULES[5],
            "error",
            "low",
            "The port is nonnumeric or outside the valid range.",
            "An invalid port prevents a reliable port check.",
            "A typing error could explain this finding.",
        )
    else:
        unusual = port not in {None, 80, 443}
        add(
            RULES[5],
            "warning" if unusual else "pass",
            "low" if unusual else "informational",
            f"The URL specifies port {port}."
            if port is not None
            else "The URL uses its default port.",
            "Consumer websites commonly use ports 80 and 443.",
            "Custom ports are common for development services. A standard port says nothing about safety.",
        )
    count = len(re.findall(r"%[0-9a-fA-F]{2}", raw))
    pct = "%25" in raw
    heavy = count >= 6 or pct
    add(
        RULES[6],
        "warning" if heavy else "pass",
        "low" if heavy else "informational",
        f"Found {count} percent-encoded sequences. "
        + (
            "An encoded percent sign is present."
            if pct
            else "No encoded percent sign found."
        ),
        "Heavy or layered encoding can make a link difficult to read.",
        "Legitimate links often use encoding. This rule does not inspect page content.",
    )

    embedded_domain = next(
        (domain for domain in FAMILIAR_DOMAINS
         if f".{domain}." in f".{host}." and not host.endswith("." + domain) and host != domain),
        None,
    )
    add(
        RULES[7], "warning" if embedded_domain else "pass", "high" if embedded_domain else "informational",
        f"{embedded_domain} appears before additional labels in the destination hostname."
        if embedded_domain else "No domain in the reference list appears in this position.",
        "A familiar domain inside a longer hostname can make a link look like an official site.",
        "This check covers a small list of domains. Domain ownership and intent remain unverified.",
    )
    path_segments = unquote(parts.path).lower().strip("/").split("/")
    http_signin = parts.scheme == "http" and any(segment.split(".")[0] in SIGNIN_SEGMENTS for segment in path_segments)
    add(
        RULES[8], "warning" if http_signin else "pass", "medium" if http_signin else "informational",
        "The link uses HTTP and has a sign-in or password path." if http_signin else "No HTTP sign-in path matched.",
        "An unencrypted connection can expose information entered on a sign-in page.",
        "The page may upgrade to HTTPS. The engine does not load it or inspect its forms.",
    )
    external_target = False
    for key, value in parse_qsl(parts.query):
        if key.lower() not in REDIRECT_KEYS:
            continue
        candidate = "https:" + value if value.startswith("//") else value
        try:
            _, _, target_host, _ = parse(candidate)
        except ValueError:
            continue
        if target_host != host:
            external_target = True
            break
    add(
        RULES[9], "unknown" if external_target else "pass", "low" if external_target else "informational",
        "A redirect parameter names a different hostname." if external_target else "No external redirect target matched.",
        "A link can lead to a different site after the first page loads.",
        "Sign-in services also use redirects. Only explicit targets in recognized parameters are checked.",
    )

    warnings = sum(f.status == "warning" for f in findings)
    unknown = sum(f.status == "unknown" for f in findings)
    errors = sum(f.status == "error" for f in findings)
    if warnings or unknown or errors:
        summary = (
            f"{len(findings)} checks: {warnings} warnings, {unknown} inconclusive, {errors} errors. "
        )
        primary = next((f for f in findings if f.status == "warning" and f.severity == "high"), None)
        summary += primary.evidence if primary else "Review the flagged findings before using this link."
    else:
        summary = f"All {len(findings)} URL checks passed. The destination and page content remain unverified."
    display_host = f"[{host}]" if ip and ip.version == 6 else host
    # Preserve the numeric port only. Discard all user info, paths, query strings and fragments.
    try:
        if parts.port is not None:
            display_host += f":{parts.port}"
    except ValueError:
        pass
    return Analysis(
        artifact=f"{parts.scheme}://{display_host}", findings=findings, summary=summary
    )
