// Rule R3: Amount spike.
// Flags any transaction >= r3SpikeMult * median of the customer's prior transactions
// in the last r3LookbackDays, AND >= r3AbsMinInr.
// Requires at least r3MinHistoryCount prior transactions to compute the median.
// "Prior" means transactions dated before the transaction being tested (using the
// transaction list as a proxy for all customer history).
// Pure function: no I/O, no AI calls, no imports from @forge/*.

function median(values) {
  if (values.length === 0) return 0;
  const sorted = [...values].sort((a, b) => a - b);
  const mid = Math.floor(sorted.length / 2);
  return sorted.length % 2 === 0 ? (sorted[mid - 1] + sorted[mid]) / 2 : sorted[mid];
}

/**
 * @param {object[]} transactions - All transactions on the alert.
 * @param {object} config - Engine config.
 * @returns {{ triggered: boolean, txnIds: string[], params: object, observation?: string }}
 */
export function checkR3(transactions, config) {
  const { r3SpikeMult, r3AbsMinInr, r3LookbackDays, r3MinHistoryCount } = config;

  const lookbackMs = r3LookbackDays * 24 * 60 * 60 * 1000;
  const sorted = [...transactions].sort((a, b) => new Date(a.date) - new Date(b.date));

  const flagged = [];

  for (let i = 0; i < sorted.length; i++) {
    const txn = sorted[i];
    const txnTime = new Date(txn.date).getTime();

    // Build history: transactions before this one, within lookback window.
    const history = sorted
      .slice(0, i)
      .filter((t) => txnTime - new Date(t.date).getTime() <= lookbackMs);

    if (history.length < r3MinHistoryCount) {
      // Not enough history to flag this transaction.
      continue;
    }

    const med = median(history.map((t) => t.amountInr));
    const threshold = med * r3SpikeMult;

    if (txn.amountInr >= threshold && txn.amountInr >= r3AbsMinInr) {
      flagged.push({ txn, med, threshold });
    }
  }

  if (flagged.length > 0) {
    return {
      triggered: true,
      txnIds: flagged.map((f) => f.txn.txnId),
      params: {
        spikeMult: r3SpikeMult,
        absMinInr: r3AbsMinInr,
        lookbackDays: r3LookbackDays,
        medians: flagged.map((f) => ({ txnId: f.txn.txnId, median: Math.round(f.med) }),
        ),
      },
    };
  }

  // Check if the last transaction simply lacked history.
  const lastTxn = sorted[sorted.length - 1];
  if (lastTxn) {
    const txnTime = new Date(lastTxn.date).getTime();
    const history = sorted
      .slice(0, sorted.length - 1)
      .filter((t) => txnTime - new Date(t.date).getTime() <= lookbackMs);
    if (history.length < r3MinHistoryCount) {
      return {
        triggered: false,
        txnIds: [],
        params: { spikeMult: r3SpikeMult, absMinInr: r3AbsMinInr, lookbackDays: r3LookbackDays },
        observation: 'insufficient history',
      };
    }
  }

  return {
    triggered: false,
    txnIds: [],
    params: { spikeMult: r3SpikeMult, absMinInr: r3AbsMinInr, lookbackDays: r3LookbackDays },
  };
}
