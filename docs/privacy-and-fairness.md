# Privacy, consent, and fairness plan

## Data in scope

Candidate records may include names, email addresses, phone numbers, resumes, interview schedules, transcripts, recordings, rubric evaluations, and reviewer labels. These can contain personal and sensitive information. Treat real candidate data as confidential even when the prototype is used only for coursework.

## Consent and purpose

Before a participant interview is recorded or used in the research dataset, explain the recording/transcription, evaluation, study purpose, who can see the data, any external services used, retention/deletion date, and how to withdraw. Obtain documented informed consent under the institution's process. Do not repurpose applicant data for research or model training without explicit approval and a lawful/ethical basis. Use synthetic data for public demonstrations.

The voice interview scheduler requires the recruiter to confirm that the candidate was informed and consented, stores that confirmation on the interview record, and includes a recording notice in the scheduling email. This is an operational confirmation, not independently verified consent. Recruiters must obtain consent before scheduling and honor a candidate's refusal; a transcript-only evaluation path remains available.

## Data minimization and access

- Collect only fields needed for the prototype or approved analysis.
- Replace direct identifiers with random IDs in analysis files; store any linkage key separately and restrict access.
- Restrict application, database, transcript, resume, recording, and OAuth credential access to the project team. Do not commit `.env`, tokens, resumes, recordings, transcripts, or identifiable rating files.
- Keep local development and demo datasets synthetic. Do not upload confidential material to external AI, transcription, calendar, or audio providers without participant disclosure and institutional approval.
- Use encrypted institutional storage where available and follow the university's approved transfer and backup practices.

## Retention and deletion

Set a concrete date with the supervisor before collection. A proposed student-project policy is to delete raw recordings and identifiable source files as soon as transcription/quality checks finish, retain only the de-identified answer/rating data needed for analysis until the final report is accepted, then delete it within the period required by the institution. Remove copies from backups where feasible and record deletion. The application currently has no automatic retention scheduler; deletion must be performed and logged by the project owner.

## Fairness and safe use

- The rubric evaluates observable answer behaviors. Resume-derived traits do not contribute to rubric scores in the current evaluation service.
- Phrase matching can favor expected wording and miss equivalent behavior expressed through dialect, accent, language variety, disability-related communication differences, or transcription errors.
- A small volunteer sample cannot establish equal performance across groups. Do not infer or store protected attributes for automated scoring. If subgroup analysis is approved, use voluntary, separately protected data, adequate sample sizes, and report uncertainty without identifying individuals.
- Show evidence, coverage, transcript quality, and uncertainty to a human reviewer. Invite correction of transcription errors and review of omitted context.
- Do not automatically rank, reject, or select candidates. A recruiter remains responsible for decisions and must review the underlying evidence.
- Describe the evaluator as a deterministic, inspectable rubric. No model training or fairness certification is present.

## Current implementation versus proposed practice

The application has recruiter authentication, access tokens, resume upload size/type checks, transcript upload size/type checks, evidence/run provenance, a human-label endpoint that validates the evidence span against an answer, and an authenticated audio-recording playback endpoint. Audio is saved from the local Meet speaker loopback as WAV in the backend data directory. These controls do not by themselves provide encryption at rest, role-based access separation, automatic retention/deletion, anonymization, or a fairness audit. The recording confirmation is not independently verified consent. Address these limits operationally or implement controls before real participant data is used. Ask the supervisor/ethics process to review the plan; this document is not legal advice or institutional approval.
