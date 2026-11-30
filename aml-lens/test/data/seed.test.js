import { describe, it, expect, jest, beforeEach } from '@jest/globals';

const routeMock = (strings, ...vals) =>
  strings.reduce(
    (acc, s, i) => acc + s + (vals[i] !== undefined ? encodeURIComponent(vals[i]) : ''),
    ''
  );

const asAppRequestJira = jest.fn();

jest.unstable_mockModule('@forge/api', () => ({
  requestJira: asAppRequestJira,
  asApp: () => ({ requestJira: asAppRequestJira }),
  route: routeMock,
}));

describe('seedAlerts', () => {
  let seedAlerts;
  let storeData;
  let requestJira;

  beforeEach(async () => {
    jest.resetModules();
    asAppRequestJira.mockReset();
    storeData = {};
    jest.unstable_mockModule('../../src/storage/store.js', () => ({
      getItem: jest.fn((k) => Promise.resolve(storeData[k] ?? null)),
      setItem: jest.fn((k, v) => {
        storeData[k] = v;
        return Promise.resolve();
      }),
      listByPrefix: jest.fn().mockResolvedValue([]),
    }));
    const forgeMod = await import('@forge/api');
    requestJira = forgeMod.requestJira;
    let issueNum = 0;
    requestJira.mockImplementation(async () => {
      const num = ++issueNum;
      return {
        ok: true,
        json: async () => ({ key: `AML-${num}` }),
      };
    });
    ({ seedAlerts } = await import('../../src/data/seed.js'));
  });

  it('creates up to 10 issues per batch and is idempotent on rerun', async () => {
    const first = await seedAlerts('AML', 25); // capped at 10
    expect(first.created).toBe(10);
    expect(first.seeded).toBe(10);
    expect(first.total).toBe(200);
    expect(first.done).toBe(false);
    expect(storeData['config:current']).toBeDefined();
    expect(storeData['alert:AML-1']).toBeDefined();

    const second = await seedAlerts('AML', 10);
    expect(second.created).toBe(10);
    expect(second.seeded).toBe(20);
  });

  it('returns done=true when all 200 alerts are already seeded', async () => {
    const { generateAlerts } = await import('../../src/data/generator.js');
    const { alerts } = generateAlerts(42, 'AML');
    storeData['meta:seed'] = {
      seededAlertIds: alerts.map((a) => a.alertId),
      lastBatchAt: '2026-11-30T00:00:00Z',
    };
    const res = await seedAlerts('AML', 10);
    expect(res).toEqual({ created: 0, seeded: 200, total: 200, done: true });
    expect(requestJira).not.toHaveBeenCalled();
  });

  it('continues past failed Jira issue creation without throwing', async () => {
    requestJira.mockResolvedValueOnce({ ok: false, status: 500, text: async () => 'err' });
    const res = await seedAlerts('AML', 2);
    expect(res.created).toBe(1);
    expect(res.seeded).toBe(1);
  });
});
