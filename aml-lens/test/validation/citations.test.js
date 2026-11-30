import { describe, it, expect } from '@jest/globals';
import { validateCitations } from '../../src/validation/citations.js';
import { DEFAULT_CONFIG } from '../../src/engine/config.js';

const KNOWN_CLAUSES = DEFAULT_CONFIG.knownClauseIds;

function alert(txnIds) {
  return { transactions: txnIds.map((id) => ({ txnId: id })) };
}

describe('validateCitations', () => {
  it('returns VALID when all cited IDs are real', () => {
    const result = validateCitations(
      'The transactions TXN-000001 and TXN-000002 indicate structuring per AML-POL-3.1.',
      alert(['TXN-000001', 'TXN-000002']),
      KNOWN_CLAUSES
    );
    expect(result.status).toBe('VALID');
    expect(result.errors).toHaveLength(0);
  });

  it('returns INVALID when a cited transaction ID does not exist on the alert', () => {
    const result = validateCitations(
      'See TXN-999999 for evidence.',
      alert(['TXN-000001']),
      KNOWN_CLAUSES
    );
    expect(result.status).toBe('INVALID');
    expect(result.errors.some((e) => e.includes('TXN-999999'))).toBe(true);
  });

  it('returns INVALID when a cited clause is unknown', () => {
    const result = validateCitations(
      'Per AML-POL-9.9 this should be escalated.',
      alert(['TXN-000001']),
      KNOWN_CLAUSES
    );
    expect(result.status).toBe('INVALID');
    expect(result.errors.some((e) => e.includes('AML-POL-9.9'))).toBe(true);
  });

  it('returns INVALID when no citations at all', () => {
    const result = validateCitations(
      'This alert looks suspicious to me.',
      alert(['TXN-000001']),
      KNOWN_CLAUSES
    );
    expect(result.status).toBe('INVALID');
    expect(result.errors.some((e) => e.includes('No evidence cited'))).toBe(true);
  });

  it('handles lowercase IDs (case-insensitive match)', () => {
    const result = validateCitations(
      'txn-000001 per aml-pol-3.1',
      alert(['TXN-000001']),
      KNOWN_CLAUSES
    );
    expect(result.status).toBe('VALID');
  });

  it('deduplicates repeated IDs', () => {
    const result = validateCitations(
      'TXN-000001 TXN-000001 TXN-000001 per AML-POL-3.1',
      alert(['TXN-000001']),
      KNOWN_CLAUSES
    );
    expect(result.status).toBe('VALID');
  });

  it('reports all invalid IDs in one call', () => {
    const result = validateCitations(
      'TXN-999998 TXN-999999 per AML-POL-9.9',
      alert(['TXN-000001']),
      KNOWN_CLAUSES
    );
    expect(result.status).toBe('INVALID');
    expect(result.errors.length).toBeGreaterThanOrEqual(3); // 2 txn + 1 clause
  });
});
