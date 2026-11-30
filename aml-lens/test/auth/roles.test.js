import { describe, it, expect, jest, beforeEach } from '@jest/globals';

// We mock @forge/api so this test runs outside the Forge runtime.
jest.unstable_mockModule('@forge/api', () => ({
  requestJira: jest.fn(),
}));

describe('getRole', () => {
  let getRole, requireRole;
  let requestJira;

  beforeEach(async () => {
    jest.resetModules();
    const forgeMod = await import('@forge/api');
    requestJira = forgeMod.requestJira;
    ({ getRole, requireRole } = await import('../../src/auth/roles.js'));
  });

  function mockGroups(groups) {
    // Returns true for group names that contain the account ID in their values.
    requestJira.mockImplementation(async (url) => {
      const match = url.match(/groupname=([^&]+)/);
      const groupName = match ? decodeURIComponent(match[1]) : '';
      const members = groups[groupName] || [];
      return {
        json: async () => ({ values: members.map((id) => ({ accountId: id })) }),
      };
    });
  }

  it('returns Admin for a user in aml-admins', async () => {
    mockGroups({ 'aml-admins': ['acc-001'], 'aml-managers': [], 'aml-analysts': ['acc-001'] });
    expect(await getRole('acc-001')).toBe('Admin');
  });

  it('returns Manager for a user in aml-managers but not aml-admins', async () => {
    mockGroups({ 'aml-admins': [], 'aml-managers': ['acc-002'], 'aml-analysts': ['acc-002'] });
    expect(await getRole('acc-002')).toBe('Manager');
  });

  it('returns Analyst for a user in aml-analysts only', async () => {
    mockGroups({ 'aml-admins': [], 'aml-managers': [], 'aml-analysts': ['acc-003'] });
    expect(await getRole('acc-003')).toBe('Analyst');
  });

  it('returns null for a user in no groups', async () => {
    mockGroups({ 'aml-admins': [], 'aml-managers': [], 'aml-analysts': [] });
    expect(await getRole('acc-nobody')).toBeNull();
  });

  it('returns null for empty accountId', async () => {
    expect(await getRole('')).toBeNull();
  });
});

describe('requireRole', () => {
  let requireRole;
  let requestJira;

  beforeEach(async () => {
    jest.resetModules();
    const forgeMod = await import('@forge/api');
    requestJira = forgeMod.requestJira;
    ({ requireRole } = await import('../../src/auth/roles.js'));
  });

  function mockAnalyst(accountId) {
    requestJira.mockImplementation(async (url) => {
      const isAnalysts = url.includes('aml-analysts');
      return {
        json: async () => ({
          values: isAnalysts ? [{ accountId }] : [],
        }),
      };
    });
  }

  it('passes for an Analyst requiring Analyst', async () => {
    mockAnalyst('acc-003');
    await expect(requireRole('acc-003', 'Analyst')).resolves.toBe('Analyst');
  });

  it('throws E_FORBIDDEN for an Analyst requiring Manager', async () => {
    mockAnalyst('acc-003');
    await expect(requireRole('acc-003', 'Manager')).rejects.toThrow(/requires the Manager role/);
  });

  it('throws E_FORBIDDEN for a user in no group', async () => {
    requestJira.mockResolvedValue({ json: async () => ({ values: [] }) });
    await expect(requireRole('acc-nobody', 'Analyst')).rejects.toThrow(/aml-analysts group/);
  });
});
