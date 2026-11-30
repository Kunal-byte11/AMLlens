// Role resolution from Jira groups.
// A-05: aml-analysts -> Analyst, aml-managers -> Manager, aml-admins -> Admin.
// The highest matching role applies. Never cached beyond one invocation.
// TR-008: every resolver and action imports requireRole from here.

import { asApp, asUser, route } from '@forge/api';
import { ForbiddenError } from '../errors.js';
import { logger } from '../logger.js';

const ROLE_GROUPS = {
  Admin: 'aml-admins',
  Manager: 'aml-managers',
  Analyst: 'aml-analysts',
};

// Role hierarchy: higher index = higher privilege.
const ROLE_ORDER = ['Analyst', 'Manager', 'Admin'];

function pickHighestRole(groupNames) {
  for (const role of ['Admin', 'Manager', 'Analyst']) {
    if (groupNames.has(ROLE_GROUPS[role])) {
      return role;
    }
  }
  return null;
}

async function fetchUserGroups(accountId) {
  try {
    const response = await asApp().requestJira(
      route`/rest/api/3/user/groups?accountId=${accountId}`,
      { method: 'GET' }
    );
    if (response.ok !== false) {
      const data = await response.json();
      if (Array.isArray(data)) {
        return new Set(data.map((g) => g.name));
      }
    } else {
      logger.warn('user_groups_status', { status: response.status });
    }
  } catch (err) {
    logger.warn('user_groups_failed', { message: err.message });
  }

  // Fallback: read the calling user's own groups via asUser() (SPIKE.md Q6).
  try {
    const response = await asUser().requestJira(route`/rest/api/3/myself/groups`, {
      method: 'GET',
    });
    if (response.ok !== false) {
      const data = await response.json();
      if (Array.isArray(data)) {
        return new Set(data.map((g) => g.name));
      }
    } else {
      logger.warn('myself_groups_status', { status: response.status });
    }
  } catch (err) {
    logger.warn('myself_groups_failed', { message: err.message });
  }

  return null;
}

/**
 * Returns the highest role for accountId by checking Jira group membership.
 * Returns null if the user is in none of the groups.
 */
export async function getRole(accountId) {
  if (!accountId) return null;
  const groupNames = await fetchUserGroups(accountId);
  if (!groupNames) return null;
  return pickHighestRole(groupNames);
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
