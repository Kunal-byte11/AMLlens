import { describe, it, expect, jest, beforeEach } from '@jest/globals';

describe('resolvers (alerts, audit, admin, evaluation)', () => {
  let storeData;
  let storeMock;

  const sampleAlert = {
    alertId: 'ALERT-00001',
    issueKey: 'AML-1',
    customerRef: 'CUST-01',
    customerName: 'Priya Test',
    city: 'Mumbai',
    triggerReason: 'R1',
    createdAt: '2026-10-01T00:00:00Z',
    transactions: [
      {
        txnId: 'TXN-000001',
        date: '2026-10-01T00:00:00Z',
        type: 'CASH_DEPOSIT',
        amountInr: 95000,
        narration: 'Cash deposit',
        counterpartyRef: 'CP-1',
      },
      {
        txnId: 'TXN-000002',
        date: '2026-10-02T00:00:00Z',
        type: 'CASH_DEPOSIT',
        amountInr: 96000,
        narration: 'Cash deposit',
        counterpartyRef: 'CP-1',
      },
      {
        txnId: 'TXN-000003',
        date: '2026-10-03T00:00:00Z',
        type: 'CASH_DEPOSIT',
        amountInr: 94000,
        narration: 'Cash deposit',
        counterpartyRef: 'CP-1',
      },
    ],
  };

  beforeEach(() => {
    jest.resetModules();
    storeData = {
      'alert:AML-1': sampleAlert,
      'truth:ALERT-00001': { alertId: 'ALERT-00001', isPlanted: true, pattern: 'R1' },
      'alert:AML-2': {
        alertId: 'ALERT-00002',
        issueKey: 'AML-2',
        customerRef: 'CUST-02',
        customerName: 'Benign',
        city: 'Pune',
        triggerReason: 'NONE',
        createdAt: '2026-10-01T00:00:00Z',
        transactions: [
          {
            txnId: 'TXN-000004',
            date: '2026-10-01T00:00:00Z',
            type: 'TRANSFER_IN',
            amountInr: 12000,
            narration: 'Salary',
            counterpartyRef: 'EMP-1',
          },
        ],
      },
      'truth:ALERT-00002': { alertId: 'ALERT-00002', isPlanted: false, pattern: 'NONE' },
    };

    storeMock = {
      getItem: jest.fn((key) => Promise.resolve(storeData[key] ?? null)),
      setItem: jest.fn((key, val) => {
        storeData[key] = val;
        return Promise.resolve();
      }),
      listByPrefix: jest.fn((prefix) => {
        const entries = Object.entries(storeData)
          .filter(([k]) => k.startsWith(prefix))
          .map(([key, value]) => ({ key, value }));
        return Promise.resolve(entries);
      }),
    };

    jest.unstable_mockModule('../../src/storage/store.js', () => storeMock);
  });

  it('getAssessment returns score, triggered rules, and timeline', async () => {
    const { getAssessment } = await import('../../src/resolvers/alerts.js');
    const assessment = await getAssessment('AML-1');
    expect(assessment.score).toBe(40);
    expect(assessment.band).toBe('Medium');
    expect(assessment.triggered[0].rule).toBe('R1');
  });

  it('getAssessment rejects invalid issue key and missing alert', async () => {
    const { getAssessment } = await import('../../src/resolvers/alerts.js');
    await expect(getAssessment('bad')).rejects.toThrow(/Invalid issue key/);
    await expect(getAssessment('AML-999')).rejects.toThrow(/No AML Lens alert/);
  });

  it('saveEditedNote validates citations and preserves agentDraftHash', async () => {
    storeData['draft:AML-1'] = {
      text: 'Initial TXN-000001 per AML-POL-3.1',
      draftHash: 'agent-hash-123',
      source: 'agent',
    };
    const { saveEditedNote } = await import('../../src/resolvers/alerts.js');
    const saved = await saveEditedNote('AML-1', 'Updated TXN-000001 per AML-POL-3.1');
    expect(saved.validation.status).toBe('VALID');
    expect(saved.agentDraftHash).toBe('agent-hash-123');
    await expect(saveEditedNote('AML-1', '   ')).rejects.toThrow(/must not be empty/);
  });

  it('listAudit filters by decision and reviewer and sorts descending', async () => {
    storeData['audit:AML-1:100:a1'] = {
      issueKey: 'AML-1',
      decision: 'ESCALATE',
      reviewerName: 'Priya Nair',
      reviewerAccountId: 'acc-1',
      decidedAt: '2026-10-01T10:00:00Z',
    };
    storeData['audit:AML-2:200:b2'] = {
      issueKey: 'AML-2',
      decision: 'CLOSE',
      reviewerName: 'Rahul Menon',
      reviewerAccountId: 'acc-2',
      decidedAt: '2026-10-02T10:00:00Z',
    };
    const { listAudit } = await import('../../src/resolvers/audit.js');
    const all = await listAudit({});
    expect(all.records.map((r) => r.issueKey)).toEqual(['AML-2', 'AML-1']);

    const escalated = await listAudit({ decision: 'ESCALATE', reviewer: 'priya' });
    expect(escalated.records).toHaveLength(1);
    expect(escalated.records[0].issueKey).toBe('AML-1');
  });

  it('getConfig and updateConfig bump version and snapshot previous config', async () => {
    const { getConfig, updateConfig } = await import('../../src/resolvers/admin.js');
    const cfg = await getConfig();
    expect(cfg.version).toBe('v1.0');

    const res = await updateConfig({ r1MinCount: 4 });
    expect(res.version).toBe('v1.1');
    expect(storeData['config:vv1.0']).toBeDefined();
    expect(storeData['config:current'].r1MinCount).toBe(4);
  });

  it('runEvaluation computes recall, benignLow, plantedLow, and perRule', async () => {
    const { runEvaluation } = await import('../../src/resolvers/evaluation.js');
    const metrics = await runEvaluation();
    expect(metrics.plantedTotal).toBe(1);
    expect(metrics.plantedCaught).toBe(1);
    expect(metrics.plantedLow).toBe(0);
    expect(metrics.benignTotal).toBe(1);
    expect(metrics.benignLow).toBe(1);
    expect(metrics.recall).toBe(1);

    storeData = {};
    await expect(runEvaluation()).rejects.toThrow(/No seeded alerts/);
  });
});
