import React from 'react';
import { DynamicTable, Text, Lozenge } from '@forge/react';

// Formats an ISO date string as "10 Nov 2026".
function formatDate(isoDate) {
  const d = new Date(isoDate);
  return d.toLocaleDateString('en-IN', { day: '2-digit', month: 'short', year: 'numeric' });
}

// Formats an integer as "INR 95,000".
function formatAmount(amountInr) {
  return `INR ${amountInr.toLocaleString('en-IN')}`;
}

// Human-readable transaction type labels.
const TYPE_LABELS = {
  CASH_DEPOSIT: 'Cash deposit',
  CASH_WITHDRAWAL: 'Cash withdrawal',
  TRANSFER_IN: 'Transfer in',
  TRANSFER_OUT: 'Transfer out',
};

function RuleBadge({ rule }) {
  const appearances = { R1: 'removed', R2: 'moved', R3: 'inprogress' };
  return <Lozenge appearance={appearances[rule] || 'default'}>{rule}</Lozenge>;
}

export function Timeline({ timeline }) {
  if (!timeline || timeline.length === 0) {
    return <Text>No transactions on this alert.</Text>;
  }

  const head = {
    cells: [
      { key: 'date', content: 'Date', isSortable: true },
      { key: 'type', content: 'Transaction' },
      { key: 'amount', content: 'Amount (INR)', isSortable: true },
      { key: 'observation', content: 'Observation' },
      { key: 'flag', content: 'Flag' },
    ],
  };

  const rows = timeline.map((row) => ({
    key: row.txnId,
    cells: [
      { key: 'date', content: <Text>{formatDate(row.date)}</Text> },
      { key: 'type', content: <Text>{TYPE_LABELS[row.type] || row.type}</Text> },
      { key: 'amount', content: <Text>{formatAmount(row.amountInr)}</Text> },
      { key: 'observation', content: <Text>{row.observation || '—'}</Text> },
      {
        key: 'flag',
        content:
          row.flagRules && row.flagRules.length > 0 ? (
            row.flagRules.map((r) => <RuleBadge key={r} rule={r} />)
          ) : (
            <Text>—</Text>
          ),
      },
    ],
  }));

  return (
    <DynamicTable
      head={head}
      rows={rows}
      defaultSortKey="date"
      defaultSortOrder="ASC"
      emptyView={<Text>No transactions on this alert.</Text>}
    />
  );
}
