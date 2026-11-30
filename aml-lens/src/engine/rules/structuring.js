// Rule R1: Near-threshold deposits (structuring indicator).
// Flags >= r1MinCount CASH_DEPOSIT transactions within r1WindowDays,
// each between r1MinRatio and r1MaxRatioExclusive of reportingThresholdInr.
// Pure function: no I/O, no AI calls, no imports from @forge/*.

/**
 * @param {object[]} transactions - Array of transaction objects from the alert.
 * @param {object} config - Engine config (see config.js).
 * @returns {{ triggered: boolean, txnIds: string[], params: object }}
 */
export function checkR1(transactions, config) {
  const { reportingThresholdInr, r1MinRatio, r1MaxRatioExclusive, r1MinCount, r1WindowDays } =
    config;

  const lower = Math.floor(reportingThresholdInr * r1MinRatio);
  const upper = Math.floor(reportingThresholdInr * (r1MaxRatioExclusive ?? 1.0)); // exclusive

  // Filter to qualifying CASH_DEPOSIT transactions.
  const qualifying = transactions.filter(
    (t) => t.type === 'CASH_DEPOSIT' && t.amountInr >= lower && t.amountInr < upper
  );

  if (qualifying.length < r1MinCount) {
    return { triggered: false, txnIds: [], params: { lower, upper, windowDays: r1WindowDays } };
  }

  // Sort by date ascending.
  const sorted = [...qualifying].sort((a, b) => new Date(a.date) - new Date(b.date));
  const windowMs = r1WindowDays * 24 * 60 * 60 * 1000;

  // Sliding window: find any window of r1MinCount+ transactions within r1WindowDays.
  let matched = [];
  for (let i = 0; i < sorted.length; i++) {
    const start = new Date(sorted[i].date).getTime();
    const group = [sorted[i]];
    for (let j = i + 1; j < sorted.length; j++) {
      if (new Date(sorted[j].date).getTime() - start <= windowMs) {
        group.push(sorted[j]);
      }
    }
    if (group.length >= r1MinCount && group.length > matched.length) {
      matched = group;
    }
  }

  if (matched.length >= r1MinCount) {
    return {
      triggered: true,
      txnIds: matched.map((t) => t.txnId),
      params: { lower, upper, windowDays: r1WindowDays, count: matched.length },
    };
  }

  return { triggered: false, txnIds: [], params: { lower, upper, windowDays: r1WindowDays } };
}
