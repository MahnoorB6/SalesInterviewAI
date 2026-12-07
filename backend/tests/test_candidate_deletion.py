import os
import unittest
from types import SimpleNamespace
from unittest.mock import call, patch

from app.api import candidates as candidate_api
from app.models.candidate import Candidate
from app.models.interview import Interview


class _Query:
    def __init__(self, db, model):
        self.db = db
        self.model = model

    def filter(self, *_args):
        return self

    def first(self):
        return self.db.candidate if self.model is Candidate else None

    def all(self):
        return self.db.interviews if self.model is Interview else []


class _Database:
    def __init__(self, candidate, interviews):
        self.candidate = candidate
        self.interviews = interviews

    def query(self, model):
        return _Query(self, model)

    def delete(self, row):
        self.deleted = row

    def commit(self):
        self.committed = True


class CandidateDeletionTests(unittest.TestCase):
    def test_candidate_deletion_removes_owned_files_and_calendar_events(self):
        candidate = SimpleNamespace(id=5, resume_path="data/resumes/resume.pdf")
        interview = SimpleNamespace(
            id=3,
            candidate_id=5,
            recording_path="app/data/recordings/recording.wav",
            transcript_path="transcript-path",
            calendar_event_id="event-3",
        )
        db = _Database(candidate, [interview])

        with patch.object(candidate_api, "transcript_path_for", return_value="transcript-path"), \
             patch.object(candidate_api, "structured_transcript_path_for", return_value="structured-path"), \
             patch.object(candidate_api.os.path, "exists", return_value=True), \
             patch.object(candidate_api, "remove_file_within_root") as remove_file, \
             patch.object(candidate_api, "delete_interview_event") as delete_event:
            result = candidate_api.delete_candidate(5, db)

        self.assertTrue(db.committed)
        self.assertIs(db.deleted, candidate)
        self.assertEqual(result["candidate_id"], 5)
        self.assertEqual(remove_file.call_args_list, [
            call("data/resumes/resume.pdf", candidate_api.RESUME_DIR),
            call("app/data/recordings/recording.wav", candidate_api.RECORDING_DIR),
            call("transcript-path", candidate_api.TRANSCRIPT_ROOT),
            call("structured-path", candidate_api.TRANSCRIPT_ROOT),
        ])
        delete_event.assert_called_once_with("event-3")

    def test_file_cleanup_refuses_paths_outside_owned_storage(self):
        with patch.object(candidate_api.os.path, "isfile", return_value=True), \
             patch.object(candidate_api.os, "remove") as remove_file:
            self.assertFalse(candidate_api.remove_file_within_root(
                r"C:\storage\other.txt", r"C:\storage\owned"
            ))
            self.assertTrue(candidate_api.remove_file_within_root(
                r"C:\storage\owned\resume.pdf", r"C:\storage\owned"
            ))
        remove_file.assert_called_once_with(os.path.realpath(r"C:\storage\owned\resume.pdf"))


if __name__ == "__main__":
    unittest.main()
