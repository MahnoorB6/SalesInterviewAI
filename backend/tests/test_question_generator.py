import unittest

from app.services.question_generator import _generate_fallback_questions


class QuestionGeneratorTests(unittest.TestCase):
    def test_fallback_questions_without_resume_use_neutral_wording(self):
        questions = _generate_fallback_questions({}, "Sales Representative")

        self.assertEqual(len(questions), 10)
        self.assertTrue(all("the candidate's latest role" not in item["question"] for item in questions))
        self.assertIn("your previous experience", questions[0]["question"])
        self.assertNotIn("your resume", questions[4]["question"].lower())
        self.assertNotIn("your resume", questions[5]["question"].lower())
        self.assertTrue(all(item["category"] != "resume_specific" for item in questions[4:7]))
