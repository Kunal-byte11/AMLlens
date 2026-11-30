import { describe, it, expect, jest, beforeEach } from '@jest/globals';

const routeMock = (strings, ...vals) =>
  strings.reduce(
    (acc, s, i) => acc + s + (vals[i] !== undefined ? encodeURIComponent(vals[i]) : ''),
    ''
  );

const asUserRequestJira = jest.fn();

const asAppRequestJira = jest.fn();

// We mock @forge/api so this test runs outside the Forge runtime.
jest.unstable_mockModule('@forge/api', () => ({
  requestJira: asAppRequestJira,
  asApp: () => ({ requestJira: asAppRequestJira }),
  asUser: () => ({ requestJira: asUserRequestJira }),
  route: routeMock,
}));

describe('getRole', () => {
  let getRole;
  let requestJira;

  beforeEach(async () => {
    jest.resetModules();
    asUserRequestJira.mockReset();
    const forgeMod = await import('@forge/api');
    requestJira = forgeMod.requestJira;
    ({ getRole } = await import('../../src/auth/roles.js'));
  });

  function mockUserGroups(userGroupMap) {
    requestJira.mockImplementation(async (url) => {
      const match = url.match(/accountId=([^&]+)/);
      const accountId = match ? decodeURIComponent(match[1]) : '';
      const names = userGroupMap[accountId] || [];
      return {
        ok: true,
        json: async () => names.map((name) => ({ name })),
      };
    });
  }

  it('returns Admin for a user in aml-admins', async () => {
    mockUserGroups({ 'acc-001': ['aml-admins', 'aml-analysts'] });
    expect(await getRole('acc-001')).toBe('Admin');
  });

  it('returns Manager for a user in aml-managers but not aml-admins', async () => {
    mockUserGroups({ 'acc-002': ['aml-managers', 'aml-analysts'] });
    expect(await getRole('acc-002')).toBe('Manager');
  });

  it('returns Analyst for a user in aml-analysts only', async () => {
    mockUserGroups({ 'acc-003': ['aml-analysts'] });
    expect(await getRole('acc-003')).toBe('Analyst');
  });

  it('returns null for a user in no groups', async () => {
    mockUserGroups({ 'acc-nobody': [] });
    expect(await getRole('acc-nobody')).toBeNull();
  });

  it('returns null for empty accountId', async () => {
    expect(await getRole('')).toBeNull();
  });

  it('falls back to /myself/groups via asUser() if /user/groups returns non-OK', async () => {
    requestJira.mockResolvedValue({ ok: false, status: 401 });
    asUserRequestJira.mockResolvedValue({
      ok: true,
      json: async () => [{ name: 'aml-analysts' }],
    });
    expect(await getRole('acc-003')).toBe('Analyst');
  });
});

describe('requireRole', () => {
  let requireRole;
  let requestJira;

  beforeEach(async () => {
    jest.resetModules();
    asUserRequestJira.mockReset();
    const forgeMod = await import('@forge/api');
    requestJira = forgeMod.requestJira;
    ({ requireRole } = await import('../../src/auth/roles.js'));
  });

  function mockAnalyst() {
    requestJira.mockResolvedValue({
      ok: true,
      json: async () => [{ name: 'aml-analysts' }],
    });
  }

  it('passes for an Analyst requiring Analyst', async () => {
    mockAnalyst();
    await expect(requireRole('acc-003', 'Analyst')).resolves.toBe('Analyst');
  });

  it('throws E_FORBIDDEN for an Analyst requiring Manager', async () => {
    mockAnalyst();
    await expect(requireRole('acc-003', 'Manager')).rejects.toThrow(/requires the Manager role/);
  });

  it('throws E_FORBIDDEN for a user in no group', async () => {
    requestJira.mockResolvedValue({ ok: true, json: async () => [] });
    await expect(requireRole('acc-nobody', 'Analyst')).rejects.toThrow(/aml-analysts group/);
  });
});
