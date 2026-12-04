from datetime import datetime
from urllib.parse import urlsplit

from pydantic import BaseModel, Field, field_validator

from app.statuses import InterviewStatus


class InterviewCreate(BaseModel):
    candidate_id: int = Field(gt=0)
    position: str = Field(default="Sales Representative", min_length=1, max_length=150)
    scheduled_at: datetime
    duration_minutes: int = Field(default=30, gt=0, le=480)
    meet_link: str | None = Field(default=None, max_length=500)
    recording_consent_confirmed: bool

    @field_validator("position")
    @classmethod
    def clean_position(cls, value: str) -> str:
        value = value.strip()
        if not value:
            raise ValueError("Position cannot be blank")
        return value

    @field_validator("meet_link")
    @classmethod
    def validate_meet_link(cls, value: str | None) -> str | None:
        if value is None or not value.strip():
            return None
        value = value.strip()
        parsed = urlsplit(value)
        if (
            parsed.scheme != "https"
            or parsed.hostname != "meet.google.com"
            or len(parsed.path.strip("/")) < 3
            or parsed.username
            or parsed.password
        ):
            raise ValueError("Meet link must be a complete HTTPS Google Meet URL")
        return value


class InterviewResponse(BaseModel):
    id: int
    candidate_id: int
    position: str
    scheduled_at: datetime
    status: InterviewStatus
    duration_minutes: int
    meet_link: str | None
    calendar_event_id: str | None
    recording_available: bool = False
    recording_consent_confirmed: bool = False
    transcript_available: bool = False
    notes: str | None
    created_at: datetime | None
    completed_at: datetime | None

    class Config:
        from_attributes = True


class InterviewQuestionResponse(BaseModel):
    id: int
    interview_id: int
    question_number: int
    question: str
    category: str
    created_at: datetime | None

    class Config:
        from_attributes = True
