import { describe, it, expect } from '@jest/globals';
import { checkR2 } from '../../src/engine/rules/velocity.js';
import { DEFAULT_CONFIG } from '../../src/engine/config.js';

function makeTxn(txnId, isoDate, type = 'TRANSFER_IN') {
  return { txnId, date: isoDate, type, amountInr: 1000, narration: '', counterpartyRef: '' };
}

// Build N transactions all within the same minute but spread by 1 second each.
function burstTxns(n, baseIso) {
  const base = new Date(baseIso).getTime();
  return Array.from({ length: n }, (_, i) =>
    makeTxn(`TXN-${String(i + 1).padStart(6, '0')}`, new Date(base + i * 1000).toISOString())
  );
}

describe('checkR2 - velocity / transaction burst', () => {
  it('triggers with exactly 10 transactions within 24 hours', () => {
    const txns = burstTxns(10, '2026-10-01T00:00:00Z');
    const result = checkR2(txns, DEFAULT_CONFIG);
    expect(result.triggered).toBe(true);
    expect(result.txnIds).toHaveLength(10);
  });

  it('does not trigger with 9 transactions within 24 hours', () => {
    const txns = burstTxns(9, '2026-10-01T00:00:00Z');
    const result = checkR2(txns, DEFAULT_CONFIG);
    expect(result.triggered).toBe(false);
  });

  it('does not trigger when 10 transactions are spread over 25 hours', () => {
    const base = new Date('2026-10-01T00:00:00Z').getTime();
    // Space them 2.78 hours apart -> span = 25 hours for 10 txns.
    const txns = Array.from({ length: 10 }, (_, i) =>
      makeTxn(
        `TXN-${String(i + 1).padStart(6, '0')}`,
        new Date(base + i * 2.78 * 3600 * 1000).toISOString()
      )
    );
    const result = checkR2(txns, DEFAULT_CONFIG);
    expect(result.triggered).toBe(false);
  });

  it('triggers on a subset even if total spans more than 24 hours', () => {
    const base = new Date('2026-10-01T00:00:00Z').getTime();
    // 10 closely spaced, then 2 far away.
    const txns = [
      ...burstTxns(10, '2026-10-01T00:00:00Z'),
      makeTxn('TXN-000011', new Date(base + 48 * 3600 * 1000).toISOString()),
      makeTxn('TXN-000012', new Date(base + 72 * 3600 * 1000).toISOString()),
    ];
    const result = checkR2(txns, DEFAULT_CONFIG);
    expect(result.triggered).toBe(true);
  });
});
