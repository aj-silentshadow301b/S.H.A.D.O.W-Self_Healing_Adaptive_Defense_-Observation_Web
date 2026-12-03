export type Status = "pass" | "warning" | "unknown" | "error";
export type Rule = { check_id: string; title: string; description: string };
export type Finding = Rule & {
  status: Status;
  severity: string;
  evidence: string;
  explanation: string;
  limitations: string;
  module_version: string;
  timestamp: string;
};
export type Analysis = {
  report_id: string;
  generated_at: string;
  artifact: string;
  findings: Finding[];
  summary: string;
  limitations: string;
  explanation_source: "template";
};
export type ReputationResult = {
  status: "warning" | "unknown";
  host: string;
  message: string;
  matches: { scan_id: string; date: string; categories: string[] }[];
};
export type Step = {
  id: string;
  title: string;
  text: string;
  confirm: boolean;
};
export type Playbook = {
  title: string;
  version: string;
  review_status: string;
  steps: Step[];
  escalate: string;
  sources: { title: string; url: string }[];
};

export async function request(path: string, body?: unknown): Promise<Response> {
  let response: Response;
  try {
    response = await fetch("/api/v1/" + path, {
      method: body === undefined ? "GET" : "POST",
      headers:
        body === undefined ? undefined : { "Content-Type": "application/json" },
      body: body === undefined ? undefined : JSON.stringify(body),
      signal: AbortSignal.timeout(20000),
    });
  } catch {
    throw new Error(
      "The API could not be reached. Check the connection and try again.",
    );
  }
  if (!response.ok) {
    const data = await response.json().catch(() => ({}));
    throw new Error(
      typeof data.detail === "string"
        ? data.detail
        : "The request could not be completed. Please try again.",
    );
  }
  return response;
}

export async function getJson<T>(path: string): Promise<T> {
  return (await request(path)).json();
}

export const labels: Record<Status, string> = {
  pass: "Passed",
  warning: "Warning",
  unknown: "Unknown",
  error: "Error",
};

export function counts(findings: Finding[]) {
  const output = { pass: 0, warning: 0, unknown: 0, error: 0 };
  for (const finding of findings) output[finding.status]++;
  return output;
}
