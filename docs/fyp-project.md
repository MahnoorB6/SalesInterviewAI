# FYP project plan

## Proposed title

**An Evidence-Based Decision-Support System for Structured Sales Interview Evaluation**

## Problem statement

Sales interviews often rely on interviewer notes and subjective judgments. Differences in question wording, memory, and interpretation can make candidate comparisons difficult, while a score without supporting evidence is hard to review. This project builds a recruiter-facing prototype that organizes structured sales interviews and links rubric assessments to transcript excerpts. The prototype does not decide who should be hired.

## Aim and objectives

**Aim:** Develop and evaluate a transparent software prototype for evidence-linked sales interview review.

1. Provide a web workflow for recruiter sign-in, candidate records, interview planning, and evaluation review.
2. Extract basic resume fields and generate sales interview prompts, with fallback behavior when optional services are unavailable.
3. Evaluate interview answers against an inspectable, versioned behavioral rubric and show source excerpts, missing evidence, and uncertainty.
4. Measure agreement between the prototype's ratings and independent human ratings on consented, anonymized sample answers.
5. Document privacy, fairness, system limitations, and a reliable transcript-only demonstration path.

## Scope

The Evaluations page exposes four modes: transcript only; transcript plus resume; transcript plus voice recording; and transcript plus both. The transcript is the sole source of rubric points. A resume is a separate recruiter reference, and voice recording is available for recruiter listening and transcript review; neither changes automated transcript scores. Voice scheduling requires recruiter confirmation that the candidate was informed and consented; the invitation also contains a recording notice. The assessed core is transcript-based interview organization and rubric review. Google Calendar/Meet, automated audio, external question generation, and resume upload are optional integrations; they are not required for the research question. Resume content can personalize question generation but does not enter rubric scoring. The prototype does not rank candidates, infer protected traits, predict job performance, or make hiring decisions.

## Research questions

1. What level of agreement is observed between the rubric engine and independent human reviewers for each competency?
2. How large are rating differences, and how often are ratings within one point on the 1–5 scale?
3. Do agreement patterns change with transcript quality or competency?

## Methodology

1. Freeze and record the rubric/evaluator version before rating the study set.
2. Prepare a set of sales interview answers. Prefer consented volunteers or institution-approved, de-identified material; do not use live employment decisions as study outcomes.
3. Have at least two reviewers independently rate each answer using the same rubric and provide a verbatim evidence span. Hide the system rating from reviewers and reviewer labels from one another.
4. Match human ratings and system ratings by anonymized answer ID and competency. Record transcript quality and disagreements; adjudication may be used for qualitative analysis but must not overwrite independent scores.
5. Report sample counts, exact agreement, within-one-point agreement, mean absolute error, and pairwise quadratic-weighted Cohen's kappa where there are sufficient paired observations. Explain missing ratings and uncertainty. Describe this as agreement with human ratings, not ground-truth accuracy.
6. Inspect disagreements by competency and transcript quality. Discuss limitations from sample size, reviewer subjectivity, selection, language variation, and the rule-based evaluator.

## System architecture

The React/TypeScript/Vite client calls a FastAPI API using JSON and multipart uploads. API routers invoke services for resume extraction, question generation, calendar operations, Meet/audio automation, and evaluation. SQLAlchemy models persist recruiter, candidate, interview, question, evaluation, run-history, and optional human-label records in PostgreSQL; Alembic manages schema changes. The candidate and interview rows retain protected file references for resume, transcript, and WAV recording. Recruiter evaluation history opens a consolidated candidate file with each available artifact. The behavioral rubric engine is a deterministic service with versioned criteria and evidence excerpts. Meet/audio is an optional edge integration; standalone transcript upload exercises the core evaluation route.

## Deliverables

- Working web prototype and source code.
- Versioned behavioral rubric and structured evaluation report.
- Human-rating protocol, anonymized rating data, and agreement analysis.
- Privacy/fairness statement, limitations, setup guide, and repeatable transcript-only demo.
- Final report describing implementation, study results, and threats to validity.

## Acceptance criteria

- A reviewer can sign in and submit a sample transcript without Meet or audio dependencies.
- The report identifies its method/version and links any detected evidence to transcript text.
- Human ratings are collected independently and compared with a documented ordinal agreement/error analysis.
- Results and limitations are reported without claiming validated hiring accuracy, model training, or fairness certification.

## Risks and mitigations

| Risk | Mitigation |
|---|---|
| Meet/audio fails during presentation | Use the standalone transcript upload path and synthetic sample transcript. |
| Phrase patterns miss valid behavior | Show evidence and uncertainty; compare with human ratings; discuss disagreement examples. |
| Small or unrepresentative sample | Report descriptive results and sample counts; avoid broad generalization. |
| Sensitive candidate information exposed | Use synthetic/de-identified study material, access controls, consent, and a deletion plan. |
| Project is described as AI despite no trained model | Call it a deterministic rubric prototype; make no ML or predictive-accuracy claim. |

## Institutional approval

Confirm the study design, participant recruitment, consent wording, storage location, retention period, and deletion process with the supervisor/department ethics process before collecting identifiable or real interview data. This document is a project plan, not ethics approval.
