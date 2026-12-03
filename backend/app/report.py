import json
from io import BytesIO
from pathlib import Path
from xml.sax.saxutils import escape

from reportlab.lib import colors
from reportlab.lib.pagesizes import A4
from reportlab.lib.styles import ParagraphStyle, getSampleStyleSheet
from reportlab.lib.units import mm
from reportlab.platypus import Paragraph, SimpleDocTemplate, Spacer

from .analyzer import RULES
from .schemas import ReportRequest

PLAYBOOK = json.loads(
    (Path(__file__).parent / "playbooks/clicked-suspicious-link.json").read_text()
)


def build_report(request: ReportRequest):
    analysis = request.analysis
    version = analysis.findings[0].module_version
    expected_rules = RULES[:7] if version == "0.1.0" else RULES
    if ([f.check_id for f in analysis.findings] != [r.check_id for r in expected_rules]
            or any(f.module_version != version for f in analysis.findings)):
        raise ValueError("Include the complete, ordered findings from one engine version.")
    confirmed = set(request.confirmed_steps)
    if confirmed - {s["id"] for s in PLAYBOOK["steps"]}:
        raise ValueError("Unrecognized recovery step.")
    return {
        **analysis.model_dump(mode="json"),
        "module_version": analysis.findings[0].module_version,
        "recovery": {
            **PLAYBOOK,
            "steps": [
                {**s, "confirmed": s["id"] in confirmed} for s in PLAYBOOK["steps"]
            ],
        },
    }


def render_pdf(report):
    output = BytesIO()
    pdf = SimpleDocTemplate(
        output,
        pagesize=A4,
        title="S.H.A.D.O.W. Evidence Report",
        author="S.H.A.D.O.W.",
        leftMargin=19 * mm,
        rightMargin=19 * mm,
        topMargin=17 * mm,
        bottomMargin=18 * mm,
    )
    styles = getSampleStyleSheet()
    styles.add(
        ParagraphStyle(
            "Meta",
            parent=styles["BodyText"],
            textColor=colors.HexColor("#51445f"),
            fontSize=9,
        )
    )
    flow = []

    def paragraph(value, style="BodyText"):
        flow.append(Paragraph(escape(str(value)), styles[style]))

    paragraph("S.H.A.D.O.W. / Evidence report", "Title")
    paragraph(
        f"Report {report['report_id']} | {report['generated_at']} | SHERINGEN EYE v{report['module_version']}",
        "Meta",
    )
    paragraph("Submitted host", "Heading2")
    paragraph(report["artifact"])
    paragraph("Credentials, paths, query strings and fragments are omitted.", "Meta")
    paragraph("Explanation / template", "Heading2")
    paragraph(report["summary"])
    paragraph(report["limitations"])
    paragraph("Evidence", "Heading2")
    for f in report["findings"]:
        paragraph(f"{f['title']} / {f['status'].upper()}", "Heading3")
        paragraph(
            f"{f['check_id']} | {f['severity']} | v{f['module_version']} | {f['timestamp']}",
            "Meta",
        )
        for label, key in [
            ("Observed", "evidence"),
            ("Why it matters", "explanation"),
            ("Limit", "limitations"),
        ]:
            paragraph(f"{label}: {f[key]}")
    book = report["recovery"]
    paragraph("Guided recovery", "Heading2")
    paragraph(f"{book['title']} | v{book['version']} | {book['review_status']}", "Meta")
    for step in book["steps"]:
        state = "Confirmed" if step["confirmed"] else "Unconfirmed"
        paragraph(f"{state} / {step['title']}", "Heading3")
        paragraph(step["text"])
    flow.append(Spacer(1, 8))
    paragraph(book["escalate"])

    def footer(canvas, doc):
        canvas.setFont("Helvetica", 9)
        canvas.drawRightString(
            A4[0] - 19 * mm, 9 * mm, f"S.H.A.D.O.W.    /    {doc.page}"
        )

    pdf.build(flow, onFirstPage=footer, onLaterPages=footer)
    return output.getvalue()
