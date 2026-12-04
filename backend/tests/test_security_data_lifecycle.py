import unittest
from types import SimpleNamespace

from fastapi import HTTPException

from app.api.candidates import validate_docx_entries
from app.api.google import verified_google_email
from app.models.human_evaluation_label import HumanEvaluationLabel


class DataLifecycleSecurityTests(unittest.TestCase):
    def test_docx_archive_expansion_is_bounded(self):
        entries = [
            SimpleNamespace(filename="[Content_Types].xml", file_size=100),
            SimpleNamespace(filename="word/document.xml", file_size=1000),
        ]
        validate_docx_entries(entries)

        entries.append(SimpleNamespace(filename="word/media/oversized.bin", file_size=51 * 1024 * 1024))
        with self.assertRaises(HTTPException) as context:
            validate_docx_entries(entries)
        self.assertEqual(context.exception.status_code, 413)

    def test_docx_requires_document_structure(self):
        with self.assertRaises(HTTPException) as context:
            validate_docx_entries([SimpleNamespace(filename="unrelated.xml", file_size=10)])
        self.assertEqual(context.exception.status_code, 400)

    def test_google_email_must_be_verified(self):
        with self.assertRaises(HTTPException) as context:
            verified_google_email({"email": "recruiter@example.com", "email_verified": False})
        self.assertEqual(context.exception.status_code, 403)
        self.assertEqual(
            verified_google_email({"email": " Recruiter@Example.com ", "email_verified": True}),
            "recruiter@example.com",
        )

    def test_human_labels_are_deleted_with_interview_and_question(self):
        table = HumanEvaluationLabel.__table__
        for column in (table.c.interview_id, table.c.interview_question_id):
            self.assertFalse(column.nullable)
            self.assertEqual(next(iter(column.foreign_keys)).ondelete, "CASCADE")


if __name__ == "__main__":
    unittest.main()
