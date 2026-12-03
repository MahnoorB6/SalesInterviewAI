# Human-rating and evaluator comparison protocol

## Purpose

Estimate how closely the current deterministic rubric ratings agree with independent human ratings. Human ratings are a reference for agreement analysis, not unquestionable ground truth. This study does not test whether the system predicts job performance or improves hiring outcomes.

## Before data collection

- Obtain supervisor/department approval required for the study.
- Use synthetic answers or recruit volunteers with informed consent. Do not use candidate data from an active hiring process unless explicitly approved and consented.
- Remove names, contact details, employers, and other unnecessary identifiers. Assign random answer IDs and keep any re-identification key separately with restricted access.
- Explain what transcript content is collected, who can access it, how it will be used, and when it will be deleted. Participation should be voluntary and withdrawal rules should be stated.
- Freeze the rubric and evaluator version. Record transcript quality and any transcription process.

## Rating procedure

1. Select a range of answer examples across the seven rubric competencies. Keep answers, rather than individual word tokens, as the unit of comparison.
2. Generate a system rating on the 1–5 scale for each eligible answer/competency pair. Retain the rubric version, evidence excerpt, and quality indicators.
3. Give the same anonymized answer and rubric anchors to at least two human reviewers. Hide the system rating and other reviewers' ratings. Ask each reviewer to independently assign a 1–5 rating and copy an exact evidence span, or mark `not observed` when evidence is insufficient.
4. Resolve technical label issues without changing original ratings. If reviewers discuss disagreements, preserve initial scores and record any adjudicated score separately.
5. Join records by random `answer_id` and `competency`; never join using candidate name or email.

## Analysis

Use `backend/tools/analyze_human_ratings.py` on a CSV copied from the blank template. Each row is one reviewer rating for one answer/competency; system rating repeats for all reviewers of that answer/competency.

Report, by competency and overall:

- number of answers, human ratings, and human-reviewer pairs;
- exact agreement and within-one-point agreement between system and each human rating;
- mean absolute error on the 1–5 scale;
- pairwise quadratic-weighted Cohen's kappa between system and human ratings, with explicit sample size;
- missing/`not observed` counts and results stratified by transcript quality when there is enough data.

Do not pool away competency differences. Kappa can be unstable with small samples or highly imbalanced ratings; include raw agreement and counts. Do not call these metrics model accuracy, predictive validity, fairness, or proof of hiring quality. No minimum sample size guarantees generalization; agree a feasible target and analysis plan with the supervisor before recruiting.

## Template fields

`answer_id,competency,human_rater_id,human_rating,evaluator_rating,transcript_quality,evidence_span`

- `human_rating` and `evaluator_rating`: integer 1–5; use blank human rating if reviewer marks not observed, and record that case separately rather than converting it to zero.
- `transcript_quality`: `good`, `mixed`, or `poor` (or a documented local scale).
- `evidence_span`: exact short excerpt supporting the human rating; do not include identifiers.
- `human_rater_id`: pseudonymous reviewer code, never reviewer name.
