# 00_INDEX - AML Lens Documentation Pack

- **Purpose:** Entry point. Reading order, ID conventions, glossary, all assumptions and open questions.
- **Status:** Draft v1
- **Last updated:** 2026-11-30
- **Depends on:** nothing

## 1. Product in one paragraph
**AML Lens** is a Forge app for Jira Cloud that helps bank anti-money-laundering (AML) analysts triage transaction-monitoring alerts. A deterministic rules engine (plain code) scores each alert and builds an evidence timeline. A Rovo agent explains the alert using the bank's AML policy and drafts an investigation note. A validator checks every transaction and policy reference in the draft. A human analyst decides, and every decision is written to an append-only audit trail. **Code computes, AI explains, humans decide.** All data is synthetic.

**Hard deadline:** Codegeist 2026 submission closes **22 Dec 2026, 12:00 PM PT** [ASSUMPTION A-11: verify on Devpost]. Internal target: submit by **20 Dec 2026**.

## 2. Files and reading order
| # | File | One-line purpose |
|---|------|------------------|
| 1 | `07_RULES.md` | Constitution for the AI coding agent. Read first, every session |
| 2 | `01_PRD.md` | What and why: problem, personas, requirements, metrics |
| 3 | `02_TRD.md` | How: stack, technical requirements, budgets, folder tree |
| 4 | `03_UIUX.md` | Every screen, component mapping, copy, accessibility |
| 5 | `04_ARCHITECTURE.md` | Components, data model, function contracts, sequence diagrams |
| 6 | `05_SECURITY.md` | Threat model, roles matrix, privacy, per-phase checklist |
| 7 | `06_TICKETS.md` | All tickets with acceptance criteria and traceability |
| 8 | `08_PHASES.md` | Phase plan, exit criteria, demo scripts, MVP line |
| 9 | `09_MASTER_PROMPT.md` | Paste-ready prompt for each coding session |

## 3. ID conventions
| Prefix | Meaning | Example |
|--------|---------|---------|
| FR | Functional requirement | FR-006 |
| NFR | Non-functional requirement | NFR-002 |
| TR | Technical requirement | TR-004 |
| T | Ticket | T-013 |
| M | Success metric | M-2 |
| S | Screen | S-1 |
| A / OQ | Assumption / open question | A-04, OQ-02 |
| R1-R3 | Monitoring rules | R1 = near-threshold deposits |
| AML-POL-x.y | Policy clause in the synthetic AML procedure | AML-POL-3.1 |

## 4. Glossary
| Term | Meaning |
|------|---------|
| AML | Anti-money laundering |
| Alert | A flag raised by a transaction-monitoring system that needs human review |
| STR | Suspicious Transaction Report filed with the financial intelligence unit (FIU-IND in India) |
| Structuring | Splitting cash deposits to stay under a reporting threshold |
| Velocity | Unusually many transactions in a short window |
| Forge | Atlassian's serverless app platform |
| UI Kit | Forge's built-in React component set (no custom CSS) |
| Rovo agent | An AI agent defined in a Forge app (`rovo:agent` module) that can call Forge actions |
| KVS | Forge Key-Value Store (`@forge/kvs`) |
| Ground truth | Hidden label saying whether a synthetic alert was planted as suspicious. Used only for evaluation |
| Citation | A transaction ID or policy clause ID referenced in an AI draft |

## 5. Assumptions (collected)
| ID | Assumption |
|----|-----------|
| A-01 | Solo builder; plain JavaScript (ES2022), not TypeScript |
| A-02 | Forge UI Kit (not Custom UI) for speed |
| A-03 | The Rovo agent can ground answers in a Confluence policy page through Rovo's own knowledge access |
| A-04 | A Rovo agent action can write to Forge KVS, so the draft reaches the issue panel. Fallback: T-022 |
| A-05 | Roles come from Jira groups: `aml-analysts`, `aml-managers`, `aml-admins` |
| A-06 | Thresholds are illustrative demo values, not legal guidance. Jurisdiction flavour: India (PMLA, RBI KYC, FIU-IND) |
| A-07 | Metric targets in 01_PRD are the author's own choices, not industry standards |
| A-08 | Jira project key `AML`, issue type Task, one issue per alert |
| A-09 | All library and runtime versions are [VERIFY] until checked against the registry |
| A-10 | Forge KVS size, query and function-timeout limits are [VERIFY] (spike T-005) |
| A-11 | Deadline 22 Dec 2026 12:00 PM PT per Atlassian developer-community post; verify on Devpost |
| A-12 | Dev-site Jira and Rovo access lasts 90 days from provisioning |

## 6. Open questions (collected)
| ID | Question | Resolved by |
|----|----------|-------------|
| OQ-01 | Codegeist 2026 judging criteria, categories and mandatory submission items | T-005, T-034 |
| OQ-02 | Am I eligible to enter from India? | T-005 (read the official rules) |
| OQ-03 | Can a Rovo agent be invoked from the issue panel, or only via chat? | T-005 |
| OQ-04 | Does the agent's Confluence grounding work for the dev-site policy page? | T-005, T-017 |
| OQ-05 | Do judges need a public listing, or just an install link and a test site? | T-034 |
| OQ-06 | Exact Forge scopes for group membership lookups | T-005, T-023 |
