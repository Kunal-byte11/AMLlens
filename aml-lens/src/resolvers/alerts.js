// Resolvers for the assessment panel: getAssessment, saveEditedNote.
// Analyst role required for all.

import { getItem, setItem } from '../storage/store.js';
import { keys } from '../storage/keys.js';
import { scoreAlert } from '../engine/score.js';
import { validateCitations } from '../validation/citations.js';
import { hashNote } from '../audit/writer.js';
import { NotFoundError, ValidationError } from '../errors.js';
import { logger } from '../logger.js';

/**
 * Returns the full assessment for an AML alert issue.
 * Includes score, band, triggered rules, timeline, and any saved draft.
 */
export async function getAssessment(issueKey) {
  if (!issueKey || !/^[A-Z]+-\d+$/.test(issueKey)) {
    throw new ValidationError('Invalid issue key format.');
  }

  const alert = await getItem(keys.alert(issueKey));
  if (!alert) {
    throw new NotFoundError(`No AML Lens alert found for issue ${issueKey}.`);
  }

  const config =
    (await getItem(keys.config())) || (await import('../engine/config.js')).DEFAULT_CONFIG;
  const assessment = scoreAlert(alert, config);

  // Load draft if present (never load truth:*).
  const draft = await getItem(keys.draft(issueKey));

  // Load most recent audit record for decision summary.
  const auditRecords = await loadAuditRecords(issueKey);
  const decisionSummary = auditRecords.length > 0 ? auditRecords[auditRecords.length - 1] : null;

  return {
    ...assessment,
    draft: draft || null,
    decisionSummary: decisionSummary
      ? {
          decision: decisionSummary.decision,
          decidedAt: decisionSummary.decidedAt,
          reviewerName: decisionSummary.reviewerName,
        }
      : null,
  };
}

/**
 * Saves an analyst-edited draft note, re-runs citation validation.
 */
export async function saveEditedNote(issueKey, text) {
  if (!issueKey || !/^[A-Z]+-\d+$/.test(issueKey)) {
    throw new ValidationError('Invalid issue key format.');
  }
  if (typeof text !== 'string' || text.trim().length === 0) {
    throw new ValidationError('Note text must not be empty.');
  }
  if (text.length > 4000) {
    throw new ValidationError('Note text must not exceed 4000 characters.');
  }

  const alert = await getItem(keys.alert(issueKey));
  if (!alert) {
    throw new NotFoundError(`No AML Lens alert found for issue ${issueKey}.`);
  }

  const config =
    (await getItem(keys.config())) || (await import('../engine/config.js')).DEFAULT_CONFIG;
  const validation = validateCitations(text, alert, config.knownClauseIds);
  const draftHash = hashNote(text);
  const existingDraft = await getItem(keys.draft(issueKey));
  const agentDraftHash =
    existingDraft?.agentDraftHash ||
    (existingDraft?.source === 'agent' ? existingDraft.draftHash : null);

  const draft = {
    text,
    draftHash,
    agentDraftHash,
    submittedAt: new Date().toISOString(),
    validation,
    rulesVersion: config.version,
    source: 'analyst',
  };

  await setItem(keys.draft(issueKey), draft);
  logger.info('draft_saved', { issueKey, status: validation.status });

  return { draftHash, agentDraftHash, validation };
}

async function loadAuditRecords(issueKey) {
  try {
    const { listByPrefix } = await import('../storage/store.js');
    const results = await listByPrefix(keys.auditPrefix(issueKey));
    return results
      .map((r) => r.value)
      .sort((a, b) => new Date(a.decidedAt) - new Date(b.decidedAt));
  } catch {
    return [];
  }
}
