import { renderToStaticMarkup } from "react-dom/server";
import { expect, it } from "vitest";
import { Evidence, FindingRow } from "../src/components/Evidence";
import { Finding, counts } from "../src/api";

const f: Finding = {
  check_id: "URL-SHORTENER",
  title: "Link shortener",
  description: "",
  status: "unknown",
  severity: "low",
  evidence: "<untrusted sample>",
  explanation: "Destination hidden.",
  limitations: "No redirects followed.",
  module_version: "0.1.0",
  timestamp: "2026-01-01T12:00:00Z",
};
it("renders an honest empty state", () => {
  expect(
    renderToStaticMarkup(<Evidence analysis={null} openReport={() => {}} />),
  ).toContain("Awaiting analysis");
});
it("escapes evidence and presents limitations and uncertain status", () => {
  const html = renderToStaticMarkup(<FindingRow finding={f} />);
  expect(html).toContain("&lt;untrusted sample&gt;");
  expect(html).toContain("No redirects followed.");
  expect(html).toContain("Unknown");
});
it("counts unknowns and errors independently of warnings", () => {
  expect(
    counts([f, { ...f, status: "error" }, { ...f, status: "warning" }]),
  ).toEqual({ pass: 0, warning: 1, error: 1, unknown: 1 });
});
