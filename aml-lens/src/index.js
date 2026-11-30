// Main entry point.
// UI Kit 2: the same function handles both resolver (invoke) calls and UI rendering.
// Forge routes to this handler for all modules.

import ResolverModule from '@forge/resolver';
import { asApp, route } from '@forge/api';
import { safeMessage } from './errors.js';
import { logger } from './logger.js';
import { requireRole } from './auth/roles.js';

import { getAssessment, saveEditedNote } from './resolvers/alerts.js';
import { recordDecision } from './resolvers/decisions.js';
import { listAudit } from './resolvers/audit.js';
import { runEvaluation } from './resolvers/evaluation.js';
import { seedAlerts, getConfig, updateConfig } from './resolvers/admin.js';
import { getAlertContext, submitDraftNote } from './agent/actions.js';

const Resolver = typeof ResolverModule === 'function' ? ResolverModule : ResolverModule.default;
const resolver = new Resolver();

// --- Analyst resolvers ---

resolver.define('getAssessment', async ({ payload, context }) => {
  try {
    await requireRole(context.accountId, 'Analyst');
    return { ok: true, data: await getAssessment(payload.issueKey) };
  } catch (err) {
    logger.error('resolver_error', { resolver: 'getAssessment', code: err.code });
    return { ok: false, error: safeMessage(err) };
  }
});

resolver.define('saveEditedNote', async ({ payload, context }) => {
  try {
    await requireRole(context.accountId, 'Analyst');
    return { ok: true, data: await saveEditedNote(payload.issueKey, payload.text) };
  } catch (err) {
    logger.error('resolver_error', { resolver: 'saveEditedNote', code: err.code });
    return { ok: false, error: safeMessage(err) };
  }
});

async function fetchDisplayName(accountId) {
  if (!accountId) return 'Unknown reviewer';
  try {
    const res = await asApp().requestJira(route`/rest/api/3/user?accountId=${accountId}`, {
      method: 'GET',
    });
    if (!res.ok) return 'Unknown reviewer';
    const user = await res.json();
    return user.displayName || 'Unknown reviewer';
  } catch {
    return 'Unknown reviewer';
  }
}

resolver.define('recordDecision', async ({ payload, context }) => {
  try {
    await requireRole(context.accountId, 'Analyst');
    const reviewerName = context.displayName || (await fetchDisplayName(context.accountId));
    return { ok: true, data: await recordDecision(payload, context.accountId, reviewerName) };
  } catch (err) {
    logger.error('resolver_error', { resolver: 'recordDecision', code: err.code });
    return { ok: false, error: safeMessage(err) };
  }
});

// --- Manager resolvers ---

resolver.define('listAudit', async ({ payload, context }) => {
  try {
    await requireRole(context.accountId, 'Manager');
    return { ok: true, data: await listAudit(payload) };
  } catch (err) {
    logger.error('resolver_error', { resolver: 'listAudit', code: err.code });
    return { ok: false, error: safeMessage(err) };
  }
});

resolver.define('runEvaluation', async ({ payload: _payload, context }) => {
  try {
    await requireRole(context.accountId, 'Manager');
    return { ok: true, data: await runEvaluation() };
  } catch (err) {
    logger.error('resolver_error', { resolver: 'runEvaluation', code: err.code });
    return { ok: false, error: safeMessage(err) };
  }
});

// --- Admin resolvers ---

resolver.define('seedAlerts', async ({ payload, context }) => {
  try {
    await requireRole(context.accountId, 'Admin');
    return {
      ok: true,
      data: await seedAlerts(payload.projectKey || 'AML', payload.batchSize || 10),
    };
  } catch (err) {
    logger.error('resolver_error', { resolver: 'seedAlerts', code: err.code });
    return { ok: false, error: safeMessage(err) };
  }
});

resolver.define('getConfig', async ({ payload: _payload, context }) => {
  try {
    await requireRole(context.accountId, 'Admin');
    return { ok: true, data: await getConfig() };
  } catch (err) {
    logger.error('resolver_error', { resolver: 'getConfig', code: err.code });
    return { ok: false, error: safeMessage(err) };
  }
});

resolver.define('updateConfig', async ({ payload, context }) => {
  try {
    await requireRole(context.accountId, 'Admin');
    return { ok: true, data: await updateConfig(payload.changes) };
  } catch (err) {
    logger.error('resolver_error', { resolver: 'updateConfig', code: err.code });
    return { ok: false, error: safeMessage(err) };
  }
});

// --- Agent action handlers ---
// Rovo action invocations receive (payload, context) directly rather than @forge/resolver's { call, context }.

export async function getAlertContextHandler(payload = {}, context = {}) {
  try {
    const accountId = context?.principal?.accountId || context?.accountId;
    await requireRole(accountId, 'Analyst');
    const issueKey = payload?.issueKey || payload?.context?.jira?.issueKey;
    return { ok: true, data: await getAlertContext(issueKey) };
  } catch (err) {
    logger.error('action_error', { action: 'get-alert-context', code: err.code });
    return { ok: false, error: safeMessage(err) };
  }
}

export async function submitDraftNoteHandler(payload = {}, context = {}) {
  try {
    const accountId = context?.principal?.accountId || context?.accountId;
    await requireRole(accountId, 'Analyst');
    const issueKey = payload?.issueKey || payload?.context?.jira?.issueKey;
    return { ok: true, data: await submitDraftNote(issueKey, payload?.noteText) };
  } catch (err) {
    logger.error('action_error', { action: 'submit-draft-note', code: err.code });
    return { ok: false, error: safeMessage(err) };
  }
}

export const handler = resolver.getDefinitions();
