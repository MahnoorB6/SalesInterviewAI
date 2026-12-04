import unittest

from app.services.resume_parser import detect_latest_role
from app.services.resume_analyzer import analyze_resume


class ResumeParserTests(unittest.TestCase):
    def test_managed_portfolio_bullet_is_not_company_name(self):
        result = detect_latest_role(
            "Sales Executive\n"
            "Acme Corporation\n"
            "Jan 2022 - Present\n"
            "Managed a portfolio of 80+ B2B clients.\n"
            "Generated pipeline through consultative outreach."
        )

        self.assertEqual(result["latest_role"], "Sales Executive")
        self.assertEqual(result["latest_company"], "Acme Corporation")
        self.assertIn("Managed a portfolio of 80+ B2B clients.", result["latest_role_description"])

    def test_description_without_company_is_not_misclassified_as_company(self):
        result = detect_latest_role(
            "Account Manager\n"
            "2021 - Present\n"
            "Managed a portfolio of 80+ B2B clients."
        )

        self.assertEqual(result["latest_role"], "Account Manager")
        self.assertIsNone(result["latest_company"])

    def test_managed_sentence_does_not_become_job_title(self):
        result = detect_latest_role("Managed a portfolio of 80+ B2B clients.")

        self.assertIsNone(result["latest_role"])
        self.assertIsNone(result["latest_company"])

    def test_analyzer_does_not_use_managed_portfolio_bullet_as_company(self):
        analysis = analyze_resume(
            "Professional Experience\n"
            "Account Manager\n"
            "2021 - Present\n"
            "Managed a portfolio of 80+ B2B clients.\n"
            "Generated new opportunities through consultative outreach."
        )

        self.assertEqual(analysis.latest_role, "Account Manager")
        self.assertIsNone(analysis.latest_company)
