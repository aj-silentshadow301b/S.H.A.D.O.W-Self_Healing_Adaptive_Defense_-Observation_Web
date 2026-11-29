import { useState } from "react";
import {
  AlertTriangle,
  CheckCheck,
  ChevronDown,
  CircleCheck,
  CircleHelp,
  CircleX,
  Fingerprint,
  ListFilter,
  ListTree,
  ScanLine,
} from "lucide-react";
import { Analysis, Finding, Status, counts, labels } from "../api";

const icons = {
  pass: CircleCheck,
  warning: AlertTriangle,
  unknown: CircleHelp,
  error: CircleX,
};

export function FindingRow({ finding }: { finding: Finding }) {
  const Icon = icons[finding.status];
  return (
    <details className="finding-row">
      <summary>
        <span className={"rule-icon " + finding.status}>
          <Icon size={17} />
        </span>
        <span className="rule-name">
          <strong>{finding.title}</strong>
          <code>{finding.check_id}</code>
        </span>
        <span className={"status " + finding.status}>
          {labels[finding.status]}
        </span>
        <ChevronDown className="chevron" size={16} />
      </summary>
      <dl className="facts">
        <dt>Observed</dt>
        <dd>{finding.evidence}</dd>
        <dt>Why it matters</dt>
        <dd>{finding.explanation}</dd>
        <dt>Limitation</dt>
        <dd>{finding.limitations}</dd>
        <dt>Metadata</dt>
        <dd>
          {finding.severity} severity · v{finding.module_version} ·{" "}
          {new Date(finding.timestamp).toLocaleString()}
        </dd>
      </dl>
    </details>
  );
}

export function Evidence({
  analysis,
  openReport,
}: {
  analysis: Analysis | null;
  openReport: () => void;
}) {
  const [filter, setFilter] = useState<"all" | Status>("all");
  const tally = analysis && counts(analysis.findings);
  return (
    <section className="card evidence" aria-label="Analysis findings">
      <div className="card-heading">
        <div className="heading-icon">
          <ListTree />
        </div>
        <div>
          <h2>Analysis findings</h2>
          <p>Evidence from the current inspection.</p>
        </div>
        <span className="counter">
          {analysis?.findings.length ?? 0} findings
        </span>
      </div>
      {!analysis ? (
        <div className="waiting">
          <div className="waiting-icon">
            <ScanLine />
          </div>
          <div>
            <strong>Awaiting analysis</strong>
            <p>
              Run a link check to see its indicators, evidence, and limitations.
            </p>
          </div>
        </div>
      ) : (
        <>
          <div className="result-meta">
            <Fingerprint size={16} />
            <code>{analysis.artifact}</code>
          </div>
          <p className="summary-text">{analysis.summary}</p>
          <div className="filter-row" aria-label="Filter findings">
            <ListFilter size={17} />
            {(["all", "warning", "unknown", "error", "pass"] as const).map(
              (s) => (
                <button
                  type="button"
                  key={s}
                  aria-pressed={s === filter}
                  onClick={() => setFilter(s)}
                >
                  {s === "all" ? "All" : labels[s]}{" "}
                  <b>{s === "all" ? analysis.findings.length : tally![s]}</b>
                </button>
              ),
            )}
          </div>
          {analysis.findings
            .filter((f) => filter === "all" || f.status === filter)
            .map((f) => (
              <FindingRow key={f.check_id} finding={f} />
            ))}
          {filter !== "all" && !tally![filter] && (
            <p className="muted no-matches">No findings with this status.</p>
          )}
          <div className="row-actions">
            <button className="secondary" onClick={openReport}>
              <CheckCheck size={16} /> Preview report
            </button>
          </div>
        </>
      )}
    </section>
  );
}
