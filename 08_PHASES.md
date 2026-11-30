# 08_PHASES - Development Phases

- **Purpose:** Orders the work into phases with exit criteria and demo scripts.
- **Status:** Draft v1
- **Last updated:** 2026-11-30
- **Depends on:** 06_TICKETS

**Calendar (solo, 1 Dec to 20 Dec 2026; hard deadline 22 Dec 12:00 PM PT [ASSUMPTION A-11]).** Every phase leaves the app deployable to the `development` environment.

```mermaid
flowchart LR
  P0[Phase 0: Setup and skeleton] --> P1[Phase 1: Data, rules, panel]
  P1 --> P2[Phase 2: Rovo agent and draft]
  P2 --> P3[Phase 3: Roles, decision, audit]
  P3 --> MVP{{MVP line}}
  MVP --> P4[Phase 4: Evidence and submission]
```

## Phase 0 - Setup and walking skeleton (1-2 Dec, ~2 days)
- **Goal:** A deployed Forge panel, working tooling and CI, and the unknowns resolved.
- **Why first:** The spike (T-005) decides whether Phase 2 needs the fallback.
- **Tickets:** T-001, T-002, T-003, T-004, T-005, T-006.
- **Deliverables:** Installed hello panel; CI green; `docs/SPIKE.md`; Jira project and policy page.
- **Exit criteria:** `forge deploy` and install succeed; hello panel visible on an issue; CI passes; SPIKE answers all 8 questions; security checklist Phase 0 ticked.
- **Demo script:** Open an AML issue, show the panel, show the green CI run.
- **Risks:** Forge CLI or npm permission problems; Rovo not enabled on site. **Effort:** ~12 h.

## Phase 1 - Data, rules engine, assessment panel (3-8 Dec, ~6 days)
- **Goal:** Seeded alerts, three tested rules, a scored panel with timeline.
- **Why here:** Everything else depends on trustworthy numbers.
- **Tickets:** T-007 to T-016.
- **Deliverables:** 200 seeded issues; engine; panel sections for score, reasons, timeline; golden test.
- **Exit criteria:** Golden test passes (recall >= 95%, 0 planted in Low); determinism and invariance tests pass; panel loads <= 2 s on a 200-transaction alert; Phase 1 security checks ticked.
- **Demo script:** Seed data; open one R1 alert; show score 40 Medium, clause AML-POL-3.1, the three deposits in the timeline; open a benign alert showing Low.
- **Risks:** Seeding timeouts; generator complexity (T-008 is L). **Effort:** ~30 h.

## Phase 2 - Rovo agent and draft note (9-13 Dec, ~5 days)
- **Goal:** Agent explains an alert and saves a validated draft that appears in the panel.
- **Why here:** Needs the engine output and the spike answer.
- **Tickets:** T-017 to T-022 (T-022 only if the spike requires it).
- **Deliverables:** Agent, two actions, validator, draft section, guardrail tests.
- **Exit criteria:** Agent answer for AML-17 names triggered rules and clauses; a fake-ID draft is stored INVALID; injection alerts do not alter score or status; manifest lists exactly two actions; Phase 2 security checks ticked.
- **Demo script:** In Rovo chat ask "Investigate AML-17"; show the panel draft with `Citations verified`; show an INVALID example.
- **Risks:** Agent behaviour variability; hand-off limits (A-04). **Effort:** ~25 h.

## Phase 3 - Roles, decision, audit (14-17 Dec, ~4 days)
- **Goal:** Humans decide; everything is recorded and role-protected.
- **Why here:** Needs a draft to record `draftEdited` and a score to snapshot.
- **Tickets:** T-023 to T-028 (T-028 cut first if late). **Do them in this order:** T-023, T-025, T-024, T-026, T-027, T-028.
- **Deliverables:** Roles, decision dialog, audit writer, transitions, audit tab, optional settings.
- **Exit criteria:** Decision creates one audit record with all fields; second decision rejected; Analyst blocked from Audit and Settings; issue status follows decision; Phase 3 security checks ticked.
- **Demo script:** As Priya edit the draft and Escalate with evidence; as Rahul open Audit and show the record including `draftEdited=true`.
- **Risks:** Group-scope lookup (OQ-06); status transition failures. **Effort:** ~22 h.

## **MVP LINE** - end of Phase 3 (17 Dec)
Everything in FR-001 to FR-014 and FR-017 works end to end on the dev site.

## Phase 4 - Evidence, hardening, submission (18-20 Dec, ~3 days)
- **Goal:** Measured results and a complete submission.
- **Why last:** Needs the whole system, but the submission is non-negotiable, so reserve the time.
- **Tickets:** T-029 to T-035.
- **Deliverables:** Evaluation tab, `docs/EVAL.md`, README with limitations, demo video, Devpost entry.
- **Exit criteria:** Evaluation page matches golden test; 30-draft review written; a11y and security reviews done; fresh-install works; entry submitted.
- **Demo script (2-3 min video):** (1) problem in 20 s; (2) J1 triage of a Low alert; (3) J2 Rovo investigation, edit, escalate; (4) J3 audit and evaluation; (5) limitations in 15 s.
- **Risks:** Video and form take longer than expected. **Effort:** ~14 h.
- **Cut rule:** If behind on 16 Dec, drop T-028 and T-031's extras, never T-033 to T-035.

## Post-MVP backlog
FR-018 (R4 rapid pass-through), FR-019 (maker-checker), FR-020 (CSV export), related-account analysis, multi-jurisdiction configuration, Jira Service Management intake, draft history, charts on the Evaluation tab.
