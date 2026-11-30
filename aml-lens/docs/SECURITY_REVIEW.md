# SECURITY_REVIEW.md — Security Review (T-032)

Reviewed: 2026-11-30 against `05_SECURITY.md` section 15 and `02_TRD.md` section 11.

---

## 1. Phase-by-phase checklist (`05_SECURITY.md` section 15)

| Phase | Check | Status | Evidence |
|-------|-------|--------|----------|
| 0 | `.gitignore` excludes `.env`, `node_modules` | PASS | `aml-lens/.gitignore` excludes `node_modules`, `.env`, `coverage` |
| 0 | No secrets committed in repo | PASS | Forge credentials managed via CLI; no tokens in source or manifest |
| 0 | No external egress declared in `manifest.yml` | PASS | `aml-lens/manifest.yml` has no `permissions.external` block (`Runs on Atlassian` eligible) |
| 1 | Role check on every resolver & action handler | PASS | `src/index.js` calls `requireRole()` first on all 8 resolvers and 2 Rovo action handlers (`test/index.test.js`) |
| 1 | Seeder is Admin-only | PASS | `seedAlerts` enforces `requireRole(context.accountId, 'Admin')` |
| 1 | No protected attributes in generator/data | PASS | `src/data/generator.js` verified by `test/data/generator.test.js` |
| 1 | Name/city invariance test passes | PASS | `test/engine/score.test.js` verifies changing `customerName`/`city` leaves score/band unchanged |
| 2 | Agent exposes only two actions | PASS | `manifest.yml` & `test/agent/guardrails.test.js` assert exact keys `aml-lens-get-alert-context` and `aml-lens-submit-draft-note` |
| 2 | `truth:*` & `customerName` never returned by agent/panel | PASS | `getAlertContext` strips `customerName` and `narration`; `truth:*` only read in `src/resolvers/evaluation.js` |
| 2 | Validator blocks fake `TXN-*` and `AML-POL-*` IDs | PASS | `src/validation/citations.js` (`100%` line coverage, `test/validation/citations.test.js`) |
| 3 | Append-only audit module (no update/delete exported) | PASS | `src/audit/writer.js` exports only `hashNote` and `writeAudit` (`test/audit/writer.test.js`) |
| 3 | Role tests cover every resolver | PASS | `test/index.test.js` and `test/auth/roles.test.js` |
| 3 | Duplicate decision rejected (`E_CONFLICT`) | PASS | `src/resolvers/decisions.js` checks existing `audit:{issueKey}:` records (`test/resolvers/decisions.test.js`) |
| 4 | Logs reviewed for PII / note text | PASS | `src/logger.js` logs structured `{ level, event, ... }` metadata only; never logs note text, customer names, or tokens |
| 4 | README states synthetic-only & limitations | PASS | `aml-lens/README.md` includes `Limitations` and `Responsible AI notes` |

---

## 2. Manifest scopes audit (`manifest.yml` vs `02_TRD.md` section 11)

Declared in `aml-lens/manifest.yml`:
- `read:jira-work` — read issue/transition state (`decisions.js`)
- `write:jira-work` — create seeded issues (`seed.js`) and transition status (`decisions.js`)
- `read:jira-user` — read user groups (`roles.js` via `/rest/api/3/user/groups` / `/rest/api/3/myself/groups`) and display name (`index.js`)
- `storage:app` — Forge KVS (`store.js`)
- `manage:jira-configuration` — added during initial Jira admin setup; kept for major-version compatibility in `development` (note: can be removed in a future major version if unused by Jira Admin page)

External egress: **None** (`permissions.external` absent).

---

## 3. Dependency vulnerability audit (`npm audit --omit=dev`)

Command: `npm audit --omit=dev` (run 2026-11-30)

Result: **14 transitive vulnerabilities (5 moderate, 9 high)**, **0 critical**, **0 direct vulnerabilities**:
- `prosemirror-view <1.42.3` (9 high, transitive via `@forge/react` -> `@atlaskit/forge-react-types` -> `@atlaskit/editor-json-transformer` / `@atlaskit/adf-schema`): paste-handling XSS in ProseMirror rich-text editor. AML Lens does **not** render `AdfRenderer` or `CommentEditor`; all UI inputs are plain text (`TextArea`, `Textfield`) rendered by UI Kit. Resolving via `npm audit fix --force` would downgrade `@forge/react` to `11.4.0`.
- `glob` / `minimatch` (5 moderate, transitive via `@forge/manifest` -> `@forge/api` / `@forge/bridge` / `@forge/kvs`): ReDoS / AbortSignal bypass in build-time/manifest utilities. Resolving via `npm audit fix --force` would downgrade `@forge/api` to `6.1.1`.

Decision: Documented and accepted for demo scope per `07_RULES.md` stack lock; no third-party or non-`@forge/*` runtime dependencies are present.
