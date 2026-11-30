// Resolvers: seedAlerts, getConfig, updateConfig.
// Admin role required for all.

import { seedAlerts as runSeed } from '../data/seed.js';
import { getItem, setItem } from '../storage/store.js';
import { keys } from '../storage/keys.js';
import { DEFAULT_CONFIG, validateConfig } from '../engine/config.js';
import { ValidationError } from '../errors.js';
import { logger } from '../logger.js';

/**
 * Triggers a seeding batch of up to batchSize alerts.
 */
export async function seedAlerts(projectKey = 'AML', batchSize = 10) {
  logger.info('seed_started', { projectKey, batchSize });
  return runSeed(projectKey, batchSize);
}

/**
 * Returns the current engine configuration.
 */
export async function getConfig() {
  const config = await getItem(keys.config());
  return config || DEFAULT_CONFIG;
}

/**
 * Applies changes to the engine config, creates a versioned snapshot.
 * @param {object} changes - Partial config fields to update.
 */
export async function updateConfig(changes) {
  const current = (await getItem(keys.config())) || { ...DEFAULT_CONFIG };

  // Parse current version number to increment.
  const versionMatch = (current.version || 'v1.0').match(/v(\d+)\.(\d+)/);
  const major = versionMatch ? parseInt(versionMatch[1]) : 1;
  const minor = versionMatch ? parseInt(versionMatch[2]) + 1 : 1;
  const newVersion = `v${major}.${minor}`;

  const updated = { ...current, ...changes, version: newVersion };

  // Validate before writing.
  validateConfig(updated);

  // Snapshot the previous version.
  await setItem(keys.configVersion(current.version || 'v1.0'), current);

  // Write the updated config.
  await setItem(keys.config(), updated);

  logger.info('config_updated', { from: current.version, to: newVersion });

  return { version: newVersion };
}
