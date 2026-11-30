import { describe, it, expect } from '@jest/globals';
import { checkR3 } from '../../src/engine/rules/spike.js';
import { DEFAULT_CONFIG } from '../../src/engine/config.js';

function makeTxn(txnId, dayOffset, amount, type = 'TRANSFER_IN') {
  const base = new Date('2026-08-01T00:00:00Z').getTime();
  return {
    txnId,
    date: new Date(base + dayOffset * 24 * 3600 * 1000).toISOString(),
    type,
    amountInr: amount,
    narration: '',
    counterpartyRef: '',
  };
}

// Build 10 baseline transactions of 10,000 each, spaced 5 days apart.
function baselineTxns() {
  return Array.from({ length: 10 }, (_, i) =>
    makeTxn(`TXN-${String(i + 1).padStart(6, '0')}`, i * 5, 10000)
  );
}

describe('checkR3 - amount spike', () => {
  it('triggers when a transaction is >=5x median and >=50,000', () => {
    // Baseline median = 10,000; spike at 60,000 (6x) on day 60.
    const txns = [...baselineTxns(), makeTxn('TXN-000011', 60, 60000)];
    const result = checkR3(txns, DEFAULT_CONFIG);
    expect(result.triggered).toBe(true);
    expect(result.txnIds).toContain('TXN-000011');
  });

  it('does not trigger when amount is <5x median', () => {
    // 4.9x the median of 10,000 = 49,000.
    const txns = [...baselineTxns(), makeTxn('TXN-000011', 60, 49000)];
    const result = checkR3(txns, DEFAULT_CONFIG);
    expect(result.triggered).toBe(false);
  });

  it('does not trigger when amount is below absolute minimum of 50,000', () => {
    // 6x the median = 60,000, but let us test with baseline median 7,000 and 6x = 42,000.
    const lowBaseline = Array.from({ length: 10 }, (_, i) =>
      makeTxn(`TXN-${String(i + 1).padStart(6, '0')}`, i * 5, 7000)
    );
    const txns = [...lowBaseline, makeTxn('TXN-000011', 60, 42000)];
    const result = checkR3(txns, DEFAULT_CONFIG);
    expect(result.triggered).toBe(false);
  });

  it('does not trigger when fewer than r3MinHistoryCount prior transactions exist', () => {
    // Only 4 prior transactions (below minimum of 5).
    const txns = [
      makeTxn('TXN-000001', 0, 10000),
      makeTxn('TXN-000002', 5, 10000),
      makeTxn('TXN-000003', 10, 10000),
      makeTxn('TXN-000004', 15, 10000),
      makeTxn('TXN-000005', 60, 80000), // spike candidate but insufficient history
    ];
    const result = checkR3(txns, DEFAULT_CONFIG);
    expect(result.triggered).toBe(false);
    expect(result.observation).toBe('insufficient history');
  });

  it('does not trigger when the spike is outside the 90-day lookback', () => {
    // Baseline from day 0-45, then spike on day 200 (> 90 days from last baseline).
    const txns = [...baselineTxns(), makeTxn('TXN-000011', 200, 80000)];
    const result = checkR3(txns, DEFAULT_CONFIG);
    // History is > 90 days old so should not be used to compute median for the spike.
    expect(result.triggered).toBe(false);
  });
});
