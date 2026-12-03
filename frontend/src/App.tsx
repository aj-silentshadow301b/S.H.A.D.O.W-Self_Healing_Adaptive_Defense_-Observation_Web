import { FormEvent, useEffect, useRef, useState } from "react";
import {
  BookOpen,
  Boxes,
  ChevronRight,
  CircleHelp,
  Crosshair,
  ExternalLink,
  Eye as EyeIcon,
  FileText,
  Fingerprint,
  Globe2,
  Info,
  LayoutDashboard,
  Layers3,
  LifeBuoy,
  Link2,
  ListChecks,
  LoaderCircle,
  LockKeyhole,
  Menu,
  MousePointer2,
  Network,
  PanelLeft,
  ScanLine,
  ShieldHalf,
  SlidersHorizontal,
  Split,
  X,
} from "lucide-react";
import {
  Analysis,
  Playbook,
  ReputationResult,
  Rule,
  getJson,
  request,
} from "./api";
import { Eye } from "./components/Eye";
import { Dashboard } from "./components/Dashboard";
import { Evidence } from "./components/Evidence";
import { Recovery } from "./components/Recovery";
import { Report } from "./components/Report";
import "./style.css";

type View = "dashboard" | "analyzer" | "report" | "rules";
const headings: Record<View, string> = {
  dashboard: "Dashboard",
  analyzer: "Link analyzer",
  report: "Evidence report",
  rules: "Rule library",
};
const samples = [
  { label: "Misleading domain", value: "https://paypal.com.billing.example/sign-in" },
  { label: "IP address", value: "http://192.0.2.10/login" },
  {
    label: "Hidden host",
    value: "https://account.example@portal.example/sign-in",
  },
  { label: "Short link", value: "https://bit.ly/example" },
];
const symbols = [
  Globe2,
  Fingerprint,
  MousePointer2,
  Network,
  Split,
  SlidersHorizontal,
  Boxes,
];
function viewFromHash(): View {
  const view = window.location.hash.slice(1);
  return view === "analyzer" || view === "report" || view === "rules"
    ? view
    : "dashboard";
}

export default function App() {
  const [view, setView] = useState<View>(viewFromHash);
  const [menu, setMenu] = useState(false);
  const [recovery, setRecovery] = useState(false);
  const [url, setUrl] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [analysis, setAnalysis] = useState<Analysis | null>(null);
  const [checkReputation, setCheckReputation] = useState(false);
  const [reputation, setReputation] = useState<ReputationResult | null>(null);
  const [reputationBusy, setReputationBusy] = useState(false);
  const [checked, setChecked] = useState<string[]>([]);
  const [book, setBook] = useState<Playbook | null>(null);
  const [bookError, setBookError] = useState("");
  const [rules, setRules] = useState<Rule[]>([]);
  const [ruleError, setRuleError] = useState("");
  const [health, setHealth] = useState<"checking" | "online" | "offline">(
    "checking",
  );
  const [engineVersion, setEngineVersion] = useState("");
  const input = useRef<HTMLInputElement>(null);
  const workspace = useRef<HTMLDivElement>(null);
  const main = useRef<HTMLElement>(null);
  const menuTrigger = useRef<HTMLButtonElement>(null);
  const menuClose = useRef<HTMLButtonElement>(null);

  function loadBook() {
    setBookError("");
    getJson<Playbook>("playbooks/clicked-suspicious-link")
      .then(setBook)
      .catch((e) => setBookError(e.message));
  }
  function loadRules() {
    setRuleError("");
    getJson<Rule[]>("rules")
      .then(setRules)
      .catch((e) => setRuleError(e.message));
  }
  useEffect(() => {
    let active = true;
    function ping() {
      getJson<{ status: string; version: string }>("health")
        .then((data) => {
          if (active) {
            setHealth(data.status === "ok" ? "online" : "offline");
            setEngineVersion(data.version);
          }
        })
        .catch(() => {
          if (active) setHealth("offline");
        });
    }
    ping();
    loadBook();
    loadRules();
    const timer = window.setInterval(ping, 60000);
    const change = () => {
      setView(viewFromHash());
      setMenu(false);
    };
    window.addEventListener("hashchange", change);
    return () => {
      active = false;
      clearInterval(timer);
      window.removeEventListener("hashchange", change);
    };
  }, []);
  useEffect(() => {
    document.title = headings[view] + " · S.H.A.D.O.W.";
  }, [view]);

  useEffect(() => {
    if (!menu) return;
    const content = workspace.current;
    if (content) content.inert = true;
    menuClose.current?.focus();

    const desktop = window.matchMedia("(min-width: 701px)");
    const closeOnDesktop = () => {
      if (desktop.matches) setMenu(false);
    };
    desktop.addEventListener("change", closeOnDesktop);
    return () => {
      if (content) content.inert = false;
      desktop.removeEventListener("change", closeOnDesktop);
    };
  }, [menu]);

  function closeMenu() {
    setMenu(false);
    window.requestAnimationFrame(() => menuTrigger.current?.focus());
  }

  function navigate(next: View) {
    setView(next);
    window.location.hash = next;
    setMenu(false);
    window.scrollTo(0, 0);
    window.requestAnimationFrame(() =>
      main.current?.focus({ preventScroll: true }),
    );
  }
  function openRecovery() {
    setMenu(false);
    setRecovery(true);
  }
  async function submit(e: FormEvent) {
    e.preventDefault();
    if (busy) return;
    if (!url.trim()) {
      setError("Paste an http:// or https:// URL to begin.");
      input.current?.focus();
      return;
    }
    setError("");
    setBusy(true);
    try {
      const res = await request("analyze", { url });
      const data: Analysis = await res.json();
      setAnalysis(data);
      setEngineVersion(data.findings[0].module_version);
      setReputation(null);
      if (analysis) setChecked([]);
      setHealth("online");
      if (checkReputation) {
        setReputationBusy(true);
        try {
          const response = await request("reputation", { url: data.artifact });
          setReputation((await response.json()) as ReputationResult);
        } catch {
          setReputation({
            status: "unknown",
            host: "",
            message: "The urlscan.io lookup could not be completed. The local URL checks are still available.",
            matches: [],
          });
        } finally {
          setReputationBusy(false);
        }
      }
    } catch (e) {
      setError((e as Error).message);
    } finally {
      setBusy(false);
    }
  }
  function editUrl(value: string) {
    setUrl(value);
    setError("");
  }
  const navigation: { view: View; icon: typeof EyeIcon }[] = [
    { view: "dashboard", icon: LayoutDashboard },
    { view: "analyzer", icon: ScanLine },
    { view: "report", icon: FileText },
  ];
  return (
    <div className="shell">
      <a
        href="#main"
        className="skip"
        onClick={(event) => {
          event.preventDefault();
          main.current?.focus();
        }}
      >
        Skip to workspace
      </a>
      {menu && (
        <button
          aria-hidden="true"
          tabIndex={-1}
          className="scrim"
          onClick={closeMenu}
        />
      )}
      <aside
        id="workspace-navigation"
        className={"sidebar " + (menu ? "is-open" : "")}
        onKeyDown={(event) => {
          if (menu && event.key === "Escape") {
            event.preventDefault();
            closeMenu();
          }
        }}
      >
        <a
          className="brand"
          href="#dashboard"
          onClick={() => navigate("dashboard")}
        >
          <img src="/shadow.svg" width="42" height="42" alt="" />
          <span>
            <strong>S.H.A.D.O.W.</strong>
            <small>Defense console</small>
          </span>
        </a>
        <button
          className="mobile-close icon-button"
          ref={menuClose}
          aria-label="Close menu"
          onClick={closeMenu}
        >
          <X />
        </button>
        <nav aria-label="Workspace navigation">
          <div className="nav-label">Workspace</div>
          {navigation.map(({ view: next, icon: Icon }) => (
            <a
              key={next}
              href={"#" + next}
              aria-current={view === next ? "page" : undefined}
              onClick={() => navigate(next)}
            >
              <Icon size={18} />
              {headings[next]}
            </a>
          ))}
          <button onClick={openRecovery}>
            <LifeBuoy size={18} />
            Guided recovery
          </button>
          <div className="nav-label second">Reference</div>
          <a
            href="#rules"
            aria-current={view === "rules" ? "page" : undefined}
            onClick={() => navigate("rules")}
          >
            <BookOpen size={18} />
            Rule library
          </a>
        </nav>
        <div className="side-bottom">
          <span className="system-icon">
            <ShieldHalf size={20} />
          </span>
          <div>
            <strong>SHADOW Core</strong>
            <small>{engineVersion ? `Engine v${engineVersion}` : "Link analysis engine"}</small>
          </div>
        </div>
      </aside>
      <div className="workspace" ref={workspace}>
        <header className="topbar">
          <button
            className="mobile-menu icon-button"
            ref={menuTrigger}
            aria-label="Open navigation"
            aria-expanded={menu}
            aria-controls="workspace-navigation"
            onClick={() => setMenu(true)}
          >
            <Menu size={19} />
          </button>
          <div className="crumb">
            <PanelLeft size={16} />
            <span>Workspace</span>
            <ChevronRight size={13} />
            <strong>{headings[view]}</strong>
          </div>
          <span className={"health " + health} role="status">
            <i aria-hidden="true" />
            {health === "online"
              ? "Engine online"
              : health === "checking"
                ? "Connecting"
                : "Engine offline"}
          </span>
        </header>
        <main id="main" tabIndex={-1} ref={main}>
          {view === "dashboard" ? (
            <Dashboard
              analysis={analysis}
              recoveryCompleted={checked.length}
              recoveryTotal={book?.steps.length ?? 0}
              openAnalyzer={() => navigate("analyzer")}
              openReport={() => navigate("report")}
              openRecovery={openRecovery}
            />
          ) : view === "analyzer" ? (
            <>
              <section className="hero">
                <div className="hero-grid" />
                <Eye />
                <div className="hero-copy">
                  <span className="module-tag">
                    <Crosshair size={14} /> SHERINGEN EYE
                  </span>
                  <h1>Link analyzer</h1>
                  <p>
                    Check a link for misleading hostnames, sign-in risks, and hidden destinations.
                  </p>
                </div>
              </section>
              <div className="work-grid">
                <section className="card input-card">
                  <div className="card-heading">
                    <div className="heading-icon">
                      <Link2 />
                    </div>
                    <div>
                      <h2>Inspect a URL</h2>
                      <p>Paste a link to analyze its structure.</p>
                    </div>
                  </div>
                  <form onSubmit={submit} noValidate>
                    <label className="field-label" htmlFor="target">
                      Target URL
                    </label>
                    <div className="entry">
                      <div className="input-wrap">
                        <Globe2 size={17} />
                        <input
                          id="target"
                          ref={input}
                          type="text"
                          inputMode="url"
                          spellCheck={false}
                          autoComplete="off"
                          autoCapitalize="none"
                          value={url}
                          onChange={(e) => editUrl(e.target.value)}
                          disabled={busy}
                          maxLength={2048}
                          placeholder="https://example.com/suspicious-link"
                          aria-invalid={!!error}
                          aria-describedby={
                            "privacy" + (error ? " input-error" : "")
                          }
                        />
                      </div>
                      <button className="primary" disabled={busy}>
                        {busy ? (
                          <LoaderCircle className="spin" />
                        ) : (
                          <ScanLine />
                        )}
                        {busy ? "Analyzing…" : "Analyze link"}
                      </button>
                    </div>
                    {error && (
                      <p id="input-error" className="form-error" role="alert">
                        {error}
                      </p>
                    )}
                    <div className="samples">
                      <span>Try a sample</span>
                      {samples.map((s) => (
                        <button
                          key={s.label}
                          type="button"
                          disabled={busy}
                          onClick={() => {
                            editUrl(s.value);
                            input.current?.focus();
                          }}
                        >
                          {s.label}
                        </button>
                      ))}
                    </div>
                    <p id="privacy" className="privacy">
                      <LockKeyhole size={14} /> Leave out passwords, OTPs, and
                      recovery codes.
                    </p>
                    <label className="reputation-opt-in">
                      <input
                        type="checkbox"
                        checked={checkReputation}
                        onChange={(event) => setCheckReputation(event.target.checked)}
                        disabled={busy}
                        aria-describedby="urlscan-privacy"
                      />
                      <span>
                        Also check urlscan.io reputation history
                        <small id="urlscan-privacy">
                          Sends the hostname only to urlscan.io; it does not open or submit the URL.
                        </small>
                      </span>
                    </label>
                  </form>
                </section>
                <section className="card recovery-card">
                  <span className="tile green">
                    <LifeBuoy size={23} />
                  </span>
                  <h2>Already clicked?</h2>
                  <p>
                    Follow a guided recovery checklist to protect your accounts
                    and device.
                  </p>
                  <button className="recovery-action" onClick={openRecovery}>
                    Open recovery guide <BookOpen size={15} />
                  </button>
                </section>
              </div>
              <div aria-live="polite" className="sr-only">
                {analysis && "Inspection complete. " + analysis.summary}
              </div>
              <Evidence
                key={analysis?.report_id || "empty"}
                analysis={analysis}
                openReport={() => navigate("report")}
              />
              {analysis && (
                <section
                  className={"card reputation-result " + (reputation?.status || "unknown")}
                  aria-live="polite"
                  aria-busy={reputationBusy}
                >
                  <div className="reputation-result-heading">
                    <div>
                      <h2>urlscan.io reputation history</h2>
                      <p>Hostname-only lookup · recent historical scans</p>
                    </div>
                    <span className={"status " + (reputation?.status || "unknown")}>
                      {reputationBusy
                        ? "Checking"
                        : reputation?.status === "warning"
                          ? "Review matches"
                          : reputation
                            ? "Unknown"
                            : "Not checked"}
                    </span>
                  </div>
                  <p>
                    {reputationBusy
                      ? "Searching urlscan.io history for this hostname…"
                      : reputation?.message ||
                        "This inspection used local checks only. Select the history option and analyze again to include public scans."}
                  </p>
                  {!!reputation?.matches.length && (
                    <ul className="reputation-matches">
                      {reputation.matches.map((match) => (
                        <li key={match.scan_id || match.date}>
                          {match.scan_id ? (
                            <a
                              href={`https://urlscan.io/result/${encodeURIComponent(match.scan_id)}/`}
                              target="_blank"
                              rel="noopener noreferrer"
                            >
                              Review matching scan
                            </a>
                          ) : (
                            <span>Malicious hostname match</span>
                          )}
                          {match.date && <time>{new Date(match.date).toLocaleString()}</time>}
                          {match.categories.length > 0 && (
                            <span>{match.categories.join(", ")}</span>
                          )}
                        </li>
                      ))}
                    </ul>
                  )}
                  <p className="reputation-limit">
                    A historical match can be outdated or incorrect. No match means unknown, not safe.
                  </p>
                </section>
              )}
              <div className="bottom-note">
                <Info size={15} />
                <span>
                  This tool gives evidence, not a safety guarantee. Submitted
                  links are never opened.
                </span>
              </div>
            </>
          ) : view === "rules" ? (
            <>
              <div className="page-head">
                <span className="module-tag">
                  <Layers3 size={14} /> SHERINGEN EYE
                </span>
                <h1>Rule library</h1>
                <p>Explore the rules used in each URL inspection.</p>
              </div>
              <section className="card library">
                <div className="card-heading">
                  <div className="heading-icon">
                    <ListChecks />
                  </div>
                  <div>
                    <h2>Detection rules</h2>
                    <p>{rules.length ? `${rules.length} local checks` : "Local URL checks"}</p>
                  </div>
                </div>
                {ruleError ? (
                  <p role="alert" className="row-actions">
                    {ruleError}{" "}
                    <button className="link-button" onClick={loadRules}>
                      Retry
                    </button>
                  </p>
                ) : !rules.length ? (
                  <p className="row-actions">Loading rules…</p>
                ) : (
                  rules.map((rule, i) => {
                    const Icon = symbols[i] || CircleHelp;
                    return (
                      <div className="library-row" key={rule.check_id}>
                        <span className="rule-icon">
                          <Icon size={19} />
                        </span>
                        <div>
                          <h3>{rule.title}</h3>
                          <p>{rule.description}</p>
                        </div>
                        <code>{rule.check_id}</code>
                      </div>
                    );
                  })
                )}
              </section>
            </>
          ) : (
            <>
              <div className="page-head">
                <span className="module-tag">
                  <FileText size={14} /> EVIDENCE EXPORT
                </span>
                <h1>Report preview</h1>
                <p>Review and export the findings from your current session.</p>
              </div>
              <Report
                analysis={analysis}
                book={book}
                bookError={bookError}
                checked={checked}
                inspect={() => navigate("analyzer")}
                recover={openRecovery}
                retry={loadBook}
              />
            </>
          )}
          <footer className="creator-credit">
            <span>
              Created by <strong>ALWINJO (SILENT-SHADOW)</strong>
            </span>
            <a
              href="https://alwinjo-silentshadow-portfolio.pages.dev"
              target="_blank"
              rel="noopener noreferrer"
            >
              Portfolio <ExternalLink size={14} aria-hidden="true" />
            </a>
          </footer>
        </main>
      </div>
      {recovery && (
        <Recovery
          book={book}
          error={bookError}
          retry={loadBook}
          checked={checked}
          toggle={(id) =>
            setChecked((old) =>
              old.includes(id) ? old.filter((v) => v !== id) : [...old, id],
            )
          }
          close={() => setRecovery(false)}
        />
      )}
    </div>
  );
}
