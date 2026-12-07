import unittest
from types import SimpleNamespace

from fastapi import HTTPException

from app.api import evaluations as evaluation_api
from app.models.evaluation import Evaluation
from app.schemas.evaluation import EvaluationCreate


class _Query:
    def __init__(self, model, evaluation):
        self.model = model
        self.evaluation = evaluation

    def filter(self, *_args):
        return self

    def first(self):
        return self.evaluation if self.model is Evaluation else None


class _Database:
    def __init__(self, evaluation):
        self.evaluation = evaluation

    def query(self, model):
        return _Query(model, self.evaluation)


class EvaluationIntegrityTests(unittest.TestCase):
    def test_structured_evaluation_cannot_be_overwritten_as_manual(self):
        evaluation = SimpleNamespace(
            id=4,
            interview_id=8,
            structured_result={"rubric_version": "v1"},
            recruiter_status="pending",
        )
        db = _Database(evaluation)

        with self.assertRaises(HTTPException) as context:
            evaluation_api.update_evaluation(EvaluationCreate(interview_id=8), 4, db)

        self.assertEqual(context.exception.status_code, 409)
        self.assertEqual(evaluation.structured_result["rubric_version"], "v1")

    def test_recruiter_decision_locks_manual_evaluation_updates(self):
        evaluation = SimpleNamespace(
            id=4,
            interview_id=8,
            structured_result=None,
            recruiter_status="approved",
        )
        db = _Database(evaluation)

        with self.assertRaises(HTTPException) as context:
            evaluation_api.update_evaluation(EvaluationCreate(interview_id=8), 4, db)

        self.assertEqual(context.exception.status_code, 409)

    def test_human_label_competency_must_be_relevant_to_question(self):
        question_result = {"relevant_competencies": ["communication", "lead_qualification"]}

        evaluation_api.validate_label_competency(question_result, "communication")
        with self.assertRaises(HTTPException) as context:
            evaluation_api.validate_label_competency(question_result, "closing_ability")

        self.assertEqual(context.exception.status_code, 422)


if __name__ == "__main__":
    unittest.main()
