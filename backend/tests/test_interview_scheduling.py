from datetime import datetime, timezone
from types import SimpleNamespace
import unittest
from unittest.mock import patch

from fastapi import HTTPException

from app.api import interviews as interview_api
from app.models.candidate import Candidate
from app.models.interview import Interview
from app.schemas.interview import InterviewCreate


QUESTIONS = [
    {"question_number": index, "question": f"Question {index}?", "category": "sales"}
    for index in range(1, 11)
]


class FakeQuery:
    def __init__(self, db, model):
        self.db = db
        self.model = model

    def filter(self, *_args):
        return self

    def first(self):
        if self.model is Candidate:
            return self.db.candidate
        return next((row for row in self.db.rows if isinstance(row, self.model)), None)


class FakeDB:
    def __init__(self):
        self.candidate = SimpleNamespace(id=7, name="Candidate", email="candidate@example.com")
        self.rows = []
        self.next_id = 1

    def query(self, model):
        return FakeQuery(self, model)

    def add(self, row):
        self.rows.append(row)

    def commit(self):
        for row in self.rows:
            if isinstance(row, Interview) and row.id is None:
                row.id = self.next_id
                self.next_id += 1

    def refresh(self, _row):
        pass

    def rollback(self):
        pass

    def delete(self, row):
        self.rows.remove(row)


def payload(meet_link=None):
    return InterviewCreate(
        candidate_id=7,
        position="Sales Representative",
        scheduled_at=datetime(2030, 1, 1, 10, tzinfo=timezone.utc),
        recording_consent_confirmed=True,
        meet_link=meet_link,
    )


class InterviewSchedulingTests(unittest.TestCase):
    def test_calendar_failure_removes_provisional_interview(self):
        db = FakeDB()
        with patch.object(interview_api, "generate_interview_questions", return_value=QUESTIONS), \
             patch.object(interview_api, "create_interview_event", side_effect=RuntimeError("not connected")):
            with self.assertRaises(HTTPException) as context:
                interview_api.create_interview(payload(), db)

        self.assertEqual(context.exception.status_code, 503)
        self.assertFalse(any(isinstance(row, Interview) for row in db.rows))

    def test_manual_meet_link_schedules_without_google_calendar(self):
        db = FakeDB()
        link = "https://meet.google.com/abc-defg-hij"
        with patch.object(interview_api, "generate_interview_questions", return_value=QUESTIONS), \
             patch.object(interview_api, "create_interview_event", side_effect=AssertionError("must not call Google")):
            saved = interview_api.create_interview(payload(link), db)

        self.assertEqual(saved.meet_link, link)
        self.assertEqual(saved.status, "scheduled")

