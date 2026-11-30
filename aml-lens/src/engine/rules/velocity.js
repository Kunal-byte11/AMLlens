// Rule R2: Velocity (transaction burst).
// Flags >= r2MinCount transactions of any type within any rolling r2WindowHours window.
// Pure function: no I/O, no AI calls, no imports from @forge/*.

/**
 * @param {object[]} transactions - Array of transaction objects.
 * @param {object} config - Engine config.
 * @returns {{ triggered: boolean, txnIds: string[], params: object }}
 */
export function checkR2(transactions, config) {
  const { r2MinCount, r2WindowHours } = config;

  if (transactions.length < r2MinCount) {
    return { triggered: false, txnIds: [], params: { windowHours: r2WindowHours } };
  }

  const sorted = [...transactions].sort((a, b) => new Date(a.date) - new Date(b.date));
  const windowMs = r2WindowHours * 60 * 60 * 1000;

  let best = [];
  for (let i = 0; i < sorted.length; i++) {
    const start = new Date(sorted[i].date).getTime();
    const group = [sorted[i]];
    for (let j = i + 1; j < sorted.length; j++) {
      if (new Date(sorted[j].date).getTime() - start <= windowMs) {
        group.push(sorted[j]);
      }
    }
    if (group.length > best.length) {
      best = group;
    }
  }

  if (best.length >= r2MinCount) {
    return {
      triggered: true,
      txnIds: best.map((t) => t.txnId),
      params: { windowHours: r2WindowHours, count: best.length },
    };
  }

  return { triggered: false, txnIds: [], params: { windowHours: r2WindowHours } };
}
