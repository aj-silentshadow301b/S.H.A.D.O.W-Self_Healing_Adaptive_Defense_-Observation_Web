from fastapi import FastAPI, HTTPException, Request
from fastapi.exceptions import RequestValidationError
from fastapi.responses import JSONResponse, Response

from .analyzer import RULES, analyze
from .limits import RequestLimits
from .report import PLAYBOOK, build_report, render_pdf
from .reputation import lookup_reputation
from .schemas import VERSION, Analysis, AnalyzeRequest, ReputationRequest, ReportRequest

app = FastAPI(title="S.H.A.D.O.W. API", version=VERSION)
app.add_middleware(RequestLimits)


@app.middleware("http")
async def privacy_headers(request, call_next):
    response = await call_next(request)
    response.headers["Cache-Control"] = "no-store"
    response.headers["Referrer-Policy"] = "no-referrer"
    response.headers["X-Content-Type-Options"] = "nosniff"
    return response


@app.exception_handler(RequestValidationError)
async def invalid_input(request: Request, exc: RequestValidationError):
    return JSONResponse(
        {"detail": "Invalid input. Check the request format and length."}, 422
    )


@app.get("/api/v1/health")
def health():
    return {"status": "ok", "version": VERSION}


@app.get("/api/v1/rules")
def rules():
    return RULES


@app.post("/api/v1/analyze", response_model=Analysis)
def inspect_url(request: AnalyzeRequest):
    try:
        return analyze(request.url)
    except ValueError as exc:
        raise HTTPException(422, str(exc)) from None


@app.post("/api/v1/reputation")
def check_reputation(request: ReputationRequest):
    try:
        return lookup_reputation(request.url)
    except ValueError as exc:
        raise HTTPException(422, str(exc)) from None


@app.get("/api/v1/playbooks/{book_id}")
def playbook(book_id: str):
    if book_id != PLAYBOOK["id"]:
        raise HTTPException(404, "Playbook not found.")
    return PLAYBOOK


@app.post("/api/v1/report")
def export(request: ReportRequest):
    try:
        report = build_report(request)
    except ValueError as exc:
        raise HTTPException(422, str(exc)) from None
    headers = {
        "Content-Disposition": f'attachment; filename="shadow-{request.analysis.report_id}.{request.format}"'
    }
    if request.format == "pdf":
        return Response(
            render_pdf(report), media_type="application/pdf", headers=headers
        )
    return JSONResponse(report, headers=headers)
