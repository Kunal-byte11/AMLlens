# 02_TRD - Technical Requirements

- **Purpose:** Defines the stack, technical requirements, budgets, environments, testing and folder structure.
- **Status:** Draft v1
- **Last updated:** 2026-11-30
- **Depends on:** 01_PRD

## 1. Tech stack
All versions are **[VERIFY]**: check the npm registry or Forge docs before pinning. Never copy a version from this table without verifying it.

| Layer | Choice | Why | Alternative rejected |
|-------|--------|-----|----------------------|
| Platform | Atlassian Forge on Jira Cloud | Required by Codegeist; runs on Atlassian | Connect app: legacy and needs hosting |
| Language / runtime | JavaScript ES2022, Forge runtime `nodejs22.x` [VERIFY] | Builder's chosen language | TypeScript: extra setup time |
| UI | UI Kit via `@forge/react` | Fast, native look, accessible by default | Custom UI (React app): slower, more to secure |
| Backend functions | `@forge/resolver` | Standard resolver pattern for UI Kit | Raw handlers: more boilerplate |
| Jira API | `@forge/api` (`requestJira`) | Create issues, transition status, read groups | External REST with tokens: breaks "Runs on Atlassian" |
| Storage | `@forge/kvs` [VERIFY name and API] | Hosted, no egress | External database: egress, cost, review burden |
| AI | `rovo:agent` and `action` modules | Codegeist focus; agent reasons over context | Direct third-party LLM API: data egress, key management |
| UI runtime | `react` (peer dependency of UI Kit; version per Forge docs) [VERIFY] | Required by `@forge/react` | None |
| Tests | `jest` | Pure-JS engine is easy to test | Vitest: no advantage here |
| Lint / format | `eslint`, `prettier` | Consistency | None |
| Forge CLI | `@forge/cli` (dev tool) | Deploy, install, tunnel, logs | None |
| CI | GitHub Actions | Free, familiar | None |

## 2. Technical requirements
| ID | Requirement | Maps to |
|----|-------------|---------|
| TR-001 | Rules engine is pure functions in `src/engine`: input is plain data, output is plain data, no I/O | FR-003-006, NFR-002 |
| TR-002 | Config object holds thresholds, weights, band cut-offs, rule-to-clause map, and a `version` string | FR-006, FR-015 |
| TR-003 | Synthetic generator is deterministic from a numeric seed | FR-001, FR-014 |
| TR-004 | Seeding creates issues in batches of 10 per resolver call, with an idempotency key `alertId` stored in `meta:seed` | FR-001 |
| TR-005 | Ground-truth labels stored under `truth:*`, readable only by the evaluation resolver. No agent action or panel resolver may return them | FR-014, NFR-009 |
| TR-006 | Agent exposes exactly two actions: `get-alert-context` (read) and `submit-draft-note` (write draft only) | FR-008, FR-009, NFR-009 |
| TR-007 | `src/validation/citations.js` extracts `TXN-\d{6}` and `AML-POL-\d+\.\d+` tokens from a note and checks them against the alert and the known clause list | FR-010 |
| TR-008 | Every resolver checks the caller's role via `src/auth/roles.js` before doing work | FR-013 |
| TR-009 | Audit writer only calls `kvs.set` on new unique keys. No update or delete function is exported | FR-012, NFR-003 |
| TR-010 | Decision handler writes the audit record first, then transitions the issue. If the transition fails, the audit record stays and the UI shows a warning | FR-011, FR-016 |
| TR-011 | Draft hash is SHA-256 of the normalised note text, computed with Node `crypto` | FR-012 |
| TR-012 | All errors are typed (`src/errors.js`) with codes from 04_ARCHITECTURE section 6 | All |

## 3. Performance budgets
| Item | Budget |
|------|--------|
| Panel `getAssessment` resolver | p95 <= 2 s (NFR-001) |
| Engine run on 200 transactions | <= 50 ms in unit benchmark |
| Seed batch (10 issues) | <= 20 s per call [VERIFY function timeout, spike T-005] |
| Audit list page (50 records) | <= 2 s |
| Evaluation run over 200 alerts | <= 15 s, else paginate |

## 4. Environments
| Env | Use |
|-----|-----|
| Local | `forge tunnel` for UI and resolver iteration, Jest for the engine |
| Development | Forge `development` environment installed on the 90-day dev site |
| Staging | Not used (solo, short timeline) |
| Production | Forge `production` deployment for the final submission install [VERIFY what Codegeist requires, OQ-05] |

## 5. Third-party services
None. No external egress (NFR-008). Rovo usage limits and cost on the dev site: [VERIFY]; free during the 90-day dev-site window (A-12).

## 6. Deployment and CI/CD
- Manual `forge deploy -e development` and `forge install --upgrade` during development.
- GitHub Actions on every push: `npm ci`, `npm run lint`, `npm test`. No automatic deploy.
- Production deploy is manual, once, in T-035.

## 7. Testing strategy
| Level | Tool | Target |
|-------|------|--------|
| Unit | Jest | Engine, validator, generator, roles, audit writer: >= 90% (NFR-006) |
| Property / invariance | Jest | Determinism (NFR-002), name/city invariance (NFR-004) |
| Golden / ground truth | Jest plus Evaluation page | Recall and queue reduction (M-1, M-2) |
| Adversarial | Jest | Prompt-injection narrations, fake IDs in drafts (T-021) |
| Manual | Checklists | Accessibility (T-031), security (T-032), demo script |

## 8. Observability
- Logs: `console.log` of one-line JSON `{level, event, issueKey?, role?, code?}`. Never log note text, names or tokens.
- View logs with `forge logs -e development`.
- Metrics and errors: Forge developer console invocation metrics [VERIFY]. No third-party error tracker.

## 9. Folder structure
```
aml-lens/
  CLAUDE.md
  AGENTS.md
  manifest.yml
  package.json
  .eslintrc.json
  .prettierrc
  .github/workflows/ci.yml
  docs/                      (this pack, plus SPIKE.md, EVAL.md, CHANGELOG.md)
  src/
    index.js                 (exports resolver and action handlers)
    errors.js
    logger.js
    engine/
      config.js
      rules/structuring.js   (R1)
      rules/velocity.js      (R2)
      rules/spike.js         (R3)
      score.js
    validation/citations.js
    data/generator.js
    data/seed.js
    storage/keys.js
    storage/store.js
    auth/roles.js
    audit/writer.js
    resolvers/ (alerts.js, decisions.js, audit.js, admin.js, evaluation.js)
    agent/ (actions.js, prompt.md)
    frontend/ (panel.jsx, auditPage.jsx, adminPage.jsx, components/)
  test/ (engine, validation, data, auth, audit, agent)
```

## 10. Environment variable names (no values)
| Name | Where | Purpose |
|------|-------|---------|
| `FORGE_EMAIL` | GitHub secret / local shell | Forge CLI login in automation (not used by CI in MVP) |
| `FORGE_API_TOKEN` | GitHub secret / local shell | Forge CLI token (not used by CI in MVP) |
| `AML_LENS_LOG_LEVEL` | Forge app variable | `info` or `debug` |

## 11. Forge scopes (must match `manifest.yml`)
`read:jira-work`, `write:jira-work`, `read:jira-user`, `storage:app`, plus the group-read scope found in spike T-005 [VERIFY, OQ-06]. No others without approval.

## 12. Technical risks
| Risk | Mitigation |
|------|-----------|
| Rovo agent cannot write the draft via an action | Spike T-005; fallback T-022 |
| KVS value size or query limits hit | Keep one alert per key (~30 KB); verify in T-005 |
| Function timeout during seeding | Batch of 10; resumable via `meta:seed` |
| UI Kit lacks a needed component | Use ModalDialog/DynamicTable/Tabs equivalents; no Custom UI without approval |
| Dev site expires | 90 days from provisioning (A-12); submit by 20 Dec |

## 13. Decision log
| # | Decision | Options | Choice | Consequence |
|---|----------|---------|--------|-------------|
| D-1 | Where scoring runs | LLM / code | Code | Deterministic, testable, explainable |
| D-2 | Where AI output goes | Free text / validated | Validated draft only | A draft with bad citations is stored as INVALID and cannot be used as final |
| D-3 | Data store | External DB / KVS | KVS | No egress; limited querying |
| D-4 | Ground truth location | With alert / separate key | Separate `truth:*` | Agent and panel can never leak the label |
| D-5 | Role source | Custom table / Jira groups | Jira groups | Less code; depends on group scope (OQ-06) |
| D-6 | Audit design | Mutable / append-only | Append-only | Corrections are new records |
