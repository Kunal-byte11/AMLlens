// Audit writer (TR-009, TR-011).
// Creates append-only audit records. No update or delete function is exported.
// Key: audit:{issueKey}:{timestampMs}:{rand6}

import { createHash, randomBytes } from 'crypto';
import { setItem } from '../storage/store.js';
import { keys } from '../storage/keys.js';
import { ValidationError } from '../errors.js';

const REQUIRED_FIELDS = [
  'issueKey',
  'alertId',
  'reviewerAccountId',
  'reviewerName',
  'decidedAt',
  'decision',
  'reason',
  'riskScore',
  'riskBand',
  'rulesVersion',
];

const VALID_DECISIONS = ['ESCALATE', 'CLOSE', 'REQUEST_INFO'];

/**
 * Computes a SHA-256 hash of normalised note text.
 * Returns null if text is null or empty.
 */
export function hashNote(text) {
  if (!text) return null;
  const normalised = text.trim().replace(/\s+/g, ' ');
  return createHash('sha256').update(normalised, 'utf8').digest('hex');
}

/**
 * Writes one immutable audit record to KVS.
 * @param {object} record - See 04_ARCHITECTURE audit record fields.
 * @returns {string} The KVS key of the written record.
 */
export async function writeAudit(record) {
  for (const field of REQUIRED_FIELDS) {
    if (record[field] === undefined || record[field] === null) {
      throw new ValidationError(`Audit record is missing required field: ${field}.`);
    }
  }

  if (!VALID_DECISIONS.includes(record.decision)) {
    throw new ValidationError(`Invalid decision value: ${record.decision}.`);
  }

  if (typeof record.reason !== 'string' || record.reason.trim().length < 20) {
    throw new ValidationError('Audit reason must be at least 20 characters.');
  }

  const evidenceTxnIds = Array.isArray(record.evidenceTxnIds) ? record.evidenceTxnIds : [];

  // Compute draft-edited flag: compare draft hash to final note hash.
  const draftHash = record.draftHash || null;
  const finalNoteHash = record.finalNote ? hashNote(record.finalNote) : null;
  const draftEdited = draftHash !== null && finalNoteHash !== null && draftHash !== finalNoteHash;

  const timestampMs = Date.now();
  const rand6 = randomBytes(3).toString('hex'); // 6 hex chars
  const auditKey = keys.audit(record.issueKey, timestampMs, rand6);

  const auditRecord = {
    issueKey: record.issueKey,
    alertId: record.alertId,
    reviewerAccountId: record.reviewerAccountId,
    // reviewerName is real PII of the demo user; stored but never logged.
    reviewerName: record.reviewerName,
    decidedAt: new Date(timestampMs).toISOString(),
    decision: record.decision,
    reason: record.reason,
    evidenceTxnIds,
    riskScore: record.riskScore,
    riskBand: record.riskBand,
    rulesVersion: record.rulesVersion,
    draftPresent: record.draftPresent ?? false,
    draftHash,
    finalNoteHash,
    draftEdited,
    statusTransition: record.statusTransition || 'SKIPPED',
  };

  await setItem(auditKey, auditRecord);
  return auditKey;
}
