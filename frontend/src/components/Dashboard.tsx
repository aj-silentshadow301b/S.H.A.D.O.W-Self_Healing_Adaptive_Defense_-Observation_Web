import {
  AlertTriangle,
  CircleCheck,
  CircleHelp,
  FileText,
  LifeBuoy,
  ScanLine,
} from "lucide-react";
import { type Analysis, counts } from "../api";
import { Eye } from "./Eye";

type DashboardProps = {
  analysis: Analysis | null;
  recoveryCompleted: number;
  recoveryTotal: number;
  openAnalyzer: () => void;
  openReport: () => void;
  openRecovery: () => void;
};

export function Dashboard({
  analysis,
  recoveryCompleted,
  recoveryTotal,
  openAnalyzer,
  openReport,
  openRecovery,
}: DashboardProps) {
  const findings = analysis?.findings ?? [];
  const tally = counts(findings);
  const metrics = [
    {
      label: "Checks run",
      value: findings.length,
      icon: ScanLine,
      tone: "checks",
    },
    {
      label: "Warnings",
      value: tally.warning,
      icon: AlertTriangle,
      tone: "warning",
    },
    { label: "Passed", value: tally.pass, icon: CircleCheck, tone: "pass" },
    {
      label: "Inconclusive",
      value: tally.unknown + tally.error,
      icon: CircleHelp,
      tone: "unknown",
    },
  ];

  return (
    <>
      <section className="hero dashboard-hero">
        <div className="hero-grid" />
        <Eye />
        <div className="hero-copy">
          <h1>Dashboard</h1>
          <p>
            Inspect links, review findings, and track recovery in this session.
          </p>
          <button type="button" className="primary" onClick={openAnalyzer}>
            <ScanLine size={16} /> Open link analyzer
          </button>
        </div>
      </section>

      <section className="dashboard-section" aria-labelledby="session-overview">
        <div className="dashboard-section-heading">
          <h2 id="session-overview">Session overview</h2>
          <span>Latest inspection</span>
        </div>
        <dl className="dashboard-metrics">
          {metrics.map(({ label, value, icon: Icon, tone }) => (
            <div key={label} className="card dashboard-metric">
              <dt>
                <span className={`dashboard-metric-icon ${tone}`}>
                  <Icon size={17} />
                </span>
                {label}
              </dt>
              <dd>{value}</dd>
            </div>
          ))}
        </dl>
        {analysis && findings.length > 0 && (
          <div className="dashboard-outcomes" aria-hidden="true">
            {metrics
              .slice(1)
              .map(({ label, value, tone }) =>
                value > 0 ? (
                  <span
                    key={label}
                    className={tone}
                    style={{ flexGrow: value }}
                  />
                ) : null,
              )}
          </div>
        )}
      </section>

      <div className="work-grid">
        <section
          className="card dashboard-panel"
          aria-labelledby="latest-inspection"
        >
          <div className="card-heading">
            <div className="heading-icon">
              <FileText />
            </div>
            <div>
              <h2 id="latest-inspection">Latest inspection</h2>
              {analysis && (
                <p>{new Date(analysis.generated_at).toLocaleString()}</p>
              )}
            </div>
          </div>
          <div className="dashboard-panel-body">
            {analysis ? (
              <>
                <strong className="dashboard-artifact">
                  {analysis.artifact}
                </strong>
                <p>{analysis.summary}</p>
                <button
                  type="button"
                  className="secondary"
                  onClick={openReport}
                >
                  <FileText size={16} /> View evidence report
                </button>
              </>
            ) : (
              <div className="dashboard-empty">
                <strong>No inspection yet</strong>
                <p>
                  Your latest result and its evidence report will appear here.
                </p>
              </div>
            )}
          </div>
        </section>

        <section
          className="card dashboard-panel dashboard-recovery"
          aria-labelledby="dashboard-recovery"
        >
          <div className="card-heading">
            <div className="heading-icon">
              <LifeBuoy />
            </div>
            <div>
              <h2 id="dashboard-recovery">Recovery progress</h2>
            </div>
          </div>
          <div className="dashboard-panel-body">
            {recoveryTotal > 0 && (
              <>
                <p>
                  {recoveryCompleted} of {recoveryTotal} steps confirmed
                </p>
                <progress
                  aria-label="Recovery progress"
                  value={recoveryCompleted}
                  max={recoveryTotal}
                />
              </>
            )}
            <p>
              Already clicked a suspicious link? Work through the recovery
              checklist.
            </p>
            <button type="button" className="secondary" onClick={openRecovery}>
              <LifeBuoy size={16} /> Open recovery guide
            </button>
          </div>
        </section>
      </div>
    </>
  );
}
