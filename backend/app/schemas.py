from datetime import UTC, datetime
from typing import Annotated, Literal
from uuid import UUID, uuid4

from pydantic import BaseModel, ConfigDict, Field, model_validator

VERSION = "2.0.0"
LIMITATIONS = (
    "S.H.A.D.O.W. analyses URL text using a small set of local rules. It cannot guarantee "
    "detection of every malicious link, does not replace antivirus software or professional "
    "incident response, and a result with no warnings does not prove that a link is safe."
)
Status = Literal["pass", "warning", "unknown", "error"]
Severity = Literal["informational", "low", "medium", "high"]
ShortText = Annotated[str, Field(min_length=1, max_length=600)]


class Record(BaseModel):
    model_config = ConfigDict(extra="forbid")


class Rule(Record):
    check_id: str
    title: str
    description: str


class Finding(Rule):
    status: Status
    severity: Severity
    evidence: ShortText
    explanation: ShortText
    limitations: ShortText
    module_version: Literal["0.1.0", "2.0.0"] = VERSION
    timestamp: datetime = Field(default_factory=lambda: datetime.now(UTC))


class AnalyzeRequest(Record):
    url: str = Field(min_length=1, max_length=2048)


class ReputationRequest(Record):
    url: str = Field(min_length=1, max_length=2048)


class Analysis(Record):
    report_id: UUID = Field(default_factory=uuid4)
    generated_at: datetime = Field(default_factory=lambda: datetime.now(UTC))
    artifact: ShortText
    findings: list[Finding] = Field(min_length=7, max_length=10)
    summary: ShortText
    explanation_source: Literal["template"] = "template"
    limitations: Literal[LIMITATIONS] = LIMITATIONS


class ReportRequest(Record):
    analysis: Analysis
    confirmed_steps: list[ShortText] = Field(default_factory=list, max_length=6)
    format: Literal["json", "pdf"]

    @model_validator(mode="after")
    def unique_steps(self):
        if len(set(self.confirmed_steps)) != len(self.confirmed_steps):
            raise ValueError("Duplicate step.")
        return self
