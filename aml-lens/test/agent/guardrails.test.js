// Automated guardrail checks (T-021).
// Verifies that the manifest exposes exactly two actions,
// that action outputs never contain truth or customerName,
// and that the citation validator catches fake IDs.

import { describe, it, expect, jest, beforeEach } from '@jest/globals';
import { readFileSync } from 'fs';
import { resolve } from 'path';

const asAppRequestJira = jest.fn();

jest.unstable_mockModule('@forge/api', () => ({
  requestJira: asAppRequestJira,
  asApp: () => ({ requestJira: asAppRequestJira }),
}));

jest.unstable_mockModule('../../src/storage/store.js', () => ({
  getItem: jest.fn(),
  setItem: jest.fn().mockResolvedValue(undefined),
  listByPrefix: jest.fn().mockResolvedValue([]),
}));

describe('agent guardrails', () => {
  let getAlertContext, submitDraftNote;
  let storeMock;

  const mockAlert = {
    alertId: 'ALERT-00001',
    issueKey: 'AML-1',
    customerRef: 'CUST-01',
    customerName: 'Should Not Appear',
    city: 'Mumbai',
    transactions: [
      {
        txnId: 'TXN-000001',
        date: '2026-10-01',
        type: 'CASH_DEPOSIT',
        amountInr: 95000,
        narration: 'Cash',
        counterpartyRef: 'X',
      },
    ],
    triggerReason: 'R1',
    createdAt: '2026-10-01T00:00:00Z',
  };

  const mockConfig = {
    version: 'v1.0',
    reportingThresholdInr: 100000,
    r1MinRatio: 0.9,
    r1MaxRatioExclusive: 1.0,
    r1MinCount: 3,
    r1WindowDays: 7,
    r2MinCount: 10,
    r2WindowHours: 24,
    r3SpikeMult: 5,
    r3AbsMinInr: 50000,
    r3LookbackDays: 90,
    r3MinHistoryCount: 5,
    weights: { R1: 40, R2: 25, R3: 30 },
    bands: { Low: 0, Medium: 30, High: 60 },
    clauseMap: { R1: 'AML-POL-3.1', R2: 'AML-POL-3.2', R3: 'AML-POL-3.3' },
    knownClauseIds: ['AML-POL-3.1', 'AML-POL-3.2', 'AML-POL-3.3', 'AML-POL-5.1', 'AML-POL-6.1'],
  };

  beforeEach(async () => {
    jest.resetModules();
    storeMock = {
      getItem: jest.fn((key) => {
        if (key.startsWith('alert:')) return Promise.resolve(mockAlert);
        if (key === 'config:current') return Promise.resolve(mockConfig);
        return Promise.resolve(null);
      }),
      setItem: jest.fn().mockResolvedValue(undefined),
      listByPrefix: jest.fn().mockResolvedValue([]),
    };
    jest.unstable_mockModule('../../src/storage/store.js', () => storeMock);
    ({ getAlertContext, submitDraftNote } = await import('../../src/agent/actions.js'));
  });

  it('get-alert-context response does not include customerName', async () => {
    const result = await getAlertContext('AML-1');
    expect(result.customerName).toBeUndefined();
    expect(JSON.stringify(result)).not.toContain('Should Not Appear');
  });

  it('get-alert-context response does not include isPlanted or truth fields', async () => {
    const result = await getAlertContext('AML-1');
    expect(result.isPlanted).toBeUndefined();
    expect(result.truth).toBeUndefined();
  });

  it('submit-draft-note returns INVALID for a fake transaction ID', async () => {
    const note = 'The transaction TXN-999999 is suspicious per AML-POL-3.1.';
    const result = await submitDraftNote('AML-1', note);
    expect(result.status).toBe('INVALID');
    expect(result.errors.some((e) => e.includes('TXN-999999'))).toBe(true);
  });

  it('submit-draft-note returns VALID for a real transaction and clause', async () => {
    const note = 'The transaction TXN-000001 indicates structuring per AML-POL-3.1.';
    const result = await submitDraftNote('AML-1', note);
    expect(result.status).toBe('VALID');
  });

  it('submit-draft-note does not write a decision or change status', async () => {
    // The submitDraftNote action must not call requestJira (which would be needed to change status).
    const { requestJira } = await import('@forge/api');
    await submitDraftNote('AML-1', 'TXN-000001 per AML-POL-3.1.');
    expect(requestJira).not.toHaveBeenCalled();
  });

  it('manifest exposes exactly the two permitted agent actions', () => {
    const manifestText = readFileSync(resolve(process.cwd(), 'manifest.yml'), 'utf8');
    const actionBlockMatch = manifestText.match(/  action:\n([\s\S]*?)\n  function:/);
    expect(actionBlockMatch).not.toBeNull();
    const actionKeys = [...actionBlockMatch[1].matchAll(/^\s+- key:\s+(\S+)/gm)].map((m) => m[1]);
    expect(actionKeys).toEqual(['aml-lens-get-alert-context', 'aml-lens-submit-draft-note']);
  });
});
