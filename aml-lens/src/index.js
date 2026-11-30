// Main entry point: exports the Forge resolver/action handler.
// All resolvers and actions are routed through here.
// TR-008: role check is in each resolver before any work is done.

import Resolver from '@forge/resolver';
import { safeMessage } from './errors.js';
import { logger } from './logger.js';
import { requireRole } from './auth/roles.js';

// Resolvers
import { getAssessment, saveEditedNote } from './resolvers/alerts.js';
import { recordDecision } from './resolvers/decisions.js';
import { listAudit } from './resolvers/audit.js';
import { runEvaluation } from './resolvers/evaluation.js';
import { seedAlerts, getConfig, updateConfig } from './resolvers/admin.js';

// Agent actions
import { getAlertContext, submitDraftNote } from './agent/actions.js';

const resolver = new Resolver();

// --- Analyst resolvers ---

resolver.define('getAssessment', async ({ payload, context }) => {
  try {
    await requireRole(context.accountId, 'Analyst');
    return { ok: true, data: await getAssessment(payload.issueKey) };
  } catch (err) {
    logger.error('resolver_error', { resolver: 'getAssessment', code: err.code, message: err.message });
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

resolver.define('recordDecision', async ({ payload, context }) => {
  try {
    await requireRole(context.accountId, 'Analyst');
    // Fetch the reviewer's display name from Jira.
    const reviewerName = context.displayName || 'Unknown reviewer';
    return {
      ok: true,
      data: await recordDecision(payload, context.accountId, reviewerName),
    };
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

// --- Agent actions ---

resolver.define('aml-lens-get-alert-context', async ({ payload, context }) => {
  try {
    // Agent actions use the invoking user's role.
    await requireRole(context.accountId, 'Analyst');
    return { ok: true, data: await getAlertContext(payload.issueKey) };
  } catch (err) {
    logger.error('action_error', { action: 'get-alert-context', code: err.code });
    return { ok: false, error: safeMessage(err) };
  }
});

resolver.define('aml-lens-submit-draft-note', async ({ payload, context }) => {
  try {
    await requireRole(context.accountId, 'Analyst');
    return { ok: true, data: await submitDraftNote(payload.issueKey, payload.noteText) };
  } catch (err) {
    logger.error('action_error', { action: 'submit-draft-note', code: err.code });
    return { ok: false, error: safeMessage(err) };
  }
});

export const handler = resolver.getDefinitions();
