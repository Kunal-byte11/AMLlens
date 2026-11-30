import { describe, it, expect } from '@jest/globals';
import { checkR1 } from '../../src/engine/rules/structuring.js';
import { DEFAULT_CONFIG } from '../../src/engine/config.js';

function makeDeposit(txnId, dateStr, amount) {
  return {
    txnId,
    date: dateStr,
    type: 'CASH_DEPOSIT',
    amountInr: amount,
    narration: 'Cash deposit',
    counterpartyRef: 'CORP-001',
  };
}

describe('checkR1 - near-threshold deposits', () => {
  it('triggers with 3 qualifying deposits within 7 days', () => {
    const txns = [
      makeDeposit('TXN-000001', '2026-10-01', 95000),
      makeDeposit('TXN-000002', '2026-10-03', 96000),
      makeDeposit('TXN-000003', '2026-10-06', 94000),
    ];
    const result = checkR1(txns, DEFAULT_CONFIG);
    expect(result.triggered).toBe(true);
    expect(result.txnIds).toHaveLength(3);
  });

  it('does not trigger with same amounts but 8 days apart', () => {
    const txns = [
      makeDeposit('TXN-000001', '2026-10-01', 95000),
      makeDeposit('TXN-000002', '2026-10-05', 96000),
      makeDeposit('TXN-000003', '2026-10-09', 94000), // day 8 from first
    ];
    const result = checkR1(txns, DEFAULT_CONFIG);
    expect(result.triggered).toBe(false);
  });

  it('does not trigger with deposits at 85,000-89,000 (below 90% band)', () => {
    const txns = [
      makeDeposit('TXN-000001', '2026-10-01', 87000),
      makeDeposit('TXN-000002', '2026-10-02', 88000),
      makeDeposit('TXN-000003', '2026-10-03', 85000),
    ];
    const result = checkR1(txns, DEFAULT_CONFIG);
    expect(result.triggered).toBe(false);
  });

  it('does not trigger with only 2 qualifying deposits', () => {
    const txns = [
      makeDeposit('TXN-000001', '2026-10-01', 95000),
      makeDeposit('TXN-000002', '2026-10-02', 96000),
    ];
    const result = checkR1(txns, DEFAULT_CONFIG);
    expect(result.triggered).toBe(false);
  });

  it('does not trigger when amount equals exactly the threshold (not <100%)', () => {
    const txns = [
      makeDeposit('TXN-000001', '2026-10-01', 100000),
      makeDeposit('TXN-000002', '2026-10-02', 100000),
      makeDeposit('TXN-000003', '2026-10-03', 100000),
    ];
    const result = checkR1(txns, DEFAULT_CONFIG);
    expect(result.triggered).toBe(false);
  });

  it('triggers at exactly 90% (90,000 is the lower boundary)', () => {
    const txns = [
      makeDeposit('TXN-000001', '2026-10-01', 90000),
      makeDeposit('TXN-000002', '2026-10-02', 91000),
      makeDeposit('TXN-000003', '2026-10-03', 92000),
    ];
    const result = checkR1(txns, DEFAULT_CONFIG);
    expect(result.triggered).toBe(true);
  });

  it('ignores non-CASH_DEPOSIT transactions', () => {
    const txns = [
      {
        txnId: 'TXN-000001',
        date: '2026-10-01',
        type: 'TRANSFER_IN',
        amountInr: 95000,
        narration: '',
        counterpartyRef: '',
      },
      makeDeposit('TXN-000002', '2026-10-02', 95000),
      makeDeposit('TXN-000003', '2026-10-03', 95000),
    ];
    const result = checkR1(txns, DEFAULT_CONFIG);
    expect(result.triggered).toBe(false);
  });
});
