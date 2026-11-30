// Golden test: generates seed-42 data, runs the engine, checks recall and planted-Low.
// Asserts recall >= 95% and no planted alert banded Low (M-1, M-2).

import { describe, it, expect } from '@jest/globals';
import { generateAlerts } from '../../src/data/generator.js';
import { scoreAlert } from '../../src/engine/score.js';
import { DEFAULT_CONFIG } from '../../src/engine/config.js';

describe('golden test - seed 42', () => {
  it('achieves recall >= 95% with 0 planted alerts in Low band', () => {
    const { alerts, truths } = generateAlerts(42);
    const truthMap = Object.fromEntries(truths.map((t) => [t.alertId, t]));

    let plantedTotal = 0;
    let plantedCaught = 0;
    let plantedLow = 0;

    for (const alert of alerts) {
      const truth = truthMap[alert.alertId];
      if (!truth) continue;
      const { band, triggered } = scoreAlert(alert, DEFAULT_CONFIG);
      if (truth.isPlanted) {
        plantedTotal++;
        if (triggered.length > 0) plantedCaught++;
        if (band === 'Low') plantedLow++;
      }
    }

    const recall = plantedCaught / plantedTotal;

    console.log(
      `Recall: ${(recall * 100).toFixed(1)}% (${plantedCaught}/${plantedTotal}), planted in Low: ${plantedLow}`
    );

    expect(plantedTotal).toBe(60);
    expect(recall).toBeGreaterThanOrEqual(0.95);
    expect(plantedLow).toBe(0);
  });

  it('is deterministic: running seed 42 twice gives the same result', () => {
    const run1 = generateAlerts(42);
    const run2 = generateAlerts(42);
    expect(run1.alerts.length).toBe(run2.alerts.length);
    expect(run1.alerts[0].alertId).toBe(run2.alerts[0].alertId);
    expect(run1.alerts[0].transactions[0].txnId).toBe(run2.alerts[0].transactions[0].txnId);
    expect(run1.alerts[0].transactions[0].amountInr).toBe(run2.alerts[0].transactions[0].amountInr);
  });
});
