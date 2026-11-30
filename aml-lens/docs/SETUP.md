# SETUP.md — Manual Jira and Confluence setup (T-006)

One-time setup on the dev site before seeding data. Tick each item as done.

---

## 1. Jira project

- [ ] Create project with key **`AML`**, type: Scrum or Kanban (either works)
- [ ] Issue type: **Task** (default)
- [ ] Add these statuses to the board workflow (in order):
  1. **New**
  2. **Triage**
  3. **Under Review**
  4. **Escalated**
  5. **Closed**
- [ ] Confirm transitions exist: New → Triage, Triage → Under Review, Under Review → Escalated, Under Review → Closed, Under Review → Under Review (loop for Request info)

> The `recordDecision` resolver transitions by status name. Names must match exactly.

---

## 2. Jira groups

Create these three groups in **Jira site settings → User management → Groups**:

- [ ] `aml-analysts`
- [ ] `aml-managers`
- [ ] `aml-admins`

Add test users:
- [ ] Add yourself (the builder) to **all three** groups (highest role = Admin applies)
- [ ] Add a second test account to `aml-analysts` only (to test Analyst-only restrictions)
- [ ] Add a third test account to `aml-managers` (to test Manager audit access)

---

## 3. Confluence policy page

Create a page titled exactly:
**"AML Transaction Monitoring Procedure (Synthetic)"**

The page must contain these clause IDs verbatim (they are what the citation validator recognises):

```
AML-POL-3.1 — Near-threshold cash deposits (structuring indicator)
Any customer depositing cash in amounts between 90% and 99.99% of the reporting threshold
(INR 1,00,000) in three or more transactions within seven days must be reviewed for
structuring activity under Section 3 of this procedure.

AML-POL-3.2 — Transaction velocity
Ten or more transactions of any type within any rolling 24-hour period trigger a velocity
review under Section 3 of this procedure.

AML-POL-3.3 — Unusual transaction amounts
Any single transaction exceeding five times the customer's trailing 90-day median transaction
amount, and exceeding INR 50,000 in absolute terms, requires review under Section 3.

AML-POL-5.1 — Escalation procedure
Alerts assessed as High risk or involving direct structuring indicators must be escalated to
the Compliance Manager for STR consideration under Section 5.

AML-POL-6.1 — Record keeping
All investigation notes, evidence selections and decisions must be retained for a minimum of
five years under Section 6 of this procedure and applicable PMLA obligations.
```

- [ ] Page created and contains all five clause IDs verbatim
- [ ] Note the page URL for the README and demo script

> These clauses are illustrative and synthetic. They are not legal advice.

---

## 4. App install

```bash
# From aml-lens/ directory
forge login
forge deploy -e development
forge install --site YOUR_SITE.atlassian.net -e development -p jira
```

- [ ] `forge deploy` succeeds
- [ ] `forge install` succeeds
- [ ] Open any Jira issue in the AML project — the AML Lens panel appears

---

## 5. Seed data

- [ ] Open **Project settings → AML Lens Admin** in Jira
- [ ] Click "Create 200 synthetic alerts" repeatedly until "Done. 200 alerts exist." appears
- [ ] Verify 200 issues exist in the AML project labelled `synthetic`

---

## 6. Smoke check

- [ ] Open one seeded alert (e.g. AML-1) — panel shows score, band, triggered rules, timeline
- [ ] Open a benign alert (look for one banded Low) — panel shows score 0 or low, no rules
- [ ] Ask Rovo agent "Investigate AML-1" — agent responds with rule explanation
- [ ] Submit a decision on AML-1 — audit record appears in the Audit tab
- [ ] Open **AML Lens project page → Evaluation** — Run evaluation shows recall >= 95%
