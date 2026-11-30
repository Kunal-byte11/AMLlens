// Rovo agent actions (TR-006).
// Exactly two actions: get-alert-context (read) and submit-draft-note (write draft only).
// NEVER returns truth:* data or customerName.
// NEVER writes a decision, changes issue status.

import { getItem, setItem } from '../storage/store.js';
import { keys } from '../storage/keys.js';
import { scoreAlert } from '../engine/score.js';
import { validateCitations } from '../validation/citations.js';
import { hashNote } from '../audit/writer.js';
import { NotFoundError, ValidationError } from '../errors.js';
import { logger } from '../logger.js';

/**
 * get-alert-context: Returns alert facts for the agent to explain.
 * Explicitly excludes truth labels and customer name.
 *
 * @param {string} issueKey
 * @returns {{ alertId, customerRef, score, band, triggered, transactions, knownClauseIds }}
 */
export async function getAlertContext(issueKey) {
  if (!issueKey || !/^[A-Z]+-\d+$/.test(issueKey)) {
    throw new ValidationError('Invalid issue key format.');
  }

  const alert = await getItem(keys.alert(issueKey));
  if (!alert) {
    throw new NotFoundError(`No AML Lens alert found for issue ${issueKey}.`);
  }

  const config =
    (await getItem(keys.config())) || (await import('../engine/config.js')).DEFAULT_CONFIG;

  const { score, band, triggered } = scoreAlert(alert, config);

  // Explicitly omit customerName and any truth fields.
  return {
    alertId: alert.alertId,
    customerRef: alert.customerRef,
    city: alert.city, // city is not a protected attribute
    score,
    band,
    rulesVersion: config.version,
    triggered,
    // Strip narrations: include txnId, date, type, amountInr, counterpartyRef only.
    // Narrations are untrusted and are excluded to reduce prompt-injection surface.
    transactions: (alert.transactions || []).map((t) => ({
      txnId: t.txnId,
      date: t.date,
      type: t.type,
      amountInr: t.amountInr,
      counterpartyRef: t.counterpartyRef,
    })),
    knownClauseIds: config.knownClauseIds,
  };
}

/**
 * submit-draft-note: Validates and stores a draft investigation note.
 * Returns { status: 'VALID'|'INVALID', errors[] }.
 *
 * @param {string} issueKey
 * @param {string} noteText
 */
export async function submitDraftNote(issueKey, noteText) {
  if (!issueKey || !/^[A-Z]+-\d+$/.test(issueKey)) {
    throw new ValidationError('Invalid issue key format.');
  }
  if (typeof noteText !== 'string' || noteText.trim().length === 0) {
    throw new ValidationError('Note text must not be empty.');
  }
  if (noteText.length > 4000) {
    throw new ValidationError('Note text must not exceed 4000 characters.');
  }

  const alert = await getItem(keys.alert(issueKey));
  if (!alert) {
    throw new NotFoundError(`No AML Lens alert found for issue ${issueKey}.`);
  }

  const config =
    (await getItem(keys.config())) || (await import('../engine/config.js')).DEFAULT_CONFIG;

  const validation = validateCitations(noteText, alert, config.knownClauseIds);
  const draftHash = hashNote(noteText);

  const draft = {
    text: noteText,
    draftHash,
    agentDraftHash: draftHash,
    submittedAt: new Date().toISOString(),
    validation,
    rulesVersion: config.version,
    source: 'agent',
  };

  await setItem(keys.draft(issueKey), draft);

  // Log without note text (05_SECURITY section 13).
  logger.info('agent_draft_saved', { issueKey, status: validation.status });

  return { status: validation.status, errors: validation.errors };
}
