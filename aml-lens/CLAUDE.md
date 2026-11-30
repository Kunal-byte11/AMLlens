# CLAUDE.md — AML Lens coding context

Read this file and `07_RULES.md` at the start of every session.

## What this app is
A Forge app for Jira Cloud. Code computes risk scores, a Rovo AI agent explains alerts and drafts notes, humans decide. All data is synthetic. Built for Codegeist 2026.

## Stack
- Platform: Atlassian Forge, `nodejs22.x`
- Language: plain JavaScript ES2022, `"type": "module"` in package.json
- UI: Forge UI Kit (`@forge/react`) — no custom CSS, no HTML
- Storage: `@forge/kvs`
- AI: `rovo:agent` + `action` modules
- Tests: Jest 30 with `--experimental-vm-modules`

## Repo layout
```
src/
  index.js              resolver/action router — all Forge entry points
  errors.js             typed AppError subclasses
  logger.js             structured JSON logger (never log PII or note text)
  engine/               pure functions — no @forge/* imports allowed here
  validation/           pure functions — no @forge/* imports allowed here
  storage/              KVS wrapper (store.js) + key builders (keys.js)
  auth/roles.js         Jira groups → role; requireRole() guard
  audit/writer.js       append-only audit records; no update/delete exported
  data/                 deterministic generator + KVS/Jira seeder
  resolvers/            one file per domain
  agent/actions.js      exactly two Rovo actions
  frontend/             UI Kit React components
test/                   mirrors src/; mocks @forge/* with jest.unstable_mockModule
```

## Run tests
```bash
node --experimental-vm-modules node_modules/jest/bin/jest.js
```

## Key invariants (enforced by tests)
- Golden test: recall >= 95%, 0 planted alerts in Low band (seed 42)
- `audit/writer.js` exports no update or delete function
- Agent actions never return `truth:*` data or `customerName`
- Citation validator rejects fake TXN-* or AML-POL-* IDs

## Rules before touching code
1. Read `07_RULES.md` — it overrides everything here
2. Work one ticket at a time from `06_TICKETS.md`
3. Run `npm test` and `npm run lint` before marking done
4. Ask before adding any dependency or new Forge scope

## [VERIFY] items still open
- KVS query API exact syntax (`kvs.query().where(...)`) — see docs/SPIKE.md
- Group membership Forge scope — see docs/SPIKE.md OQ-06
- Whether Rovo agent action receives `context.accountId` — confirmed YES per action docs
- `forge lint` on the manifest (run after `forge login`)
