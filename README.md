# SalesInterviewAI

SalesInterviewAI is a recruiter decision-support prototype for structured sales interviews. It manages candidates and interviews, extracts basic information from uploaded resumes, creates sales interview questions, and produces evidence-linked rubric summaries from interview transcripts. A recruiter reviews the evidence and makes any hiring decision.

The current evaluator is a **deterministic, rule-based rubric**, not a trained machine-learning model. Its phrase patterns may miss valid answers or interpret transcript errors poorly. Scores are research outputs and prompts for human review; they are not validated measures of job performance and must not be used as an automatic hiring gate.

## FYP framing

**Problem:** Sales interview assessment can vary between interviewers, and unstructured notes make it difficult to compare candidates consistently or trace a rating to evidence.

**Aim:** Build and evaluate a recruiter-facing system that organizes structured sales interviews and presents rubric ratings with answer evidence.

**Objectives:**

1. Manage candidate, interview, scheduling, transcript, and evaluation records in one application.
2. Apply a transparent, versioned sales-behavior rubric to transcript answers and retain the excerpts used as evidence.
3. Compare system ratings with independent human ratings on consented, anonymized answers, reporting agreement, rating error, and limitations.
4. Document privacy, fairness, and safe human use of the prototype.

**Research question:** How closely do the prototype's rubric ratings agree with independent human ratings of the same sales-interview answers, and which competencies or transcript conditions produce the largest disagreements?

See [project and study documentation](docs/fyp-project.md), [evaluation protocol](docs/human-evaluation-protocol.md), and [privacy and fairness plan](docs/privacy-and-fairness.md).

## Features

- Recruiter authentication and candidate records.
- PDF/DOCX resume text extraction and deterministic resume-field analysis.
- Interview question generation with local fallback questions.
- Optional Google Calendar/Meet scheduling and optional automated Meet/audio interview workflow.
- Voice interviews are recorded as stereo 16 kHz WAV audio after the recruiter confirms candidate consent. The left channel contains the candidate from the Meet speaker loopback; the right channel contains Alena from the Meet virtual microphone feed. Recruiters can play the complete conversation from the Interviews page.
- Evaluation history includes a candidate-file view that brings together the interview transcript, recording, and uploaded resume when available.
- Transcript-based behavioral rubric evaluation with cited evidence, coverage, confidence, and version metadata.
- Standalone `.txt` transcript evaluation, which works without Meet, Google OAuth, ElevenLabs, or audio devices.
- Four evaluation modes: transcript only, transcript plus resume, transcript plus voice recording, or transcript plus both. Only transcript behavior is scored; the other sources remain separate recruiter references.
- Human evaluation label endpoint and versioned evaluation history.

## Architecture

```text
React + TypeScript + Vite frontend
        | HTTP JSON / multipart, bearer token
FastAPI backend
  |-- API routers: auth, candidates, interviews, evaluations, dashboard, Google
  |-- Services: resume parsing, question generation, transcript rubric, calendar, Meet/audio
  |-- SQLAlchemy models + Alembic migrations
        |
PostgreSQL database
```

The Meet/audio service is an optional integration around the core transcript workflow. For a committee demo, use the standalone transcript evaluation path described below.

## Requirements

- Python 3.11 or newer (the audio integration is Windows-oriented).
- Node.js 22 or newer and npm.
- PostgreSQL 14 or newer.
- A browser. Google OAuth, Gemini, ElevenLabs, Google Calendar, Chrome automation, and a virtual audio cable are optional integrations, not requirements for the transcript-only demo.

## Local setup

1. Create a PostgreSQL database and authorize the recruiter email in `RECRUITER_EMAIL_ALLOWLIST` before using the registration flow. Registration is limited to this allowlist.
2. In `backend`, create a `.env` file with the required settings:

   Generate a unique signing key locally with `python -c "import secrets; print(secrets.token_urlsafe(48))"` and paste its output into `JWT_SECRET_KEY`. Do not use a sample or commit the generated key.

   ```dotenv
   DATABASE_URL=postgresql+psycopg://USER:PASSWORD@localhost:5432/salesinterviewai
   JWT_SECRET_KEY=<paste-your-generated-key-here>
   RECRUITER_EMAIL_ALLOWLIST=recruiter@example.com
   FRONTEND_URL=http://localhost:5173
   CORS_ORIGINS=http://localhost:5173,http://127.0.0.1:5173
   COOKIE_SECURE=false
   # Optional integrations; configure only when using them:
   ELEVENLABS_API_KEY=
   ELEVENLABS_AGENT_ID=
   GOOGLE_CLIENT_ID=
   GOOGLE_CLIENT_SECRET=
   GOOGLE_REDIRECT_URI=http://localhost:8000/api/google/callback
   ```

   Keep real credentials in the local `.env`; never commit them. Some optional integration paths require their credentials to be populated before they can be used.

3. Install backend dependencies and apply migrations:

   ```powershell
   cd backend
   py -3 -m venv .venv
   .\.venv\Scripts\Activate.ps1
   python -m pip install -r requirements.txt
   alembic upgrade head
   uvicorn app.main:app --reload
   ```

4. In a second terminal:

   ```powershell
   cd frontend
   npm install
   npm run dev
   ```

5. Open `http://localhost:5173`, register/sign in, and use the transcript-only demo steps below. The API is at `http://localhost:8000`; interactive API docs are at `/docs`.

## Reliable transcript-only demo

The Evaluations page offers three paths. Choose **Transcript only** to avoid Meet permissions, calendar configuration, browser automation, and audio hardware. Choose **Voice interview** to schedule a spoken interview. Choose **Interview with resume context** to add a candidate and optional resume before scheduling; the resume can personalize the questions, while the rubric evaluates the resulting transcript only.

Transcript-only demo steps:

1. Sign in to the frontend.
2. Open **Evaluations** and choose the standalone transcript-file evaluation action.
3. Upload a UTF-8 `.txt` file with interviewer and candidate turns. Example:

   ```text
   INTERVIEWER: Tell me about a time you handled a price objection?
   CANDIDATE: I asked what was driving the concern, compared the cost with the expected savings, and checked whether that addressed it.
   ```

4. Review the score, evidence excerpts, coverage, transcript quality, and rubric version. Explain that an insufficient-evidence result is valid and that the score is not a hiring recommendation.

Use synthetic sample data for a public demo. The transcript-only path does not need a real candidate, live interview, Meet account, or audio devices. Spoken interview paths require the corresponding Google Meet/audio integration setup unless a recruiter supplies a Meet link manually. Before scheduling, confirm the candidate has been informed and has consented to audio recording. Calendar-generated interviews send a Calendar invitation; for manually entered Meet links, the recruiter must share the link with the candidate. Recordings are available after the interview ends and the audio file is finalized.

## Study workflow

Use the [human evaluation protocol](docs/human-evaluation-protocol.md) and [CSV template](docs/human-rating-template.csv). Do not claim accuracy from a small convenience sample. Report ordinal agreement and rating error with sample counts and uncertainty; discuss disagreements and transcript quality. The analysis helper is:

```powershell
python backend/tools/analyze_human_ratings.py docs/human-rating-template.csv
```

The blank template intentionally has no fabricated human labels or performance results.

## Current limitations

- The evaluator uses hand-authored phrase patterns, not a trained model; paraphrases, accents, transcription errors, and context can affect evidence detection.
- The rubric and agreement study do not establish predictive validity, job performance, or fairness for hiring decisions.
- Resume parsing is deterministic and may miss varied layouts or infer fields incorrectly.
- Calendar and automated Meet/audio operation require external accounts, permissions, and compatible local audio setup. They are optional to the central transcript-evaluation workflow.
- Before collecting real interview data, follow the institution's ethics process, obtain informed consent, minimize identifiers, restrict access, and set a deletion schedule.

## Project status

This is an FYP prototype and research artifact. See [evaluation method and provenance](backend/docs/evaluation.md) for the rubric's implementation details and [the FYP plan](docs/fyp-project.md) for scope and methodology.
