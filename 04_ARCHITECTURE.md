# 04_ARCHITECTURE - System Architecture and Data Model

- **Purpose:** Components, storage schema, function contracts, sequence diagrams, limits and failure modes.
- **Status:** Draft v1
- **Last updated:** 2026-11-30
- **Depends on:** 01_PRD, 02_TRD, 03_UIUX

There is no separate server. The "backend" is Forge functions (resolvers and Rovo actions) plus Forge KVS. Contracts below are **function contracts**, not HTTP endpoints.

## 1. Overview
```mermaid
flowchart LR
  subgraph Jira Cloud
    Issue[AML issue]
    Panel[S-1 panel / S-2 dialog]
    Pages[S-3, S-4, S-5 pages]
  end
  subgraph Forge app
    Res[Resolvers]
    Eng[Rules engine]
    Val[Citation validator]
    Aud[Audit writer]
    Act[Agent actions]
    KVS[(Forge KVS)]
  end
  Agent[Rovo agent: AML Lens Investigator]
  Conf[Confluence: AML policy page]
  Panel --> Res
  Pages --> Res
  Res --> Eng
  Res --> Aud
  Res --> KVS
  Res -->|requestJira| Issue
  Agent --> Act
  Act --> Eng
  Act --> Val
  Act --> KVS
  Agent -. reads policy .-> Conf
```

## 2. Components
| Component | Responsibility | Must NOT |
|-----------|---------------|----------|
| Rules engine (`src/engine`) | Pure scoring and flags from config plus transactions | Do I/O, call AI, read ground truth |
| Citation validator | Check cited IDs against alert and clause list | Edit the note |
| Resolvers | Auth, orchestration, KVS and Jira calls for the UI | Contain scoring logic |
| Agent actions | `get-alert-context`, `submit-draft-note` | Return `truth:*`; write decisions; change status |
| Audit writer | Create immutable audit records | Update or delete |
| Roles module | Map Jira groups to Analyst / Manager / Admin | Cache beyond one invocation |
| Generator and seeder | Create synthetic data and Jira issues | Run outside Admin role |
| Rovo agent | Explain and draft in natural language | Score, decide, or invent evidence |

## 3. Data model
KVS keys (values are JSON). Size limits [VERIFY, T-005].

| Key pattern | Value fields | Written by | Notes |
|-------------|-------------|-----------|-------|
| `alert:{issueKey}` | `alertId`, `issueKey`, `customerRef`, `customerName`, `city`, `triggerReason`, `createdAt`, `transactions[]` | Seeder | Max ~200 transactions |
| `truth:{alertId}` | `isPlanted` (bool), `pattern` (`R1`/`R2`/`R3`/`NONE`/`HARD_NEGATIVE`) | Seeder | Only evaluation resolver may read |
| `assessment:{issueKey}` | Not stored. Computed on demand (deterministic) | - | Avoids stale scores |
| `draft:{issueKey}` | `text`, `draftHash`, `submittedAt`, `validation` (`status` VALID/INVALID, `errors[]`), `rulesVersion` | `submit-draft-note` | Overwritten by a newer draft; history not kept |
| `audit:{issueKey}:{timestampMs}:{rand6}` | See audit record below | Audit writer | Append-only |
| `config:current` | `version`, thresholds, weights, bands, `clauseMap` | Seeder / Admin | |
| `config:v{n}` | Snapshot of each config version | Admin update | Append-only |
| `meta:seed` | `seededAlertIds[]`, `lastBatchAt` | Seeder | Idempotency |

**Transaction object:** `txnId` (`TXN-000123`), `date` (ISO 8601), `type` (`CASH_DEPOSIT`, `CASH_WITHDRAWAL`, `TRANSFER_IN`, `TRANSFER_OUT`), `amountInr` (integer >= 1), `narration` (string <= 120 chars, **untrusted**), `counterpartyRef` (string).

**Audit record:** `issueKey`, `alertId`, `reviewerAccountId`, `reviewerName`, `decidedAt` (ISO), `decision` (`ESCALATE` / `CLOSE` / `REQUEST_INFO`), `reason` (>= 20 chars), `evidenceTxnIds[]`, `riskScore`, `riskBand`, `rulesVersion`, `draftPresent` (bool), `draftHash` (or null), `finalNoteHash` (or null), `draftEdited` (bool), `statusTransition` (`OK` / `FAILED` / `SKIPPED`).

Protected attributes (religion, race, gender, caste, etc.) are not stored anywhere.

```mermaid
erDiagram
  ALERT ||--o{ TRANSACTION : contains
  ALERT ||--|| TRUTH : "labelled by"
  ALERT ||--o| DRAFT : "has latest"
  ALERT ||--o{ AUDIT_RECORD : "decided in"
  CONFIG ||--o{ AUDIT_RECORD : "version referenced by"
  ALERT { string issueKey PK  string alertId  string customerRef }
  TRANSACTION { string txnId PK  string type  int amountInr }
  TRUTH { string alertId PK  bool isPlanted  string pattern }
  DRAFT { string issueKey PK  string draftHash  string status }
  AUDIT_RECORD { string key PK  string decision  string reviewerAccountId }
  CONFIG { string version PK }
```

## 4. Default configuration (illustrative; A-06)
| Parameter | Default |
|-----------|---------|
| `reportingThresholdInr` | 100000 |
| R1 band / count / window | 90% to <100% of threshold / >= 3 / 7 days, type `CASH_DEPOSIT` |
| R2 count / window | >= 10 / rolling 24 h, any type |
| R3 multiple / minimum / lookback | 5x / INR 50,000 / 90 days of that customer's transactions (median) |
| Weights | R1 40, R2 25, R3 30 (sum capped at 100) |
| Bands | Low 0-29, Medium 30-59, High 60-100 |
| `clauseMap` | R1 -> AML-POL-3.1, R2 -> AML-POL-3.2, R3 -> AML-POL-3.3. Also known: AML-POL-5.1 (escalation), AML-POL-6.1 (record keeping) |

## 5. Function contracts
All resolvers take `{ payload, context }`. Role = minimum role required. Roles: Analyst, Manager, Admin (Admin implies Manager implies Analyst for read; see 05_SECURITY).

| Resolver | Role | Request | Response | Errors |
|----------|------|---------|----------|--------|
| `getAssessment` | Analyst | `{issueKey}` | `{score, band, rulesVersion, triggered[{rule, clauseId, params, txnIds[]}], timeline[{txnId, date, amountInr, observation, flagRules[]}], draft?, decisionSummary?}` | E_FORBIDDEN, E_NOT_FOUND |
| `saveEditedNote` | Analyst | `{issueKey, text}` | `{draftHash, validation}` | E_FORBIDDEN, E_NOT_FOUND, E_VALIDATION |
| `recordDecision` | Analyst | `{issueKey, decision, reason, evidenceTxnIds[], finalNote?}` | `{auditKey, statusTransition}` | E_FORBIDDEN, E_NOT_FOUND, E_VALIDATION, E_CONFLICT (already decided) |
| `listAudit` | Manager | `{decision?, reviewer?, from?, to?, cursor?}` | `{records[], nextCursor?}` | E_FORBIDDEN |
| `runEvaluation` | Manager | `{}` | `{recall, plantedTotal, plantedCaught, benignTotal, benignLow, plantedLow, perRule[]}` | E_FORBIDDEN, E_INTERNAL |
| `seedAlerts` | Admin | `{batchSize<=10}` | `{created, total, done}` | E_FORBIDDEN, E_INTERNAL |
| `getConfig` / `updateConfig` | Admin | `{}` / `{changes}` | config / `{version}` | E_FORBIDDEN, E_VALIDATION |

**Agent actions**
| Action | Request | Response | Errors |
|--------|---------|----------|--------|
| `get-alert-context` | `{issueKey}` | `{alertId, customerRef, score, band, triggered[], transactions[], knownClauseIds[]}` (never `truth`, never customer name) | E_NOT_FOUND |
| `submit-draft-note` | `{issueKey, noteText}` | `{status: VALID or INVALID, errors[]}` | E_NOT_FOUND, E_VALIDATION |

**Error codes:** `E_FORBIDDEN`, `E_NOT_FOUND`, `E_VALIDATION`, `E_CONFLICT`, `E_INTERNAL`. User messages never include stack traces.

## 6. Sequence diagrams
**J1 - Triage and close**
```mermaid
sequenceDiagram
  actor Analyst
  participant Panel
  participant Res as Resolvers
  participant Eng as Engine
  participant KVS
  Analyst->>Panel: Open AML issue
  Panel->>Res: getAssessment(issueKey)
  Res->>KVS: get alert and config
  Res->>Eng: score(alert, config)
  Eng-->>Res: score, triggered, timeline
  Res-->>Panel: assessment
  Analyst->>Panel: Record decision (Close)
  Panel->>Res: recordDecision
  Res->>KVS: set audit key
  Res->>Res: transition issue (requestJira)
  Res-->>Panel: ok
```

**J2 - Rovo-assisted draft**
```mermaid
sequenceDiagram
  actor Analyst
  participant Agent as Rovo agent
  participant Act as Actions
  participant Val as Validator
  participant KVS
  Analyst->>Agent: Investigate AML-17
  Agent->>Act: get-alert-context(AML-17)
  Act->>KVS: read alert and config
  Act-->>Agent: facts, clause IDs
  Agent->>Agent: write explanation and draft note
  Agent->>Act: submit-draft-note(note)
  Act->>Val: check txn and clause IDs
  Val-->>Act: VALID or INVALID plus errors
  Act->>KVS: set draft
  Act-->>Agent: status
  Agent-->>Analyst: Summary and status
```

**J3 - Manager oversight**
```mermaid
sequenceDiagram
  actor Manager
  participant Page as Project page
  participant Res as Resolvers
  participant KVS
  Manager->>Page: Open Audit tab
  Page->>Res: listAudit(filters)
  Res->>Res: check role Manager
  Res->>KVS: query audit prefix
  Res-->>Page: records
  Manager->>Page: Open Evaluation tab, Run
  Page->>Res: runEvaluation
  Res->>KVS: read alerts and truth
  Res-->>Page: metrics
```

## 7. Other concerns
- **Caching:** none. Assessment is recomputed (cheap, deterministic).
- **Background jobs:** none. Seeding is UI-driven in batches.
- **File storage:** Not applicable - no files.
- **Integrations:** Jira REST via `requestJira` (create issue, transition, group lookup). Rovo and Confluence via the agent.
- **Scaling limits:** Designed for 200 alerts. KVS query and size limits to verify (T-005). Not designed for production volume.
- **Failure modes:** Agent unavailable -> analyst proceeds manually (panel still works). Draft INVALID -> stored with errors, banner shown. Transition fails -> audit saved, warning shown. Seed interrupted -> rerun resumes via `meta:seed`.
- **Retention:** Synthetic data. Audit records kept for the life of the dev site. Real deployment would need a retention policy [out of scope].
