// Risk scorer: combines rule outputs into a single score, band, and evidence timeline.
// Pure function: no I/O, no AI calls, no imports from @forge/*.
// TR-001: scoring logic lives only here and in the rules.

import { checkR1 } from './rules/structuring.js';
import { checkR2 } from './rules/velocity.js';
import { checkR3 } from './rules/spike.js';
import { scoreToBand, DEFAULT_CONFIG } from './config.js';

/**
 * Score an alert and build the evidence timeline.
 *
 * @param {object} alert - The alert object (from alert:{issueKey} KVS entry).
 * @param {object} [config] - Engine config. Defaults to DEFAULT_CONFIG.
 * @returns {{
 *   score: number,
 *   band: string,
 *   rulesVersion: string,
 *   triggered: Array<{rule, clauseId, params, txnIds}>,
 *   timeline: Array<{txnId, date, amountInr, type, narration, observation, flagRules}>
 * }}
 */
export function scoreAlert(alert, config = DEFAULT_CONFIG) {
  const { transactions = [] } = alert;
  const { weights, clauseMap, bands } = config;

  const r1 = checkR1(transactions, config);
  const r2 = checkR2(transactions, config);
  const r3 = checkR3(transactions, config);

  const triggered = [];
  if (r1.triggered) {
    triggered.push({ rule: 'R1', clauseId: clauseMap.R1, params: r1.params, txnIds: r1.txnIds });
  }
  if (r2.triggered) {
    triggered.push({ rule: 'R2', clauseId: clauseMap.R2, params: r2.params, txnIds: r2.txnIds });
  }
  if (r3.triggered) {
    triggered.push({ rule: 'R3', clauseId: clauseMap.R3, params: r3.params, txnIds: r3.txnIds });
  }

  // Sum triggered weights, cap at 100.
  const rawScore = triggered.reduce((sum, t) => sum + (weights[t.rule] || 0), 0);
  const score = Math.min(rawScore, 100);
  const band = scoreToBand(score, bands);

  // Build a set of flagged txnId -> rules for fast lookup.
  const txnFlags = {};
  for (const t of triggered) {
    for (const id of t.txnIds) {
      if (!txnFlags[id]) txnFlags[id] = [];
      txnFlags[id].push(t.rule);
    }
  }

  // Build timeline, sorted by date ascending.
  const sorted = [...transactions].sort((a, b) => new Date(a.date) - new Date(b.date));
  const timeline = sorted.map((txn) => {
    const flagRules = txnFlags[txn.txnId] || [];
    const observation = buildObservation(txn, flagRules, config);
    return {
      txnId: txn.txnId,
      date: txn.date,
      amountInr: txn.amountInr,
      type: txn.type,
      // Narration is untrusted input - pass through for display only.
      narration: txn.narration,
      observation,
      flagRules,
    };
  });

  return {
    score,
    band,
    rulesVersion: config.version,
    triggered,
    timeline,
  };
}

function buildObservation(txn, flagRules, config) {
  const parts = [];
  if (flagRules.includes('R1')) {
    const pct = (
      ((config.reportingThresholdInr - txn.amountInr) / config.reportingThresholdInr) *
      100
    ).toFixed(0);
    parts.push(
      `Below INR ${config.reportingThresholdInr.toLocaleString('en-IN')} threshold by ${pct}%`
    );
  }
  if (flagRules.includes('R2')) {
    parts.push('Part of a transaction burst');
  }
  if (flagRules.includes('R3')) {
    parts.push('Unusually large relative to customer history');
  }
  return parts.length > 0 ? parts.join('; ') : '';
}
