// Thin wrapper around @forge/kvs.
// All KVS access goes through here so tests can mock one module.
// TR-009: audit writer only creates; no update or delete is exported.

import { kvs } from '@forge/kvs';
import { InternalError } from '../errors.js';
import { logger } from '../logger.js';

export async function getItem(key) {
  try {
    return await kvs.get(key);
  } catch (err) {
    logger.error('kvs_get_failed', { key, message: err.message });
    throw new InternalError('Storage read failed.');
  }
}

export async function setItem(key, value) {
  try {
    await kvs.set(key, value);
  } catch (err) {
    logger.error('kvs_set_failed', { key, message: err.message });
    throw new InternalError('Storage write failed.');
  }
}

// List keys by prefix. Returns an array of matching value objects.
// KVS query API: [VERIFY exact method against @forge/kvs docs, T-005]
export async function listByPrefix(prefix) {
  try {
    // @forge/kvs query API (verify exact usage against docs)
    const result = await kvs.query().where('key', kvs.startsWith(prefix)).getMany();
    return result.results || [];
  } catch (err) {
    logger.error('kvs_query_failed', { prefix, message: err.message });
    throw new InternalError('Storage query failed.');
  }
}

// Only exposed for seeding and config updates - not for audit records.
export async function deleteItem(key) {
  try {
    await kvs.delete(key);
  } catch (err) {
    logger.error('kvs_delete_failed', { key, message: err.message });
    throw new InternalError('Storage delete failed.');
  }
}
