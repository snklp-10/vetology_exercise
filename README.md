# Case Summary Service

> Note: the exercise brief is not in this repo.

## 1. What this project does

This is a TypeScript service for a vet clinic. It lists radiology cases for one clinic at a time and keeps clinics separate with the `X-Clinic-Id` header. It makes short, owner-friendly summaries of the findings with an LLM, and it never sends the owner name or phone to the model or to the logs. A React page lists the cases and lets a user generate a summary.

## 2. How to run the service

```bash
npm ci
npm run migrate
npm run seed      # 20 cases, 10 for clinic-a and 10 for clinic-b
npm run dev       # API on http://localhost:3000
```

The port is `3000`. Change it with `PORT`.

There are two modes. The service picks one at start-up and prints it (`llm: ...`).

- **OpenAI mode:** `OPENAI_API_KEY` is set. Summaries come from the OpenAI model in `OPENAI_MODEL`.
- **Stub mode:** `OPENAI_API_KEY` is empty or missing. A stub model returns a fixed, valid reply. No network call is made.

Example:

```bash
curl -H 'X-Clinic-Id: clinic-a' 'http://localhost:3000/cases?status=final&page=1'
curl -X POST -H 'X-Clinic-Id: clinic-a' 'http://localhost:3000/cases/<case-id>/summary'
```

## 3. How to run the page

```bash
npm run dev:web   # page on http://localhost:5173, proxies /cases to the API on :3000
npm run dev:all   # API and page together
```

Start the API first (or use `dev:all`). Pick a clinic on the page, filter by status, and click Generate summary.

## 4. How to run the tests

```bash
npm test          # server and page tests (Vitest)
npm run typecheck
```

## 5. OPENAI_API_KEY and OPENAI_MODEL

Copy the example file and edit it:

```bash
cp .env.example .env
```

```
OPENAI_API_KEY=your-key-here
OPENAI_MODEL=gpt-4o-mini
```

The `dev`, `start`, `migrate` and `seed` scripts load `.env` if it exists. The service still starts without one.

- Without a key, the stub runs.
- Tests never call the real API.
- `.env` is ignored by git. Never commit a key.

## 6. Which parts the AI wrote

Claude Code wrote the code. The developer wrote `CLAUDE.md`, reviewed the diffs, and chose the fixes after the security review. `CLAUDE.md` is committed in the repo.

From `git log` and the code, Claude Code wrote these parts:

- **Project setup:** `package.json`, TypeScript and Vitest config (`chore: scaffold project`).
- **Database:** SQL migration, migration runner, and seed data with two injection cases (`src/db/`).
- **Clinic middleware and list endpoint:** `X-Clinic-Id` check, `GET /cases`, and clinic-scoped queries (`src/middleware/clinic.ts`, `src/repo/cases.ts`, `src/app.ts`).
- **Redaction and reply validation:** removes owner data from model input and rejects replies that do not match the schema (`src/summary/redact.ts`, `src/summary/validate.ts`).
- **Prompt:** findings are sent as data (`src/summary/prompt.ts`).
- **LLM clients:** the stub and the OpenAI client (`src/llm/`). It first used Anthropic and was switched to OpenAI in `feat: replace anthropic with openai provider`.
- **Summary endpoint:** caching, latency and token metrics, and safe logging (`src/summary/service.ts`, `src/logger.ts`).
- **React page:** case list, clinic picker, status filter, pager, and the summary button (`web/`).
- **Security fixes:** the `fix:` commits after the review. These include rejecting replies that leak owner data, one data block for all case fields, a final error handler, page and case id limits, wider redaction of owner name parts and species text, and fixed error messages.
- **Tests:** written together with each part above.
- **Git housekeeping:** `.gitignore` fixes and removing the exercise brief from tracking.

The developer wrote `CLAUDE.md`, reviewed every diff, and chose which fixes to make after the security review.

## What I would do next
- **Authentication** The caller chooses the Clinic Id, instead it can be done from a signed token or a session.
- Add the clinic filter at the db level
- Add a retry with a limit for an invalid reply or a short API error. Today an invalid reply gives a 502
- Add a way to refresh a stored summary when the findings change.
- Improve the page: paging with page numbers, a search box, and better handling of long findings text.