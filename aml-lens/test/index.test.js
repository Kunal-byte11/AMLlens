import { describe, it, expect, jest, beforeEach } from '@jest/globals';

const routeMock = (strings, ...vals) =>
  strings.reduce(
    (acc, s, i) => acc + s + (vals[i] !== undefined ? encodeURIComponent(vals[i]) : ''),
    ''
  );

describe('index entrypoint role checks and handlers', () => {
  let definitions;
  let getAlertContextHandler;
  let submitDraftNoteHandler;
  let requireRoleMock;

  beforeEach(async () => {
    jest.resetModules();
    definitions = {};
    requireRoleMock = jest.fn().mockResolvedValue('Analyst');

    jest.unstable_mockModule('@forge/resolver', () => ({
      default: class Resolver {
        define(name, fn) {
          definitions[name] = fn;
        }
        getDefinitions() {
          return definitions;
        }
      },
    }));

    const asAppRequestJira = jest
      .fn()
      .mockResolvedValue({ ok: true, json: async () => ({ displayName: 'Priya' }) });

    jest.unstable_mockModule('@forge/api', () => ({
      requestJira: asAppRequestJira,
      asApp: () => ({ requestJira: asAppRequestJira }),
      route: routeMock,
    }));

    jest.unstable_mockModule('../src/auth/roles.js', () => ({
      requireRole: requireRoleMock,
    }));

    jest.unstable_mockModule('../src/resolvers/alerts.js', () => ({
      getAssessment: jest.fn().mockResolvedValue({ score: 0, band: 'Low' }),
      saveEditedNote: jest.fn().mockResolvedValue({ draftHash: 'abc' }),
    }));

    jest.unstable_mockModule('../src/resolvers/decisions.js', () => ({
      recordDecision: jest
        .fn()
        .mockResolvedValue({ auditKey: 'audit:AML-1:1:a', statusTransition: 'OK' }),
    }));

    jest.unstable_mockModule('../src/resolvers/audit.js', () => ({
      listAudit: jest.fn().mockResolvedValue({ records: [] }),
    }));

    jest.unstable_mockModule('../src/resolvers/evaluation.js', () => ({
      runEvaluation: jest.fn().mockResolvedValue({ recall: 1 }),
    }));

    jest.unstable_mockModule('../src/resolvers/admin.js', () => ({
      seedAlerts: jest.fn().mockResolvedValue({ created: 0 }),
      getConfig: jest.fn().mockResolvedValue({ version: 'v1.0' }),
      updateConfig: jest.fn().mockResolvedValue({ version: 'v1.1' }),
    }));

    jest.unstable_mockModule('../src/agent/actions.js', () => ({
      getAlertContext: jest.fn().mockResolvedValue({ alertId: 'A-1' }),
      submitDraftNote: jest.fn().mockResolvedValue({ status: 'VALID', errors: [] }),
    }));

    const mod = await import('../src/index.js');
    getAlertContextHandler = mod.getAlertContextHandler;
    submitDraftNoteHandler = mod.submitDraftNoteHandler;
  });

  it('enforces minimum roles on every resolver and action handler', async () => {
    await definitions.getAssessment({
      payload: { issueKey: 'AML-1' },
      context: { accountId: 'u1' },
    });
    expect(requireRoleMock).toHaveBeenLastCalledWith('u1', 'Analyst');

    await definitions.listAudit({ payload: {}, context: { accountId: 'u2' } });
    expect(requireRoleMock).toHaveBeenLastCalledWith('u2', 'Manager');

    await definitions.runEvaluation({ payload: {}, context: { accountId: 'u2' } });
    expect(requireRoleMock).toHaveBeenLastCalledWith('u2', 'Manager');

    await definitions.seedAlerts({ payload: {}, context: { accountId: 'u3' } });
    expect(requireRoleMock).toHaveBeenLastCalledWith('u3', 'Admin');

    await definitions.getConfig({ payload: {}, context: { accountId: 'u3' } });
    expect(requireRoleMock).toHaveBeenLastCalledWith('u3', 'Admin');

    await definitions.updateConfig({ payload: { changes: {} }, context: { accountId: 'u3' } });
    expect(requireRoleMock).toHaveBeenLastCalledWith('u3', 'Admin');

    const ctxRes = await getAlertContextHandler(
      { issueKey: 'AML-1' },
      { principal: { accountId: 'u1' } }
    );
    expect(ctxRes.ok).toBe(true);
    expect(requireRoleMock).toHaveBeenLastCalledWith('u1', 'Analyst');

    const draftRes = await submitDraftNoteHandler(
      { issueKey: 'AML-1', noteText: 'TXN-000001 AML-POL-3.1' },
      { principal: { accountId: 'u1' } }
    );
    expect(draftRes.ok).toBe(true);
    expect(requireRoleMock).toHaveBeenLastCalledWith('u1', 'Analyst');
  });

  it('returns safe error message when role check throws E_FORBIDDEN', async () => {
    const { ForbiddenError } = await import('../src/errors.js');
    requireRoleMock.mockRejectedValueOnce(new ForbiddenError('Denied'));
    const res = await definitions.listAudit({ payload: {}, context: { accountId: 'u1' } });
    expect(res.ok).toBe(false);
    expect(res.error).toContain('E_FORBIDDEN');
  });
});
