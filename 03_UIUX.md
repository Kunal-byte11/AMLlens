# 03_UIUX - Design Document

- **Purpose:** Defines every screen, component, state, copy string and accessibility rule for the Forge UI Kit front end.
- **Status:** Draft v1
- **Last updated:** 2026-11-30
- **Depends on:** 01_PRD, 02_TRD

## 1. Design principles
1. **Evidence first.** Numbers and transactions come before AI prose.
2. **Say who did what.** Every AI-produced item is labelled "AI draft". Every rule result is labelled "Rule".
3. **Indicators, not accusations.** Copy says "indicator" and "requires review", never "guilty" or "criminal".
4. **Human in control.** Decision controls are always manual and visibly separate from AI content.
5. **Use the platform.** UI Kit enforces Atlassian look and tokens. No custom CSS.

## 2. Design tokens
**Not applicable for custom hex, type or spacing values:** UI Kit applies Atlassian design tokens automatically and does not accept custom CSS. We only choose semantic mappings:

| Meaning | UI Kit component / appearance |
|---------|-------------------------------|
| Band Low | `Lozenge` appearance `success` |
| Band Medium | `Lozenge` appearance `moved` |
| Band High | `Lozenge` appearance `removed` |
| Validation VALID | `Lozenge` `success` text "Citations verified" |
| Validation INVALID | `Lozenge` `removed` text "Citation errors" |
| AI label | `Lozenge` `new` text "AI draft" |
| Spacing | `Stack` / `Inline` with `space` prop values only |
| Motion | None custom. Platform default. `prefers-reduced-motion` is respected by the platform |

Breakpoints, shadows and radii: handled by the platform.

## 3. Component inventory (UI Kit) [VERIFY each name against current `@forge/react` exports]
| Component | Used for | States we handle |
|-----------|----------|------------------|
| `Heading`, `Text`, `Strong` | Structure and copy | n/a |
| `Lozenge` | Band, validation, AI label | n/a |
| `DynamicTable` | Evidence timeline, audit list, evaluation table | loading, empty, error |
| `Button` | Actions | default, disabled, loading (`isLoading`) |
| `Select`, `RadioGroup` | Decision, filters | default, error (`isInvalid`) |
| `TextArea` | Note, reason | default, error, disabled |
| `Checkbox` | Evidence selection | default, disabled |
| `ModalDialog` | Decision confirmation | open, closed |
| `SectionMessage` | Errors, warnings, info | info, warning, error |
| `Spinner` | Loading | n/a |
| `Tabs` | Audit / Evaluation / (Admin) | selected |
| `Stack`, `Inline`, `Box` | Layout | n/a |

Every component state in this table must have copy in section 5. Hover and focus are provided by the platform.

## 4. Sitemap and flows
```mermaid
flowchart LR
  JiraQueue[Jira queue: AML project] --> S1[S-1 AML Lens panel on issue]
  S1 --> S2[S-2 Decision dialog]
  S1 -. asks .-> Agent[Rovo agent chat]
  Agent -. saves draft .-> S1
  Proj[Jira project page: AML Lens] --> S3[S-3 Audit tab]
  Proj --> S4[S-4 Evaluation tab]
  Admin[Jira admin page: AML Lens Admin] --> S5[S-5 Seed and settings]
```

```mermaid
flowchart TD
  A[Open alert] --> B{Band}
  B -->|Low| C[Read timeline]
  B -->|Medium or High| D[Ask Rovo agent for draft]
  D --> E{Citations valid?}
  E -->|Yes| F[Edit draft]
  E -->|No| G[Show errors, analyst writes own note]
  C --> H[Open decision dialog]
  F --> H
  G --> H
  H --> I[Select evidence, decision, reason]
  I --> J[Confirm]
  J --> K[Audit record saved, status updated]
```

## 5. Screens
Forge has no URL routes. "Location" is the Forge module placement.

### S-1 AML Lens panel
- **Purpose:** Show the assessment, timeline, AI draft and decision entry for one alert. Traces to FR-002, 006, 007, 009, 010.
- **Location:** `jira:issuePanel` on issues of project `AML` only [VERIFY filtering approach].
- **Layout (top to bottom):** header row; "Why this alert" list; "Evidence timeline" table; "AI draft note" section; "Your decision" button.
- **Components:** Heading, Lozenge, DynamicTable, TextArea, Button, SectionMessage, Spinner.
- **Real copy:**
  - Header: `Risk score: 72 / 100` + Lozenge `High` + `Rules v1.0`.
  - Subheader: `Indicators for investigation. These are not proof of wrongdoing.`
  - Rule row: `R1 - Near-threshold deposits (AML-POL-3.1): 4 cash deposits between INR 90,000 and INR 99,999 within 7 days.`
  - Table columns: `Date`, `Transaction`, `Amount (INR)`, `Observation`, `Flag`.
  - Observation example: `Below INR 1,00,000 threshold by 5%`.
  - AI section title: `AI draft note` + Lozenge `AI draft`.
  - Draft empty state: `No draft yet. Open Rovo, choose "AML Lens Investigator", and ask it to investigate AML-17.`
  - Button: `Record decision`.
- **States:**
  | State | Copy / behaviour |
  |-------|------------------|
  | Loading | Spinner + `Loading assessment...` |
  | Error | SectionMessage error: `We could not load this assessment. Try again, or contact your administrator. (Ref: E_INTERNAL)` |
  | Not an alert | `This issue is not an AML Lens alert.` |
  | No access | `You do not have access to AML Lens. Ask an administrator to add you to the aml-analysts group.` |
  | Draft INVALID | SectionMessage warning: `This draft cites evidence that does not exist: TXN-999999. Edit before using it.` |
  | Decision recorded | SectionMessage success: `Decision recorded by Priya Nair on 14 Dec 2026, 11:42.` and `Record decision` becomes disabled |
- **Mobile behaviour:** Jira mobile renders UI Kit panels in a single column; table scrolls horizontally [VERIFY].

### S-2 Decision dialog
- **Purpose:** Capture the analyst's decision. FR-011.
- **Location:** `ModalDialog` opened from S-1.
- **Layout:** Title; evidence checkboxes (flagged transactions pre-listed, not pre-ticked); decision radio group; reason text area; footer buttons.
- **Real copy:**
  - Title: `Record your decision`
  - Evidence label: `Evidence you relied on`
  - Decision options: `Escalate for STR review`, `Close - no suspicion found`, `Request more information`
  - Reason label: `Reason (at least 20 characters)`
  - Buttons: `Cancel`, `Confirm decision`
  - Notice when the draft was edited: `You edited the AI draft. Both versions are saved in the audit record.`
- **States:**
  | State | Copy |
  |-------|------|
  | Validation errors | `Choose a decision.` / `Enter a reason of at least 20 characters.` / `Select at least one piece of evidence to escalate.` |
  | Submitting | Confirm button `isLoading` |
  | Partial failure | SectionMessage warning: `Your decision was saved, but the issue status could not be updated. An administrator can move it manually.` |
  | Server error | `Your decision was not saved. Try again.` |
- **Mobile:** Modal fills the screen.

### S-3 Audit tab
- **Purpose:** Let Managers inspect decisions. FR-012, 017.
- **Location:** `jira:projectPage` "AML Lens", tab `Audit`. Visible to Manager and Admin.
- **Layout:** Filter row (Decision select, Reviewer text, date range), then DynamicTable with 50 rows per page, row click expands detail.
- **Columns:** `Alert`, `Decision`, `Reviewer`, `Decided at`, `Score`, `Draft edited`.
- **Copy:** Empty: `No decisions recorded yet.` Error: `Audit records could not be loaded. (Ref: E_INTERNAL)` No access: `Only compliance managers and administrators can view the audit trail.`
- **Mobile:** Horizontal scroll.

### S-4 Evaluation tab
- **Purpose:** Show measured quality. FR-014.
- **Location:** Same project page, tab `Evaluation`. Manager and Admin.
- **Layout:** Button `Run evaluation`; summary table; per-rule table.
- **Copy:** Disclaimer: `Planted cases are generated by the project author. These figures are a regression test on synthetic data, not evidence of real-world accuracy.` Rows: `Recall on planted alerts`, `Benign alerts banded Low`, `Planted alerts banded Low`.
- **States:** Not run: `Run the evaluation to see results.` Running: Spinner. Error: `Evaluation failed. (Ref: E_INTERNAL)`.

### S-5 Admin: seed and settings
- **Purpose:** Seed data and edit thresholds. FR-001, FR-015.
- **Location:** `jira:adminPage` "AML Lens Admin". Admin only.
- **Layout:** Section "Demo data" (seed button, progress text); section "Thresholds" (form of numeric fields with current `Rules v1.0`).
- **Copy:** `Create 200 synthetic alerts` / `Created 120 of 200 alerts...` / `Done. 200 alerts exist.` / Settings save: `Settings saved as Rules v1.1. This change is recorded in the audit trail.`
- **States:** Seeding progress, error `Seeding stopped at 120 of 200. Run it again to continue.`, invalid number `Enter a whole number greater than 0.`

## 6. Accessibility (WCAG 2.2 AA)
- Rely on UI Kit's built-in focus handling and contrast. Do not convey band by colour alone: lozenge text always says Low/Medium/High.
- Every input has a visible label. Errors are text, tied to the field.
- Table headers use `DynamicTable` head cells.
- Manual checklist in T-031: keyboard-only completion of J1 and J2, screen-reader pass on S-1 and S-2 (VoiceOver or NVDA).
- Limitation to document: UI Kit limits what we can fix ourselves.

## 7. Microcopy and tone
Plain, calm, specific. Use "indicator", "requires review", "AI draft". Never "suspect", "criminal", "guilty". Amounts show `INR 95,000`. Dates show `10 Nov 2026`.

## 8. Asset list
No custom images, icons or fonts. Favicon and Marketplace/Devpost cover image (1 PNG) created in T-034.
