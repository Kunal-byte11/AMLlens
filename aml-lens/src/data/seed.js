// Seeder: creates Jira issues and writes alert/truth data to KVS.
// Admin-only. Idempotent via meta:seed. Batches of up to 10 (TR-004).
// Never runs outside the Admin role check in the resolver.

import { requestJira } from '@forge/api';
import { generateAlerts } from './generator.js';
import { getItem, setItem } from '../storage/store.js';
import { keys } from '../storage/keys.js';
import { DEFAULT_CONFIG } from '../engine/config.js';
import { InternalError } from '../errors.js';
import { logger } from '../logger.js';

/**
 * Seeds up to batchSize new alerts as Jira issues.
 * Returns { created, total, done }.
 *
 * @param {string} projectKey - Jira project key (e.g. 'AML').
 * @param {number} batchSize - Number of alerts to create this call (max 10).
 */
export async function seedAlerts(projectKey = 'AML', batchSize = 10) {
  if (batchSize > 10) batchSize = 10;

  const { alerts, truths } = generateAlerts(42, projectKey);
  const totalAlerts = alerts.length;

  // Load seed state for idempotency.
  let seedMeta = await getItem(keys.metaSeed());
  if (!seedMeta) {
    seedMeta = { seededAlertIds: [], lastBatchAt: null };
  }

  const seededSet = new Set(seedMeta.seededAlertIds);
  const remaining = alerts.filter((a) => !seededSet.has(a.alertId));

  if (remaining.length === 0) {
    logger.info('seed_already_done', { total: totalAlerts });
    return { created: 0, total: totalAlerts, done: true };
  }

  const batch = remaining.slice(0, batchSize);
  let created = 0;

  for (const alert of batch) {
    const truth = truths.find((t) => t.alertId === alert.alertId);
    try {
      // Create the Jira issue.
      const issueRes = await requestJira(`/rest/api/3/issue`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          fields: {
            project: { key: projectKey },
            summary: `AML Alert: ${alert.alertId} - ${alert.triggerReason}`,
            description: {
              type: 'doc',
              version: 1,
              content: [{
                type: 'paragraph',
                content: [{
                  type: 'text',
                  text: `Synthetic AML alert for customer ${alert.customerRef}. Created by AML Lens seeder.`,
                }],
              }],
            },
            issuetype: { name: 'Task' },
            labels: ['synthetic', 'aml-lens'],
          },
        }),
      });

      if (!issueRes.ok) {
        const body = await issueRes.text();
        logger.error('jira_create_failed', { alertId: alert.alertId, status: issueRes.status, body });
        continue;
      }

      const issueData = await issueRes.json();
      const issueKey = issueData.key;

      // Update the alert with the actual Jira-assigned issue key.
      const alertRecord = { ...alert, issueKey };

      // Write alert and truth to KVS.
      await setItem(keys.alert(issueKey), alertRecord);
      await setItem(keys.truth(alert.alertId), truth);

      seededSet.add(alert.alertId);
      created++;
      logger.info('alert_seeded', { alertId: alert.alertId, issueKey });
    } catch (err) {
      logger.error('seed_error', { alertId: alert.alertId, message: err.message });
      // Continue with the batch; next run picks up from here.
    }
  }

  // Write config if first time seeding.
  const existingConfig = await getItem(keys.config());
  if (!existingConfig) {
    await setItem(keys.config(), DEFAULT_CONFIG);
  }

  // Persist updated seed meta.
  seedMeta.seededAlertIds = [...seededSet];
  seedMeta.lastBatchAt = new Date().toISOString();
  await setItem(keys.metaSeed(), seedMeta);

  const done = seededSet.size >= totalAlerts;
  logger.info('seed_batch_complete', { created, total: totalAlerts, seeded: seededSet.size, done });

  return { created, total: totalAlerts, done };
}
