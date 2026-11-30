import { describe, it, expect } from '@jest/globals';
import { generateAlerts } from '../../src/data/generator.js';

describe('generateAlerts', () => {
  it('generates exactly 200 alerts', () => {
    const { alerts } = generateAlerts(42);
    expect(alerts).toHaveLength(200);
  });

  it('generates exactly 60 planted alerts', () => {
    const { truths } = generateAlerts(42);
    const planted = truths.filter((t) => t.isPlanted);
    expect(planted).toHaveLength(60);
  });

  it('all transaction IDs are unique', () => {
    const { alerts } = generateAlerts(42);
    const allIds = alerts.flatMap((a) => a.transactions.map((t) => t.txnId));
    const unique = new Set(allIds);
    expect(unique.size).toBe(allIds.length);
  });

  it('all transaction amounts are positive integers', () => {
    const { alerts } = generateAlerts(42);
    for (const alert of alerts) {
      for (const txn of alert.transactions) {
        expect(Number.isInteger(txn.amountInr)).toBe(true);
        expect(txn.amountInr).toBeGreaterThan(0);
      }
    }
  });

  it('is deterministic: seed 42 produces the same output twice', () => {
    const run1 = generateAlerts(42);
    const run2 = generateAlerts(42);
    expect(run1.alerts.length).toBe(run2.alerts.length);
    for (let i = 0; i < run1.alerts.length; i++) {
      expect(run1.alerts[i].alertId).toBe(run2.alerts[i].alertId);
      expect(run1.alerts[i].transactions.length).toBe(run2.alerts[i].transactions.length);
    }
  });

  it('different seeds produce different outputs', () => {
    const run42 = generateAlerts(42);
    const run99 = generateAlerts(99);
    // At least some transaction amounts should differ.
    const diff = run42.alerts.some(
      (a, i) => a.transactions[0]?.amountInr !== run99.alerts[i]?.transactions[0]?.amountInr
    );
    expect(diff).toBe(true);
  });

  it('contains no protected attributes (religion, race, gender, caste)', () => {
    const { alerts } = generateAlerts(42);
    const json = JSON.stringify(alerts).toLowerCase();
    const forbidden = ['religion', 'caste', ' race', 'gender', 'ethnicity'];
    for (const term of forbidden) {
      expect(json.includes(term)).toBe(false);
    }
  });

  it('all alert IDs are unique', () => {
    const { alerts } = generateAlerts(42);
    const ids = alerts.map((a) => a.alertId);
    expect(new Set(ids).size).toBe(ids.length);
  });
});
