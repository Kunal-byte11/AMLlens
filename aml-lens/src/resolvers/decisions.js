// Resolver: recordDecision.
// Analyst role required. Writes audit record first, then transitions Jira status.
// If the transition fails, audit record is kept and statusTransition=FAILED is returned (TR-010).

import { asApp, route } from '@forge/api';
import { getItem } from '../storage/store.js';
import { keys } from '../storage/keys.js';
import { writeAudit } from '../audit/writer.js';
import { NotFoundError, ValidationError, ConflictError } from '../errors.js';
import { logger } from '../logger.js';

const VALID_DECISIONS = ['ESCALATE', 'CLOSE', 'REQUEST_INFO'];

// Maps decision to Jira status name. [VERIFY status names match T-006 setup]
const DECISION_TO_STATUS = {
  ESCALATE: 'Escalated',
  CLOSE: 'Closed',
  REQUEST_INFO: 'Under Review',
};

/**
 * Records an analyst's decision on an alert.
 *
 * @param {object} payload - { issueKey, decision, reason, evidenceTxnIds, finalNote? }
 * @param {string} accountId - Reviewer's Jira account ID.
 * @param {string} reviewerName - Reviewer's display name.
 */
export async function recordDecision(payload, accountId, reviewerName) {
  const { issueKey, decision, reason, evidenceTxnIds = [], finalNote } = payload;

  // Input validation.
  if (!issueKey || !/^[A-Z]+-\d+$/.test(issueKey)) {
    throw new ValidationError('Invalid issue key format.');
  }
  if (!VALID_DECISIONS.includes(decision)) {
    throw new ValidationError(`Decision must be one of: ${VALID_DECISIONS.join(', ')}.`);
  }
  if (typeof reason !== 'string' || reason.trim().length < 20) {
    throw new ValidationError('Enter a reason of at least 20 characters.');
  }
  if (decision === 'ESCALATE' && evidenceTxnIds.length === 0) {
    throw new ValidationError('Select at least one piece of evidence to escalate.');
  }

  const alert = await getItem(keys.alert(issueKey));
  if (!alert) {
    throw new NotFoundError(`No AML Lens alert found for issue ${issueKey}.`);
  }

  // Validate evidence IDs belong to the alert.
  const alertTxnIds = new Set((alert.transactions || []).map((t) => t.txnId));
  for (const id of evidenceTxnIds) {
    if (!alertTxnIds.has(id)) {
      throw new ValidationError(`Evidence transaction ${id} does not belong to this alert.`);
    }
  }

  // Check for prior decision (E_CONFLICT).
  const { listByPrefix } = await import('../storage/store.js');
  const existing = await listByPrefix(keys.auditPrefix(issueKey));
  if (existing.length > 0) {
    throw new ConflictError(
      'A decision has already been recorded for this alert. Contact your manager if a correction is needed.'
    );
  }

  const config =
    (await getItem(keys.config())) || (await import('../engine/config.js')).DEFAULT_CONFIG;
  const { scoreAlert } = await import('../engine/score.js');
  const { score, band, rulesVersion } = scoreAlert(alert, config);

  const draft = await getItem(keys.draft(issueKey));
  const draftHash = draft ? draft.agentDraftHash || draft.draftHash : null;
  const effectiveFinalNote = finalNote ?? (draft ? draft.text : null);

  // Write audit first (TR-010).
  const auditKey = await writeAudit({
    issueKey,
    alertId: alert.alertId,
    reviewerAccountId: accountId,
    reviewerName,
    decidedAt: new Date().toISOString(),
    decision,
    reason: reason.trim(),
    evidenceTxnIds,
    riskScore: score,
    riskBand: band,
    rulesVersion,
    draftPresent: !!draft,
    draftHash,
    finalNote: effectiveFinalNote,
    statusTransition: 'SKIPPED', // Will be updated after transition attempt.
  });

  // Attempt Jira status transition.
  let statusTransition = 'SKIPPED';
  try {
    statusTransition = await transitionIssue(issueKey, DECISION_TO_STATUS[decision]);
  } catch (err) {
    logger.warn('transition_failed', { issueKey, decision, message: err.message });
    statusTransition = 'FAILED';
  }

  // Update the audit record with the transition result.
  // Note: We re-write the same audit record with statusTransition set.
  // This is a one-time update at record creation time, not an amendment.
  const { getItem: get, setItem: set } = await import('../storage/store.js');
  const written = await get(auditKey);
  if (written) {
    written.statusTransition = statusTransition;
    await set(auditKey, written);
  }

  logger.info('decision_recorded', { issueKey, decision, statusTransition });

  return { auditKey, statusTransition };
}

async function transitionIssue(issueKey, targetStatus) {
  // Get available transitions.
  const transRes = await asApp().requestJira(route`/rest/api/3/issue/${issueKey}/transitions`, {
    method: 'GET',
  });
  const transData = await transRes.json();
  const transition = (transData.transitions || []).find(
    (t) => t.name === targetStatus || t.to?.name === targetStatus
  );

  if (!transition) {
    throw new Error(`No transition to "${targetStatus}" found for ${issueKey}.`);
  }

  const doRes = await asApp().requestJira(route`/rest/api/3/issue/${issueKey}/transitions`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ transition: { id: transition.id } }),
  });

  if (!doRes.ok) {
    throw new Error(`Transition request failed with status ${doRes.status}.`);
  }

  return 'OK';
}
