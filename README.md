# S.H.A.D.O.W.

**Self-Healing Adaptive Defense & Observation Web** is a personal cybersecurity assistant. Paste a suspicious link as text and **SHERINGEN EYE** inspects its structure without fetching the destination, resolving DNS, or following redirects. Every finding includes the observation, an explanation, and a limitation.

## Run the app

From the repository root, with Docker Desktop or Docker Engine and the Compose plugin running:

```sh
docker compose up --build
```

Open **http://localhost:5173**. Select **IP address**, choose **Analyze link**, and expand **IP address host** to see why the sample raised a warning. Open **Guided recovery** to confirm individual steps. **Evidence report** previews the same inspection and downloads it as JSON or PDF. To stop the app, run `docker compose down`.

## Engine 2.0.0

| Feature | Behavior |
| --- | --- |
| Link analyzer | Ten local checks cover IP hosts, internationalized domains, embedded credentials, subdomain depth, shorteners, ports, percent encoding, misleading domain labels, HTTP sign-in paths, and explicit redirect targets. An optional lookup searches public urlscan.io records for the exact hostname. |
| Evidence console | Displays pass, warning, unknown, and error states separately. Expand a finding to see the rule ID, severity, timestamp, and limitations. |
| Explanation | A template summarizes actual findings. The app needs no AI provider; the optional urlscan.io lookup works without a key, subject to its unauthenticated quota. |
| Guided recovery | Six user-confirmed steps, based on FTC guidance. The versioned playbook records its sources. Formal team review is pending. |
| Report preview and export | JSON and PDF include the local findings, engine version, summary, and selected recovery steps. The API also accepts complete reports from engine 0.1.0. |

The repository includes synthetic URL cases with expected structural findings or validation errors, API and component tests, and a desktop/mobile browser flow. These fixtures measure rule behavior. Real-world detection accuracy, user comprehension, and performance on the demo laptop remain unevaluated. Android support and AI explanations are outside this release.

## Deploy to Cloudflare Pages

Import this repository as a Render Blueprint using `render.yaml` to create the free Docker API service. Verify `/api/v1/health` on its HTTPS address before deploying the frontend. The service may sleep between requests on Render's free plan.

Connect the same repository to Cloudflare Pages. Use `main` as the production branch, `frontend` as the root directory, `npm run build` as the build command, and `dist` as the output directory. Set `SHADOW_API_ORIGIN` in the Pages production environment to the backend's HTTPS origin, such as `https://example.onrender.com`. The Pages Function forwards the five application routes to that origin. A public deployment can share the API's request budget across visitors behind the same proxy.

Before sharing the Pages URL, verify `/api/v1/health` on it, analyze a sample, and download both report formats.

## Privacy and limits

The browser sends the URL text to the app's API. The local analyzer works in memory. If the optional reputation checkbox is selected, the API sends only the normalized hostname to urlscan.io's historical Search API; it does not submit or open the entered URL. urlscan history can be rate-limited, incomplete, stale, or wrong. A missing match is reported as unknown, never safe. Set `URLSCAN_API_KEY` on the backend for authenticated search quotas; without it, urlscan's unauthenticated quota applies. Reports keep the scheme, hostname, and valid port and omit user information, paths, query strings, and fragments. The browser clears the inspection and checklist on refresh. Starting another successful inspection resets the checklist for that result. Reports persist only when downloaded. Fonts and assets ship with the application.

The analyzer accepts HTTP(S) strings up to 2,048 characters. It rejects ambiguous host formats and control characters. The API caps POST bodies at 32 KiB and shares a rolling limit of 30 POST requests per client per minute across analysis and report export. The local Compose stack uses one API process behind Nginx, exposes the web port only on loopback, replaces forwarded client headers at the proxy, and disables access logs. Keep the API behind that proxy. A multi-process deployment needs a shared limiter. Reports reproduce a client-supplied snapshot and carry no digital signature.

S.H.A.D.O.W. analyses URL text using a small set of local rules. It cannot guarantee detection of every malicious link, does not replace antivirus software or professional incident response, and a result with no warnings does not prove that a link is safe.

## Development

Use Python 3.11+ and Node.js 22 LTS. In the first terminal, from the repository root:

```sh
cd backend
python -m venv .venv
source .venv/bin/activate
python -m pip install -r requirements-dev.txt
python -m uvicorn app.main:app --reload --no-access-log
```

On Windows PowerShell, activate the environment with `.\.venv\Scripts\Activate.ps1`. In a second terminal:

```sh
cd frontend
npm ci
npm run dev
```

Vite forwards local `/api` requests to port 8000. Visit http://localhost:5173 for the console or http://127.0.0.1:8000/docs for the API contract. The catalog, analyzer, and reports use the same stable rule IDs.

| Route | Purpose |
| --- | --- |
| `GET /api/v1/health` | Engine availability and version |
| `GET /api/v1/rules` | Rule catalog |
| `POST /api/v1/analyze` | Accepts `{"url":"http://192.0.2.10/login"}` and returns the minimized artifact and evidence |
| `POST /api/v1/reputation` | Accepts a URL, extracts only the hostname, and queries recent urlscan.io scan history |
| `GET /api/v1/playbooks/clicked-suspicious-link` | Versioned recovery steps, sources, and review status |
| `POST /api/v1/report` | Accepts `analysis`, `confirmed_steps`, and `format` (`json` or `pdf`) |

## Verification

With the backend environment active, run `python -m pytest -q` inside `backend`. From `frontend`, run the following. The end-to-end suite starts both servers automatically and needs Python with the backend dependencies on PATH, plus Poppler's `pdftotext` to compare the PDF against the original findings.

```sh
npm ci
npm test
npm run build
npx playwright install chromium
npm run test:e2e
```

GitHub Actions runs the tests, checks the production frontend build, smoke-tests the Compose stack, and scans Git history for secrets.

## Project team

Offenso Hackers Academy · Batch ADIS
Team lead Alwinjo · Co-lead Adhrash · Support Niranjan and Godson · Trainer Sooraj K.
