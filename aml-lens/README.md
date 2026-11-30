# AML Lens

> **Code computes, AI explains, humans decide.**

A Forge app for Jira Cloud that helps bank AML analysts triage transaction-monitoring alerts.

**Built for Codegeist 2026** | Jurisdiction flavour: India (PMLA, RBI KYC, FIU-IND) | All data is synthetic.

---

## What it does

AML analysts review hundreds of alerts a day, and most are false positives. AML Lens:

1. **Scores each alert** with a deterministic rules engine (R1 near-threshold deposits, R2 velocity, R3 amount spike) — no AI involved in scoring.
2. **Explains the alert** with a Rovo agent that cites the bank's AML policy and lists what else to check — the AI never decides.
3. **Validates every citation** — if the agent invents a transaction ID or a policy clause, the validator catches it before the analyst sees it.
4. **Records every decision** in an append-only audit trail — who decided, when, what evidence they used, whether they edited the AI draft.

```
Jira issue → AML Lens panel → Rules engine scores → Rovo agent explains
                                                  → Analyst edits & decides
                                                  → Audit record written
```

## Architecture

```
aml-lens/
  manifest.yml               Forge manifest: panels, pages, agent, actions, resolver
  src/
    index.js                 Router: maps resolver/action names to handlers
    errors.js                Typed error classes (E_FORBIDDEN, E_NOT_FOUND, etc.)
    logger.js                Structured JSON logger (never logs PII or note text)
    engine/
      config.js              Thresholds, weights, bands, clause map — versioned
      rules/structuring.js   R1: near-threshold deposits
      rules/velocity.js      R2: transaction burst in 24h
      rules/spike.js         R3: amount spike vs customer's trailing median
      score.js               Combines rules into score, band, timeline
    validation/citations.js  Checks TXN-* and AML-POL-* IDs in draft notes
    data/
      generator.js           Deterministic synthetic alert generator (seed 42)
      seed.js                Jira issue creator + KVS writer (Admin only)
    storage/
      keys.js                KVS key patterns — single source of truth
      store.js               Thin KVS wrapper (mockable for tests)
    auth/roles.js            Maps Jira groups to Analyst/Manager/Admin roles
    audit/writer.js          Append-only audit record writer (no update/delete)
    resolvers/               One file per domain: alerts, decisions, audit, admin, evaluation
    agent/actions.js         Two Rovo actions: get-alert-context, submit-draft-note
    frontend/
      panel.jsx              S-1: score, band, rules, timeline, draft, decision button
      auditPage.jsx          S-3 Audit tab + S-4 Evaluation tab
      adminPage.jsx          S-5: seed data + settings editor
      components/
        Timeline.jsx         Evidence timeline table
        DraftNote.jsx        AI draft display, edit and save
        DecisionDialog.jsx   Decision modal with evidence checkboxes
```

**Principle: `engine/` and `validation/` import nothing from `@forge/*`. They are pure functions testable with plain Node.**

## Setup

### Prerequisites
- Node 22+
- Forge CLI 16+: `npm i -g @forge/cli@16.0.0`
- An Atlassian developer site with Rovo enabled

### Jira setup (manual, once)
1. Create a Jira project with key `AML` and statuses: New, Triage, Under Review, Escalated, Closed.
2. Create Jira groups: `aml-analysts`, `aml-managers`, `aml-admins`. Add test users.
3. Create a Confluence page "AML Transaction Monitoring Procedure (Synthetic)" containing the clause IDs: AML-POL-3.1, AML-POL-3.2, AML-POL-3.3, AML-POL-5.1, AML-POL-6.1.

### Install the app
```bash
forge login
npm install
forge deploy -e development
forge install --site YOUR_SITE.atlassian.net -e development -p jira
```

### Seed demo data
1. Open the AML Lens Admin page in Jira (Project settings → AML Lens Admin).
2. Click "Create 200 synthetic alerts" repeatedly until 200 alerts exist.

### Run tests
```bash
npm test
npm run lint
```

## Evaluation results (seed 42, synthetic data)

| Metric | Target | Result |
|--------|--------|--------|
| Recall on 60 planted alerts | ≥ 95% | Run `npm test` golden.test.js |
| Benign alerts banded Low | ≥ 40% of 140 benign | Run evaluation page |
| Planted alerts banded Low | 0 | Enforced by golden test |

## Limitations

- **All data is synthetic.** The generator creates fictional customers, transactions and patterns. No real customer data may be loaded.
- **Thresholds are illustrative.** The INR 1,00,000 threshold and rule parameters are demo values, not legal or regulatory guidance. The jurisdiction flavour (PMLA, FIU-IND) is for realism only.
- **Ground truth is self-generated.** The generator plants patterns and labels them. Evaluation metrics measure whether the rules catch what was planted — not real-world AML performance.
- **Not production-ready.** This app is a Codegeist hackathon demo. It has not been reviewed by compliance, legal or security professionals for real use.
- **AI quality varies.** The Rovo agent's drafts are validated for citation correctness, but their factual quality depends on the LLM. All drafts require human review.
- **Designed for 200 alerts.** KVS query limits are not stress-tested beyond the demo dataset.

## Responsible AI notes

- The AI explains; it never scores, never decides, never changes issue status.
- Every AI-produced item is labelled "AI draft" in the UI.
- The citation validator rejects drafts that invent transaction IDs or policy clauses.
- Adversarial narrations (prompt-injection attempts) are treated as plain text; the agent has no mechanism to act on them.
- No protected attributes (religion, race, gender, caste) appear anywhere in the data, rules or prompts.
- Reviewer names (real user data) are stored in audit records and never logged.

## Disclaimer

The AML, PMLA, RBI KYC and FIU-IND references in this project are illustrative only. This is not legal, compliance or regulatory advice. Verify with qualified professionals before any real-data use.
