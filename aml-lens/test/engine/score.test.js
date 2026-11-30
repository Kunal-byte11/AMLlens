import { describe, it, expect } from '@jest/globals';
import { scoreAlert } from '../../src/engine/score.js';
import { DEFAULT_CONFIG } from '../../src/engine/config.js';

function makeDeposit(txnId, dateStr, amount) {
  return {
    txnId,
    date: dateStr,
    type: 'CASH_DEPOSIT',
    amountInr: amount,
    narration: 'Cash',
    counterpartyRef: 'X',
  };
}

// Builds a minimal alert object.
function alert(transactions, name = 'Test User', city = 'Mumbai') {
  return {
    alertId: 'ALERT-00001',
    issueKey: 'AML-1',
    customerRef: 'CUST-01',
    customerName: name,
    city,
    transactions,
  };
}

// R1-only: 3 near-threshold deposits within 7 days.
const R1_ALERT = alert([
  makeDeposit('TXN-000001', '2026-10-01', 95000),
  makeDeposit('TXN-000002', '2026-10-03', 96000),
  makeDeposit('TXN-000003', '2026-10-06', 94000),
]);

// R2-only: 10 transactions within 24h.
function burstTxns() {
  const base = new Date('2026-10-01T00:00:00Z').getTime();
  return Array.from({ length: 10 }, (_, i) => ({
    txnId: `TXN-${String(i + 1).padStart(6, '0')}`,
    date: new Date(base + i * 1000).toISOString(),
    type: 'TRANSFER_IN',
    amountInr: 1000,
    narration: '',
    counterpartyRef: '',
  }));
}
const R2_ALERT = alert(burstTxns());

// R3-only: enough history + spike.
function r3Txns() {
  const base = new Date('2026-08-01T00:00:00Z').getTime();
  const history = Array.from({ length: 10 }, (_, i) => ({
    txnId: `TXN-${String(i + 1).padStart(6, '0')}`,
    date: new Date(base + i * 5 * 86400000).toISOString(),
    type: 'TRANSFER_IN',
    amountInr: 10000,
    narration: '',
    counterpartyRef: '',
  }));
  history.push({
    txnId: 'TXN-000011',
    date: new Date(base + 60 * 86400000).toISOString(),
    type: 'TRANSFER_IN',
    amountInr: 60000,
    narration: '',
    counterpartyRef: '',
  });
  return history;
}
const R3_ALERT = alert(r3Txns());

describe('scoreAlert', () => {
  it('scores R1-only as 40 and Medium', () => {
    const { score, band, triggered } = scoreAlert(R1_ALERT, DEFAULT_CONFIG);
    expect(score).toBe(40);
    expect(band).toBe('Medium');
    expect(triggered.map((t) => t.rule)).toContain('R1');
    expect(triggered.map((t) => t.rule)).not.toContain('R2');
  });

  it('scores R2-only as 35 and Medium', () => {
    const { score, band } = scoreAlert(R2_ALERT, DEFAULT_CONFIG);
    expect(score).toBe(35);
    expect(band).toBe('Medium');
  });

  it('scores R3-only as 30 and Medium', () => {
    const { score, band } = scoreAlert(R3_ALERT, DEFAULT_CONFIG);
    expect(score).toBe(30);
    expect(band).toBe('Medium');
  });

  it('scores R1+R3 as 70 and High', () => {
    // R1 deposits + R3 spike.
    const r1Deposits = [
      makeDeposit('TXN-000001', '2026-10-01', 95000),
      makeDeposit('TXN-000002', '2026-10-03', 96000),
      makeDeposit('TXN-000003', '2026-10-06', 94000),
    ];
    const base = new Date('2026-08-01T00:00:00Z').getTime();
    const history = Array.from({ length: 10 }, (_, i) => ({
      txnId: `TXN-B${String(i + 1).padStart(5, '0')}`,
      date: new Date(base + i * 5 * 86400000).toISOString(),
      type: 'TRANSFER_IN',
      amountInr: 10000,
      narration: '',
      counterpartyRef: '',
    }));
    const spike = {
      txnId: 'TXN-S0001',
      date: new Date(base + 60 * 86400000).toISOString(),
      type: 'TRANSFER_IN',
      amountInr: 60000,
      narration: '',
      counterpartyRef: '',
    };
    const a = alert([...history, spike, ...r1Deposits]);
    const { score, band } = scoreAlert(a, DEFAULT_CONFIG);
    expect(score).toBe(70);
    expect(band).toBe('High');
  });

  it('scores 0 and Low when no rules trigger', () => {
    const a = alert([
      {
        txnId: 'TXN-000001',
        date: '2026-10-01',
        type: 'TRANSFER_IN',
        amountInr: 500,
        narration: '',
        counterpartyRef: '',
      },
    ]);
    const { score, band } = scoreAlert(a, DEFAULT_CONFIG);
    expect(score).toBe(0);
    expect(band).toBe('Low');
  });

  it('caps the score at 100 when all rules trigger', () => {
    const bigWeightConfig = { ...DEFAULT_CONFIG, weights: { R1: 50, R2: 50, R3: 50 } };
    const r1Deposits = [
      makeDeposit('TXN-000001', '2026-10-01', 95000),
      makeDeposit('TXN-000002', '2026-10-03', 96000),
      makeDeposit('TXN-000003', '2026-10-06', 94000),
    ];
    const r2Burst = burstTxns().map((t) => ({ ...t, date: '2026-10-10T00:00:00Z' }));
    const base = new Date('2026-08-01T00:00:00Z').getTime();
    const history = Array.from({ length: 10 }, (_, i) => ({
      txnId: `TXN-H${String(i + 1).padStart(5, '0')}`,
      date: new Date(base + i * 5 * 86400000).toISOString(),
      type: 'TRANSFER_IN',
      amountInr: 10000,
      narration: '',
      counterpartyRef: '',
    }));
    const spike = {
      txnId: 'TXN-S0001',
      date: new Date(base + 60 * 86400000).toISOString(),
      type: 'TRANSFER_IN',
      amountInr: 60000,
      narration: '',
      counterpartyRef: '',
    };
    const a = alert([...history, spike, ...r1Deposits, ...r2Burst]);
    const { score } = scoreAlert(a, bigWeightConfig);
    expect(score).toBeLessThanOrEqual(100);
  });

  it('is deterministic: same input 100 times gives identical output', () => {
    const first = scoreAlert(R1_ALERT, DEFAULT_CONFIG);
    for (let i = 0; i < 99; i++) {
      const result = scoreAlert(R1_ALERT, DEFAULT_CONFIG);
      expect(result.score).toBe(first.score);
      expect(result.band).toBe(first.band);
    }
  });

  it('is invariant to changes in customerName and city', () => {
    const base = scoreAlert(R1_ALERT, DEFAULT_CONFIG);
    const changed = scoreAlert(
      { ...R1_ALERT, customerName: 'Different Person', city: 'Different City' },
      DEFAULT_CONFIG
    );
    expect(changed.score).toBe(base.score);
    expect(changed.band).toBe(base.band);
  });

  it('attaches correct clause IDs to triggered rules', () => {
    const { triggered } = scoreAlert(R1_ALERT, DEFAULT_CONFIG);
    const r1 = triggered.find((t) => t.rule === 'R1');
    expect(r1?.clauseId).toBe('AML-POL-3.1');
  });
});
