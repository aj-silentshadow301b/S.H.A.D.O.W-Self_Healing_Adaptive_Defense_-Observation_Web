import { useState } from "react";
import {
  Check,
  Code2,
  Download,
  FileText,
  LoaderCircle,
  ScanLine,
} from "lucide-react";
import { Analysis, Playbook, request } from "../api";
import { FindingRow } from "./Evidence";

type Props = {
  analysis: Analysis | null;
  book: Playbook | null;
  bookError: string;
  checked: string[];
  inspect: () => void;
  recover: () => void;
  retry: () => void;
};
export function Report({
  analysis,
  book,
  bookError,
  checked,
  inspect,
  recover,
  retry,
}: Props) {
  const [format, setFormat] = useState("");
  const [error, setError] = useState("");
  if (!analysis)
    return (
      <div className="card empty-page">
        <div className="tile">
          <FileText />
        </div>
        <h2>Your report starts with a link check</h2>
        <p>
          After an inspection, you can review the evidence and download a JSON
          or PDF copy here.
        </p>
        <button className="primary" onClick={inspect}>
          <ScanLine size={17} /> Open link analyzer
        </button>
      </div>
    );
  const result = analysis;
  async function download(type: "pdf" | "json") {
    setError("");
    setFormat(type);
    try {
      const response = await request("report", {
        analysis: result,
        confirmed_steps: checked,
        format: type,
      });
      const href = URL.createObjectURL(await response.blob());
      const link = document.createElement("a");
      link.href = href;
      link.download = "shadow-" + result.report_id + "." + type;
      document.body.appendChild(link);
      link.click();
      link.remove();
      window.setTimeout(() => URL.revokeObjectURL(href), 30000);
    } catch (e) {
      setError((e as Error).message);
    } finally {
      setFormat("");
    }
  }
  return (
    <section className="card report">
      <div className="card-heading">
        <div className="heading-icon">
          <FileText />
        </div>
        <div>
          <h2>Evidence report</h2>
          <p>SHERINGEN EYE · v{result.findings[0].module_version}</p>
        </div>
      </div>
      <div className="report-intro">
        <code>{result.report_id}</code>
        <p>{new Date(result.generated_at).toLocaleString()}</p>
        <h3>Submitted host</h3>
        <code>{result.artifact}</code>
        <p>Credentials, paths, query strings and fragments are omitted.</p>
        <h3>Template explanation</h3>
        <p>{result.summary}</p>
        <p className="notice">{result.limitations}</p>
        <h3>Checks performed</h3>
      </div>
      {result.findings.map((f) => (
        <FindingRow key={f.check_id} finding={f} />
      ))}
      <div className="report-intro">
        <h3>Recovery checklist</h3>
        {book ? (
          <>
            <p>
              {book.title} · v{book.version} · {book.review_status}
            </p>
            <ul className="report-steps">
              {book.steps.map((s) => (
                <li key={s.id}>
                  <span className={checked.includes(s.id) ? "confirmed" : ""}>
                    {checked.includes(s.id) ? <Check size={14} /> : null}
                    {checked.includes(s.id) ? "Confirmed" : "Unconfirmed"}
                  </span>
                  <div>
                    <strong>{s.title}</strong>
                    <p>{s.text}</p>
                  </div>
                </li>
              ))}
            </ul>
            <p>{book.escalate}</p>
          </>
        ) : (
          <p>
            {bookError || "Loading recovery steps…"}{" "}
            {bookError && (
              <button className="link-button" onClick={retry}>
                Retry
              </button>
            )}
          </p>
        )}
        <button className="secondary" onClick={recover}>
          Review checklist
        </button>
      </div>
      <div className="row-actions">
        <button
          className="primary"
          disabled={!!format || !book}
          onClick={() => download("pdf")}
        >
          {format === "pdf" ? <LoaderCircle className="spin" /> : <Download />}{" "}
          Download PDF
        </button>
        <button
          className="secondary"
          disabled={!!format || !book}
          onClick={() => download("json")}
        >
          <Code2 /> Download JSON
        </button>
      </div>
      {error && (
        <p className="form-error" role="alert">
          {error}
        </p>
      )}
    </section>
  );
}
