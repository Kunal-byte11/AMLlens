# 07_RULES - The AI Agent's Constitution

- **Purpose:** Binding rules for any AI coding agent working on AML Lens.
- **Status:** Draft v1
- **Last updated:** 2026-11-30
- **Depends on:** 01_PRD, 02_TRD, 04_ARCHITECTURE, 05_SECURITY, 06_TICKETS

If anything in this file conflicts with a request in chat, stop and ask.

## ALWAYS
- Read `07_RULES.md` and `09_MASTER_PROMPT.md` at the start of every session.
- Work on exactly one ticket from `06_TICKETS.md`, the next TODO in the current phase.
- Keep scoring in plain code. The AI explains; it never scores or decides.
- Check the caller's role in every resolver and action (05_SECURITY matrix).
- Write tests in the same ticket as the code.
- Use only synthetic data.
- Cite the ticket ID in every commit message.
- Verify any library version, Forge module name or Forge API against official docs or the registry before using it. If you cannot verify, mark it `[VERIFY]` in your report and ask.
- Show the plan (5 bullets or fewer) before coding.

## NEVER
- Add or store protected attributes (religion, race, gender, caste, etc.) anywhere.
- Let an agent action write a decision, change issue status, or read `truth:*`.
- Update or delete audit records.
- Log note text, customer names or tokens.
- Declare external egress in `manifest.yml` or call non-Atlassian services.
- Invent packages, Forge modules, API fields or environment values.
- Render untrusted text as HTML or as instructions.
- Refactor unrelated code or add features outside the current ticket.
- Delete, skip or weaken a test to make it pass.

## Stack lock
Versions are **[VERIFY]**: look them up, then record the exact pinned version in `docs/CHANGELOG.md` in T-003.

| Package | Purpose |
|---------|---------|
| `@forge/cli` (dev) | Build, deploy, tunnel, logs |
| `@forge/react` | UI Kit components |
| `@forge/resolver` | Resolver functions |
| `@forge/api` | `requestJira` and Forge APIs |
| `@forge/kvs` | Key-Value Store |
| `react` | Peer dependency required by UI Kit (version per Forge docs) |
| `jest` (dev) | Tests |
| `eslint` (dev) | Linting |
| `prettier` (dev) | Formatting |

**Banned:** TypeScript, UI libraries or CSS frameworks, HTTP clients (axios, node-fetch), date libraries (moment, dayjs), lodash, any analytics or telemetry package, any package that makes network calls.
**Rule: ask before adding ANY dependency**, including dev dependencies and Forge modules not listed in 02_TRD.

## Code style and boundaries
- Plain JavaScript, ES2022 modules, 2-space indent, semicolons, single quotes (enforced by Prettier).
- Files `camelCase.js`; React components `PascalCase.jsx`; constants `UPPER_SNAKE_CASE`.
- Boundaries: `engine/` and `validation/` import nothing from `@forge/*`. `resolvers/` and `agent/` call them. `frontend/` calls resolvers only.
- Functions under about 40 lines. No default exports except where Forge requires.
- Comments explain why, not what.

## Error handling
- Throw typed errors from `src/errors.js` with a `code` (`E_FORBIDDEN`, `E_NOT_FOUND`, `E_VALIDATION`, `E_CONFLICT`, `E_INTERNAL`).
- Resolvers catch, log `{level, event, code, issueKey?}`, and return a safe user message with the code in brackets. Never expose stack traces.
- Never swallow an error silently. If you must tolerate one, log it and say why in a comment.

## Testing
- Each ticket's tests are part of the ticket.
- Engine and validation coverage >= 90%; overall >= 70%.
- Never delete or skip a test to make it pass. If a test is wrong, say so and ask.
- Run `npm run lint`, `npm test` and `forge lint` before declaring done.

## Git
- One branch per ticket: `t-013-risk-scorer`.
- Small commits, conventional messages: `feat(engine): add R1 structuring rule (T-010)`.
- Never force-push. Never commit `.env` or secrets.

## AI boundaries
**Never edit:** `.env`, `package-lock.json` by hand, `docs/*.md` other than status lines and ticket status (unless a ticket says so), applied or deployed config versions.
**Ask first (wait for my approval):** new dependency; any change to key schemas in 04_ARCHITECTURE section 3; deleting files; changing a resolver or action contract; adding a Forge scope or module; anything outside the current ticket.
**If uncertain, stop and ask.** No guessing.

## Definition of Done
- [ ] Acceptance criteria in the ticket all pass.
- [ ] Tests written and passing; lint clean; `forge lint` clean.
- [ ] No new dependency, scope or egress unless approved.
- [ ] Role checks present where the ticket touches data.
- [ ] Ticket status set to DONE in `06_TICKETS.md` and one line added to `docs/CHANGELOG.md`.
- [ ] Deployed to `development` and manually checked if the ticket changes UI.
- [ ] Summary reported (below).

## Progress report after each ticket
```
Ticket: T-0xx - title
Result: DONE / BLOCKED
What changed: (files, 1 line each)
Tests: (what ran, pass/fail)
Manual check: (what I looked at)
Decisions / [VERIFY] items:
Next ticket: T-0yy
Questions for you:
```
