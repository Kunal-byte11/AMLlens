// Citation validator (TR-007).
// Extracts TXN-\d{6} and AML-POL-\d+\.\d+ tokens from a draft note,
// checks them against the alert's actual transaction IDs and the known clause list.
// Pure function: no I/O, no imports from @forge/*.

const TXN_RE = /TXN-\d{6}/gi;
const CLAUSE_RE = /AML-POL-\d+\.\d+/gi;

/**
 * @param {string} noteText - The draft note text (treat as untrusted).
 * @param {object} alert - The alert object (must have transactions[]).
 * @param {string[]} knownClauseIds - Valid clause IDs from the config.
 * @returns {{ status: 'VALID' | 'INVALID', errors: string[] }}
 */
export function validateCitations(noteText, alert, knownClauseIds) {
  const errors = [];

  const txnMatches = [...new Set((noteText.match(TXN_RE) || []).map((s) => s.toUpperCase()))];
  const clauseMatches = [...new Set((noteText.match(CLAUSE_RE) || []).map((s) => s.toUpperCase()))];

  if (txnMatches.length === 0 && clauseMatches.length === 0) {
    errors.push(
      'No evidence cited. The note must reference at least one transaction ID or policy clause.'
    );
  }

  const alertTxnIds = new Set((alert.transactions || []).map((t) => t.txnId.toUpperCase()));
  for (const id of txnMatches) {
    if (!alertTxnIds.has(id)) {
      errors.push(`Transaction ${id} does not exist on this alert.`);
    }
  }

  const knownUpper = new Set(knownClauseIds.map((c) => c.toUpperCase()));
  for (const clause of clauseMatches) {
    if (!knownUpper.has(clause)) {
      errors.push(`Policy clause ${clause} is not a recognised clause ID.`);
    }
  }

  return {
    status: errors.length === 0 ? 'VALID' : 'INVALID',
    errors,
  };
}
