import { describe, it, expect, jest, beforeEach } from '@jest/globals';

jest.unstable_mockModule('@forge/api', () => ({
  requestJira: jest.fn(),
}));

describe('recordDecision', () => {
  let recordDecision;
  let storeMock;
  let requestJira;

  const mockAlert = {
    alertId: 'ALERT-00001',
    issueKey: 'AML-1',
    customerRef: 'CUST-01',
    customerName: 'Test',
    city: 'Mumbai',
    transactions: [
      { txnId: 'TXN-000001', date: '2026-10-01', type: 'CASH_DEPOSIT', amountInr: 95000, narration: '', counterpartyRef: '' },
    ],
    triggerReason: 'R1',
    createdAt: '2026-10-01T00:00:00Z',
  };

  const mockConfig = {
    version: 'v1.0',
    reportingThresholdInr: 100000,
    r1MinRatio: 0.9, r1MaxRatioExclusive: 1.0, r1MinCount: 3, r1WindowDays: 7,
    r2MinCount: 10, r2WindowHours: 24,
    r3SpikeMult: 5, r3AbsMinInr: 50000, r3LookbackDays: 90, r3MinHistoryCount: 5,
    weights: { R1: 40, R2: 25, R3: 30 },
    bands: { Low: 0, Medium: 30, High: 60 },
    clauseMap: { R1: 'AML-POL-3.1', R2: 'AML-POL-3.2', R3: 'AML-POL-3.3' },
    knownClauseIds: ['AML-POL-3.1', 'AML-POL-3.2', 'AML-POL-3.3', 'AML-POL-5.1', 'AML-POL-6.1'],
  };

  beforeEach(async () => {
    jest.resetModules();
    const written = {};
    storeMock = {
      getItem: jest.fn((key) => {
        if (key.startsWith('alert:')) return Promise.resolve(mockAlert);
        if (key === 'config:current') return Promise.resolve(mockConfig);
        if (key.startsWith('draft:')) return Promise.resolve(null);
        return Promise.resolve(written[key] || null);
      }),
      setItem: jest.fn((key, val) => { written[key] = val; return Promise.resolve(); }),
      listByPrefix: jest.fn().mockResolvedValue([]),
    };
    jest.unstable_mockModule('../../src/storage/store.js', () => storeMock);
    const forgeMod = await import('@forge/api');
    requestJira = forgeMod.requestJira;
    // Mock Jira transition.
    requestJira.mockResolvedValue({
      ok: true,
      json: async () => ({ transitions: [{ id: '31', name: 'Close', to: { name: 'Closed' } }] }),
    });
    ({ recordDecision } = await import('../../src/resolvers/decisions.js'));
  });

  const validPayload = {
    issueKey: 'AML-1',
    decision: 'CLOSE',
    reason: 'No suspicious activity found after thorough review.',
    evidenceTxnIds: [],
  };

  it('returns an auditKey on a valid Close decision', async () => {
    const result = await recordDecision(validPayload, 'acc-001', 'Priya Nair');
    expect(result.auditKey).toMatch(/^audit:AML-1:/);
  });

  it('throws E_VALIDATION when decision is missing', async () => {
    const bad = { ...validPayload, decision: 'INVALID_OPTION' };
    await expect(recordDecision(bad, 'acc-001', 'Priya Nair')).rejects.toThrow(/Decision must be one of/);
  });

  it('throws E_VALIDATION when reason is too short', async () => {
    const bad = { ...validPayload, reason: 'Short' };
    await expect(recordDecision(bad, 'acc-001', 'Priya Nair')).rejects.toThrow(/at least 20 characters/);
  });

  it('throws E_VALIDATION for ESCALATE without evidence', async () => {
    const bad = { ...validPayload, decision: 'ESCALATE', evidenceTxnIds: [] };
    await expect(recordDecision(bad, 'acc-001', 'Priya Nair')).rejects.toThrow(/at least one piece of evidence/);
  });

  it('throws E_VALIDATION when evidence ID does not belong to the alert', async () => {
    const bad = { ...validPayload, decision: 'ESCALATE', evidenceTxnIds: ['TXN-999999'] };
    await expect(recordDecision(bad, 'acc-001', 'Priya Nair')).rejects.toThrow(/does not belong/);
  });

  it('throws E_CONFLICT when a decision already exists', async () => {
    // Simulate an existing audit record.
    storeMock.listByPrefix.mockResolvedValue([{ value: { decision: 'CLOSE' } }]);
    await expect(recordDecision(validPayload, 'acc-001', 'Priya Nair')).rejects.toThrow(/already been recorded/);
  });
});
