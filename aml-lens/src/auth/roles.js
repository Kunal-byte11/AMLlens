// Role resolution from Jira groups.
// A-05: aml-analysts -> Analyst, aml-managers -> Manager, aml-admins -> Admin.
// The highest matching role applies. Never cached beyond one invocation.
// TR-008: every resolver and action imports requireRole from here.

import { requestJira } from '@forge/api';
import { ForbiddenError } from '../errors.js';
import { logger } from '../logger.js';

const ROLE_GROUPS = {
  Admin: 'aml-admins',
  Manager: 'aml-managers',
  Analyst: 'aml-analysts',
};

// Role hierarchy: higher index = higher privilege.
const ROLE_ORDER = ['Analyst', 'Manager', 'Admin'];

/**
 * Returns the highest role for accountId by checking Jira group membership.
 * Returns null if the user is in none of the groups.
 * [VERIFY: Jira group membership endpoint and scope, OQ-06, T-005]
 */
export async function getRole(accountId) {
  if (!accountId) return null;

  for (const role of ['Admin', 'Manager', 'Analyst']) {
    const groupName = ROLE_GROUPS[role];
    const isMember = await isInGroup(accountId, groupName);
    if (isMember) return role;
  }
  return null;
}

async function isInGroup(accountId, groupName) {
  try {
    // [VERIFY endpoint and scope against Jira Cloud REST API docs, OQ-06]
    const response = await requestJira(
      `/rest/api/3/group/member?groupname=${encodeURIComponent(groupName)}&includeInactiveUsers=false`,
      { method: 'GET' }
    );
    const data = await response.json();
    if (!data.values) return false;
    return data.values.some((m) => m.accountId === accountId);
  } catch (err) {
    logger.warn('group_check_failed', { group: groupName, message: err.message });
    return false;
  }
}

/**
 * Throws ForbiddenError if accountId does not hold at least minRole.
 * @param {string} accountId
 * @param {string} minRole - 'Analyst', 'Manager', or 'Admin'
 */
export async function requireRole(accountId, minRole) {
  const role = await getRole(accountId);
  if (!role) {
    logger.warn('forbidden', { event: 'no_role', resolver: minRole });
    throw new ForbiddenError(
      'You do not have access to AML Lens. Ask an administrator to add you to the aml-analysts group.'
    );
  }
  const userIdx = ROLE_ORDER.indexOf(role);
  const minIdx = ROLE_ORDER.indexOf(minRole);
  if (userIdx < minIdx) {
    logger.warn('forbidden', { event: 'insufficient_role', role, required: minRole });
    throw new ForbiddenError(
      `This action requires the ${minRole} role. Your current role is ${role}.`
    );
  }
  return role;
}
