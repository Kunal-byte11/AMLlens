# 01_PRD - Product Requirements

- **Purpose:** Defines what AML Lens does and why, with measurable success criteria.
- **Status:** Draft v1
- **Last updated:** 2026-11-30
- **Depends on:** 00_INDEX

## 1. Vision and problem
Bank compliance analysts review hundreds of transaction-monitoring alerts a day, and most are false positives. Each alert needs customer context, a check against internal AML procedure and a written justification. This is slow, inconsistent and hard to audit.

**AML Lens** prioritises alerts with transparent rules, explains each one with citations to the bank's own AML policy, drafts an investigation note for the analyst to edit, and records every human decision in an audit trail.

**Principle:** code computes, AI explains, humans decide. The AI never scores, never decides and never changes an alert's status.

## 2. Goals and success metrics
| ID | Goal | Target | How measured |
|----|------|--------|--------------|
| M-1 | Rules catch planted suspicious patterns | Recall >= 95% of 60 planted alerts | Evaluation page (S-4) vs hidden ground truth. Regression test, not proof of real-world performance |
| M-2 | Rules shrink the review queue safely | >= 40% of benign alerts banded Low, with 0 planted alerts banded Low | Evaluation page |
| M-3 | AI drafts never cite non-existent evidence | 100% of saved drafts have all transaction IDs and clause IDs valid. Raw agent error rate reported separately | Validator tests plus a 30-alert draft review (T-030) |
| M-4 | Fast, structured review | Median <= 3 min from opening an alert to a recorded decision, over 10 timed demo runs | Self-timed, noted in `docs/EVAL.md` |
| M-5 | Complete accountability | 100% of decisions have all required audit fields (FR-012) | Automated test plus audit view |

## 3. Non-goals
- No real customer data. No integration with real core-banking or monitoring systems.
- No automated approve, reject, escalate or close. No STR filing to a regulator.
- No machine-learning risk model. No network or related-account analysis.
- No protected characteristics (religion, race, gender, caste, etc.) in data, rules or prompts.
- Not production-ready. Not legal or compliance advice.

## 4. Personas
| Persona | Role | Goals | Pain points |
|---------|------|-------|-------------|
| **Priya Nair**, AML Analyst | Analyst | Clear each alert fast, defensibly | Pulling context from many places, writing notes from scratch, unsure which policy applies |
| **Rahul Menon**, Compliance Manager | Manager | Confidence that decisions are consistent and auditable | Cannot see why an analyst decided what they did; no view of tool quality |
| **Dev Kapoor**, Platform Admin | Admin | Set up demo data and thresholds safely | Config changes with no record; seeding that duplicates data |

## 5. Top user journeys
**J1 - Triage an alert (Priya)**
1. Opens Jira queue of AML alerts, sees an issue.
2. Opens the AML Lens panel: score, band, triggered rules with policy clauses.
3. Reads the evidence timeline.
4. Judges it Low and records "Close - no suspicion" with a reason.

**J2 - Rovo-assisted investigation (Priya)**
1. Opens a Medium or High alert and its panel.
2. Asks the "AML Lens Investigator" Rovo agent to investigate that alert key.
3. Agent fetches context, explains why it was flagged, lists what else to check, and submits a draft note.
4. System validates every transaction ID and clause ID. Panel shows the draft with a validation badge.
5. Priya edits the draft, selects the evidence transactions she relied on, and chooses Escalate, Close, or Request info, with a reason.
6. Audit record is written. Issue moves to the matching status.

**J3 - Oversight (Rahul)**
1. Opens the AML Lens project page, Audit tab. Filters by decision or reviewer.
2. Inspects one record: who, when, evidence selected, score at the time, whether the AI draft was edited.
3. Opens the Evaluation tab and reads recall, queue reduction and draft-quality results.

## 6. Functional requirements
| ID | Description | Priority | Persona |
|----|-------------|----------|---------|
| FR-001 | Admin can seed 200 synthetic alerts as Jira issues (idempotent, in batches) | Must | Admin |
| FR-002 | Jira issue panel "AML Lens" shows the assessment for an alert issue | Must | Analyst |
| FR-003 | Rule R1: >= 3 cash deposits in 7 days, each between 90% and <100% of the reporting threshold | Must | Analyst |
| FR-004 | Rule R2: >= 10 transactions within any rolling 24 hours | Must | Analyst |
| FR-005 | Rule R3: a transaction >= 5x the customer's trailing 90-day median amount and >= INR 50,000 | Must | Analyst |
| FR-006 | Risk score 0-100 and band (Low / Medium / High), listing each triggered rule with its policy clause and parameters | Must | Analyst |
| FR-007 | Evidence timeline table: date, transaction, observation, rule flag | Must | Analyst |
| FR-008 | Rovo agent explains why the alert was flagged using alert context and the AML policy, and lists additional checks | Must | Analyst |
| FR-009 | Agent submits a draft investigation note, stored per alert and shown in the panel | Must | Analyst |
| FR-010 | Citation validator rejects or flags drafts citing unknown transaction IDs or clause IDs | Must | Analyst |
| FR-011 | Analyst edits the draft and records a decision (Escalate / Close / Request info) with evidence selection and reason | Must | Analyst |
| FR-012 | Append-only audit record per decision: reviewer, timestamp, decision, reason, evidence IDs, score and rules version, draft-edited flag, draft hash | Must | Manager |
| FR-013 | Role-based access for Analyst, Manager, Admin (see 05_SECURITY) | Must | All |
| FR-014 | Evaluation page: recall, queue reduction, per-rule counts vs ground truth | Must | Manager |
| FR-015 | Thresholds and weights configurable, versioned, and changes audited | Should | Admin |
| FR-016 | Issue transitions to Under Review / Escalated / Closed on decision | Should | Analyst |
| FR-017 | Audit view with filters by decision, reviewer and date | Must | Manager |
| FR-018 | Rule R4 rapid pass-through (credits followed by near-equal debits within 48h) | Could | Analyst |
| FR-019 | Maker-checker: Manager approval required before Escalate takes effect | Could | Manager |
| FR-020 | Export audit trail as CSV | Could | Manager |

## 7. Non-functional requirements
| ID | Requirement | Measure |
|----|-------------|---------|
| NFR-001 | Panel renders assessment for an alert with <= 200 transactions | p95 <= 2 s on the dev site |
| NFR-002 | Rules engine is deterministic | Same input gives identical output in 100 repeated runs (property test) |
| NFR-003 | Audit records are append-only | No code path updates or deletes `audit:*` keys (test plus code review) |
| NFR-004 | No protected attributes; non-risk attributes do not affect score | Invariance test: changing customer name and city leaves score unchanged |
| NFR-005 | Least-privilege Forge scopes | Scope list in 02_TRD matches `manifest.yml` exactly |
| NFR-006 | Test coverage | >= 90% on `src/engine` and `src/validation`; >= 70% overall |
| NFR-007 | Keyboard operability | Every action reachable by keyboard on the dev site (manual checklist, T-031) |
| NFR-008 | Data stays on Atlassian | `manifest.yml` declares no external egress |
| NFR-009 | AI cannot decide | The agent has no action that writes a decision or changes status (test) |
| NFR-010 | Synthetic data only | Generator is the only data source; seeded issues labelled `synthetic` |

## 8. User stories with acceptance criteria (Musts)
| FR | Story | Acceptance criteria (summary; full G/W/T in 06_TICKETS) |
|----|-------|---------------------------------|
| 001 | As an Admin I want to seed demo alerts so that I can demo without real data | Running seed twice creates 200 issues, not 400 |
| 002 | As an Analyst I want a panel on the alert so that I need not leave Jira | Panel visible on AML issues, hidden elsewhere |
| 003-005 | As an Analyst I want transparent rules so that I can see why something was flagged | Each rule fires on its planted fixtures and stays silent on near-miss fixtures |
| 006 | As an Analyst I want a score with reasons so that I can prioritise | Score equals sum of triggered weights, capped at 100; band thresholds exact |
| 007 | As an Analyst I want a timeline so that I can see what happened | Flagged transactions highlighted with the rule name |
| 008 | As an Analyst I want a plain-language explanation so that I understand the alert fast | Agent response names triggered rules and at least one policy clause |
| 009 | As an Analyst I want a draft note so that I do not start from a blank page | Draft appears in panel within 60 s of the agent finishing |
| 010 | As an Analyst I want citations verified so that I can trust the draft | Draft citing `TXN-999999` is saved with status INVALID and listed errors |
| 011 | As an Analyst I want to record my decision so that the outcome is captured | Cannot submit without decision, reason (>= 20 chars) and at least one evidence item for Escalate |
| 012 | As a Manager I want an audit trail so that decisions are accountable | Every decision yields one record with all fields |
| 013 | As a Manager I want role control so that only the right people act | Analyst cannot open Settings; non-members see no decision form |
| 014 | As a Manager I want measured quality so that I can judge the tool | Evaluation page shows M-1 and M-2 with counts |
| 017 | As a Manager I want to filter the audit trail so that I can inspect decisions | Filter by decision narrows the list correctly |

## 9. MVP scope vs later
- **MVP (Phases 0-3):** FR-001 to FR-014, FR-017, plus Should items FR-015 and FR-016 if time allows.
- **Submission-critical (Phase 4):** evaluation evidence, README, demo video, Devpost form.
- **Later:** FR-018, FR-019, FR-020, related-account analysis, multi-jurisdiction config, Jira Service Management intake.

## 10. Risks, assumptions, open questions
| Risk | Impact | Mitigation |
|------|--------|-----------|
| Rovo agent cannot hand a draft to the panel (A-04, OQ-03) | High | Spike T-005 first; fallback T-022 paste-draft path |
| Metrics look trivially perfect because data is self-generated | Medium | Include hard negatives and near-misses; state the limitation in README |
| 20-day window | High | Phase gates; Could items are cut first |
| Prompt injection through transaction narration | Medium | Treat narration as untrusted; validator; adversarial tests (T-021) |

Assumptions and open questions: see 00_INDEX sections 5 and 6.
