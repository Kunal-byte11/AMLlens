// Resolver: listAudit.
// Manager role required. Returns audit records with optional filters.

import { listByPrefix } from '../storage/store.js';
import { keys } from '../storage/keys.js';
import { logger } from '../logger.js';

const AUDIT_ALL_PREFIX = 'audit:';

/**
 * Lists audit records with optional filters.
 * @param {object} filters - { decision?, reviewer?, from?, to?, cursor? }
 * @returns {{ records: object[], nextCursor: string|null }}
 */
export async function listAudit(filters = {}) {
  const { decision, reviewer, from, to } = filters;

  // Load all audit records. [VERIFY: KVS query and pagination approach, T-005]
  const rawResults = await listByPrefix(AUDIT_ALL_PREFIX);
  let records = rawResults.map((r) => r.value).filter(Boolean);

  // Apply filters.
  if (decision) {
    records = records.filter((r) => r.decision === decision);
  }
  if (reviewer) {
    const q = reviewer.toLowerCase();
    records = records.filter(
      (r) =>
        (r.reviewerName || '').toLowerCase().includes(q) ||
        (r.reviewerAccountId || '').toLowerCase().includes(q)
    );
  }
  if (from) {
    const fromMs = new Date(from).getTime();
    records = records.filter((r) => new Date(r.decidedAt).getTime() >= fromMs);
  }
  if (to) {
    const toMs = new Date(to).getTime();
    records = records.filter((r) => new Date(r.decidedAt).getTime() <= toMs);
  }

  // Sort by decidedAt descending (newest first).
  records.sort((a, b) => new Date(b.decidedAt) - new Date(a.decidedAt));

  // Simple pagination: return at most 50 records.
  const PAGE_SIZE = 50;
  const page = records.slice(0, PAGE_SIZE);

  logger.info('audit_listed', { count: page.length });

  return {
    records: page,
    nextCursor: records.length > PAGE_SIZE ? records[PAGE_SIZE - 1]?.decidedAt : null,
  };
}
