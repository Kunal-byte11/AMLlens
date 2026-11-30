# AGENTS.md — AML Lens

Same rules as CLAUDE.md. Read `07_RULES.md` first every session.

## Quick facts for a fresh agent context
- App name: AML Lens | Project key: AML | Forge env: development
- Language: JavaScript ES2022 modules, 2-space indent, semicolons, single quotes
- Test command: `node --experimental-vm-modules node_modules/jest/bin/jest.js`
- Lint command: `npm run lint`

## Boundaries
| Layer | May import | May NOT import |
|-------|-----------|----------------|
| `src/engine/` | Nothing from `@forge/*` | @forge/api, @forge/kvs, etc. |
| `src/validation/` | Nothing from `@forge/*` | Same |
| `src/resolvers/` | engine, validation, storage, auth, audit, errors, logger | frontend |
| `src/agent/` | engine, validation, storage, errors, logger | frontend, resolvers |
| `src/frontend/` | `@forge/react`, `@forge/bridge` only | Everything else |

## Never
- Log note text, customer names, or tokens
- Read `truth:*` keys outside `src/resolvers/evaluation.js`
- Export update or delete from `src/audit/writer.js`
- Return `customerName` or `isPlanted` from any agent action
- Add dependencies without asking

## Current test state
86 tests, 12 suites, all passing. Golden recall: 100% (seed 42).
