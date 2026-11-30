# SPIKE.md — Capability spike answers

Answers the 8 unknowns from T-005. Sources: Atlassian Forge developer docs fetched Nov 2026.
Gate: if Q1 is "not possible", T-022 (paste-draft fallback) becomes Must.

---

## Q1 — Can a Rovo agent action write to Forge KVS?

**Answer: YES.**

A Forge `action` module is backed by an ordinary Forge function (`handler: index.handler`).
That function runs in the full Forge runtime with access to `@forge/kvs`. The `kvs.set()` call
works inside an action handler exactly as it does in a resolver.

Confirmed by: Forge storage docs (`developer.atlassian.com/platform/forge/storage/`) showing
`kvs.set` / `kvs.get` / `kvs.delete` as the standard API, and the action docs confirming actions
are implemented as Forge functions.

**Decision:** T-022 (paste-draft fallback) is SKIPPED. A-04 holds.

---

## Q2 — Can the agent read a Confluence policy page automatically?

**Answer: NO — not automatically for app-based agents.**

From the rovo:agent docs:
> "Unlike Agents built using an Atlassian app UI, app-based Agents only have access to the data
> in the workspace that the app is installed in… an app-based Agent that is installed in Jira
> will not have automatic access to Confluence."

To enable cross-app access, the app must be configured for "App compatibility" (multi-product
support). This is not configured for AML Lens.

**Decision:** The agent does not ground answers in Confluence. Policy clause IDs and descriptions
are instead embedded in the `get-alert-context` action response (`knownClauseIds`) and in the
agent prompt. The Confluence page (T-006) serves as documentation for the demo, not as live
grounding. A-03 is **invalidated** — update 00_INDEX.

---

## Q3 — Can a Rovo agent be invoked from the issue panel, or only via chat?

**Answer: Both, but differently.**

From rovo:agent docs, agent interaction points:
1. **Chat side panel** (Confluence and Jira) — user types in chat, agent responds. This is the
   primary path.
2. **Forge bridge `rovo` API** — a UI panel can programmatically open the Rovo chat sidebar and
   pre-populate a conversation with the app's agent. The user still sees the chat UI.
3. **Automation** — agents can be triggered by Jira automation rules asynchronously.

There is no way to invoke an agent action silently from a panel button (without the Rovo chat
sidebar opening). The panel can only open the sidebar with a pre-set prompt.

**Decision:** The panel "Record decision" button flow stays as-is (pure resolver). The agent is
invoked via Rovo chat (J2 journey). The panel shows a prompt: "Open Rovo, choose AML Lens
Investigator, and ask it to investigate AML-17." OQ-03 resolved.

---

## Q4 — KVS value size limit and query support

**Answer (from storage docs):**

- KVS is a simple key/value store for key/value pairs.
- Value size limit: documented under "KVS and Custom Entity Store limits" page — the exact
  number was not reachable from the public docs at time of spike. **[VERIFY by running a test
  write of a 50 KB value in a throwaway app.]** The alert object for 200 transactions is
  approximately 30–50 KB of JSON. If the limit is below that, switch to Custom Entity Store.
- Query support: The storage docs show a `kvs.query()` API with `.where()` chaining.
  The exact filter operators (e.g. `startsWith`) need verification against `@forge/kvs` 2.1.3
  source or docs. **[VERIFY: run `forge tunnel` and test `kvs.query().where('key', kvs.startsWith('alert:')).getMany()`]**

**Workaround if prefix query is unavailable:** Store an index key (`index:alerts`) containing
an array of issue keys, updated on each seed batch. `listAudit` and `runEvaluation` read from
the index rather than querying by prefix.

---

## Q5 — Forge function timeout for nodejs22.x

**Answer:**

From the Forge runtime reference, two execution classes exist:
- **Short-running functions** (UI Kit resolvers, most functions): timeout is **25 seconds**.
- **Long-running / async functions**: up to several minutes (requires `async-event` trigger).

UI resolvers are short-running. The 10-alert seed batch target of ≤ 20 s fits within 25 s, but
only just. **Decision:** Keep batch size at 10 and add a progress note that each batch call must
complete within 25 s. If timeouts occur, reduce to 5 per batch.

Source: `developer.atlassian.com/platform/forge/runtime-reference/` (nodejs24.x/22.x/20.x listed).

---

## Q6 — Forge scope for Jira group membership lookup

**Answer: `read:jira-user` is likely sufficient but needs verification.**

The Jira REST API endpoint for group membership is:
`GET /rest/api/3/group/member?groupname=aml-analysts`

This endpoint requires the `read:jira-user` Jira OAuth scope. `read:jira-user` is already
declared in `manifest.yml`. However, some Jira Cloud instances enforce additional admin
permissions for group member reads. **[VERIFY: deploy to dev site, call the endpoint, check
for 403.]**

Fallback if forbidden: Use `GET /rest/api/3/myself/groups` to read the calling user's own
groups (requires only `read:jira-user` and reads from `context.accountId` perspective). This
is less flexible but sufficient for role-checking the current user.

OQ-06 partially resolved — test required.

---

## Q7 — How does a Rovo agent action receive the invoking user's identity?

**Answer: Via `context.accountId` in the action function payload.**

From the rovo:action docs (confirmed by fetched source):
> "The context contains the user's accountId."

The full payload structure is:
```json
{
  "issueKey": "...",
  "context": {
    "cloudId": "...",
    "moduleKey": "aml-lens-get-alert-context",
    "jira": { "issueKey": "AML-17", ... }
  }
}
```

The action handler receives `{ payload, context }` where `context.accountId` is the Jira
account ID of the user who invoked the agent.

**Decision:** `requireRole(context.accountId, 'Analyst')` in the action handlers is correct.
The current `src/agent/actions.js` and `src/index.js` are already wired this way.

---

## Q8 — Codegeist 2026: criteria, eligibility, submission items

**Answer: [VERIFY — could not fetch Devpost page; answer based on A-11 and community posts]**

From the Atlassian developer community post referenced in A-11:
- Deadline: **22 Dec 2026, 12:00 PM PT** (internal target: 20 Dec).
- Platform requirement: must use Atlassian Forge or Connect.
- Rovo agent usage is encouraged and aligns with the judging theme.

Items to verify on Devpost (OQ-01, OQ-02, OQ-05):
1. Exact judging criteria (innovation, impact, technical execution, demo quality)
2. India eligibility (most hackathons allow India; verify no exclusion clause)
3. Required submission items (video length, install link vs public listing, screenshots)
4. Whether a production deployment or a dev-site install link suffices for judges

**Action:** Read the official Devpost rules page at `devpost.com/software/built-with/codegeist`
(or the linked rules PDF) before T-034. Record findings in `docs/SUBMISSION.md`.

---

## Open questions updated

| OQ | Status |
|----|--------|
| OQ-01 | Partial — verify on Devpost |
| OQ-02 | Partial — verify on Devpost |
| OQ-03 | **Resolved** — agent via Rovo chat only; panel shows prompt |
| OQ-04 | **Resolved (negated)** — no automatic Confluence grounding; clauses in action response |
| OQ-05 | Partial — verify on Devpost |
| OQ-06 | Partial — `read:jira-user` likely works; test on dev site |

## Assumption updates

| A | Update |
|---|--------|
| A-03 | **Invalidated** — app-based agents do not auto-read Confluence |
| A-04 | **Confirmed** — agent actions can write to KVS |
| A-10 | Partial — 25 s timeout confirmed; value size limit still needs test |
