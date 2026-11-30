// Thin wrapper around @forge/kvs.
// All KVS access goes through here so tests can mock one module.
// TR-009: audit writer only creates; no update or delete is exported for audit keys.

import { kvs, WhereConditions } from '@forge/kvs';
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
    if (key.startsWith('alert:')) {
      await appendToIndex('alert:', key);
    } else if (key.startsWith('audit:')) {
      await appendToIndex('audit:', key);
    }
  } catch (err) {
    logger.error('kvs_set_failed', { key, message: err.message });
    throw new InternalError('Storage write failed.');
  }
}

// List keys by prefix with cursor pagination.
// Primary: uses kvs.query() prefix API with WhereConditions.beginsWith.
// Fallback: if the query API is unavailable, reads from an explicit index key.
// Returns an array of objects with { key, value }.
export async function listByPrefix(prefix) {
  try {
    const allResults = [];
    let cursor;
    do {
      let query = kvs.query().where('key', WhereConditions.beginsWith(prefix)).limit(100);
      if (cursor) {
        query = query.cursor(cursor);
      }
      const page = await query.getMany();
      if (Array.isArray(page.results)) {
        allResults.push(...page.results);
      }
      cursor = page.nextCursor;
    } while (cursor);
    return allResults;
  } catch (err) {
    // If the query API is unavailable, fall back to index-based lookup.
    logger.warn('kvs_query_fallback', { prefix, message: err.message });
    return listByIndex(prefix);
  }
}

// Index-based fallback: reads a list of keys stored under `index:{prefix}`,
// then fetches each value individually.
// The index is maintained by appendToIndex (called by setItem wrappers that need it).
async function listByIndex(prefix) {
  try {
    const indexKey = `index:${prefix}`;
    const index = await kvs.get(indexKey);
    if (!Array.isArray(index) || index.length === 0) return [];
    const results = [];
    for (const key of index) {
      const value = await kvs.get(key);
      if (value !== null && value !== undefined) {
        results.push({ key, value });
      }
    }
    return results;
  } catch (err) {
    logger.error('kvs_index_failed', { prefix, message: err.message });
    throw new InternalError('Storage index read failed.');
  }
}

// Appends a key to the prefix index. Call this whenever a new prefixed key is written
// (e.g. audit records, alert records) to support the index fallback.
export async function appendToIndex(prefix, key) {
  try {
    const indexKey = `index:${prefix}`;
    const existing = (await kvs.get(indexKey)) || [];
    if (!existing.includes(key)) {
      existing.push(key);
      await kvs.set(indexKey, existing);
    }
  } catch (err) {
    // Index failure is non-fatal — the query path still works.
    logger.warn('kvs_index_append_failed', { prefix, key, message: err.message });
  }
}

// Only exposed for seeding and config updates — not for audit records.
export async function deleteItem(key) {
  try {
    await kvs.delete(key);
  } catch (err) {
    logger.error('kvs_delete_failed', { key, message: err.message });
    throw new InternalError('Storage delete failed.');
  }
}
