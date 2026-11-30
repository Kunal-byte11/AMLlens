// Resolver: runEvaluation.
// Manager role required. Reads truth:* keys (only this resolver may do so).
// Runs the engine over all seeded alerts and reports recall and queue reduction.

import { getItem, listByPrefix } from '../storage/store.js';
import { keys } from '../storage/keys.js';
import { scoreAlert } from '../engine/score.js';
import { InternalError } from '../errors.js';
import { logger } from '../logger.js';

/**
 * Runs the evaluation and returns metrics.
 * @returns {{
 *   recall: number,
 *   plantedTotal: number,
 *   plantedCaught: number,
 *   benignTotal: number,
 *   benignLow: number,
 *   plantedLow: number,
 *   perRule: object[]
 * }}
 */
export async function runEvaluation() {
  const config =
    (await getItem(keys.config())) || (await import('../engine/config.js')).DEFAULT_CONFIG;

  // Load all alert records.
  const alertResults = await listByPrefix('alert:');
  const alerts = alertResults.map((r) => r.value).filter(Boolean);

  if (alerts.length === 0) {
    throw new InternalError('No seeded alerts found. Run seeding first.');
  }

  let plantedTotal = 0;
  let plantedCaught = 0;
  let plantedLow = 0;
  let benignTotal = 0;
  let benignLow = 0;

  const perRuleCounts = {
    R1: { planted: 0, caught: 0 },
    R2: { planted: 0, caught: 0 },
    R3: { planted: 0, caught: 0 },
  };

  for (const alert of alerts) {
    // Only this resolver may read truth:*.
    const truth = await getItem(keys.truth(alert.alertId));
    if (!truth) continue;

    const { band, triggered } = scoreAlert(alert, config);
    const isLow = band === 'Low';
    const isTriggered = triggered.length > 0;

    if (truth.isPlanted) {
      plantedTotal++;
      if (isTriggered) plantedCaught++;
      if (isLow) plantedLow++;

      // Per-rule counts: count by the planted pattern.
      const pattern = truth.pattern || '';
      for (const rule of ['R1', 'R2', 'R3']) {
        if (pattern.includes(rule)) {
          perRuleCounts[rule].planted++;
          if (triggered.some((t) => t.rule === rule)) {
            perRuleCounts[rule].caught++;
          }
        }
      }
    } else {
      benignTotal++;
      if (isLow) benignLow++;
    }
  }

  const recall = plantedTotal > 0 ? plantedCaught / plantedTotal : 0;

  logger.info('evaluation_complete', {
    plantedTotal,
    plantedCaught,
    plantedLow,
    benignTotal,
    benignLow,
  });

  return {
    recall: parseFloat(recall.toFixed(4)),
    plantedTotal,
    plantedCaught,
    benignTotal,
    benignLow,
    plantedLow,
    perRule: Object.entries(perRuleCounts).map(([rule, counts]) => ({
      rule,
      planted: counts.planted,
      caught: counts.caught,
      recall: counts.planted > 0 ? parseFloat((counts.caught / counts.planted).toFixed(4)) : null,
    })),
  };
}
