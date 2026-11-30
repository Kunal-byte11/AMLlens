import { describe, it, expect, jest, beforeEach } from '@jest/globals';

describe('storage/store', () => {
  let getItem, setItem, listByPrefix, deleteItem;
  let kvsMock;

  beforeEach(async () => {
    jest.resetModules();
    const db = new Map();
    kvsMock = {
      get: jest.fn((k) => Promise.resolve(db.get(k))),
      set: jest.fn((k, v) => {
        db.set(k, v);
        return Promise.resolve();
      }),
      delete: jest.fn((k) => {
        db.delete(k);
        return Promise.resolve();
      }),
      query: jest.fn(),
    };
    jest.unstable_mockModule('@forge/kvs', () => ({
      kvs: kvsMock,
      WhereConditions: {
        beginsWith: (prefix) => ({ type: 'BEGINS_WITH', value: prefix }),
      },
    }));
    ({ getItem, setItem, listByPrefix, deleteItem } = await import('../../src/storage/store.js'));
  });

  it('gets, sets, and deletes items', async () => {
    await setItem('config:current', { version: 'v1.0' });
    expect(await getItem('config:current')).toEqual({ version: 'v1.0' });
    await deleteItem('config:current');
    expect(await getItem('config:current')).toBeUndefined();
  });

  it('maintains index for alert: and audit: keys and falls back when query fails', async () => {
    await setItem('alert:AML-1', { alertId: 'A-1' });
    await setItem('audit:AML-1:1:abc', { decision: 'CLOSE' });

    kvsMock.query.mockImplementation(() => {
      throw new Error('query unavailable');
    });

    const alerts = await listByPrefix('alert:');
    expect(alerts).toEqual([{ key: 'alert:AML-1', value: { alertId: 'A-1' } }]);
  });

  it('paginates through kvs.query() cursors', async () => {
    const queryChain = {
      where: jest.fn().mockReturnThis(),
      limit: jest.fn().mockReturnThis(),
      cursor: jest.fn().mockReturnThis(),
      getMany: jest
        .fn()
        .mockResolvedValueOnce({ results: [{ key: 'alert:AML-1', value: 1 }], nextCursor: 'c1' })
        .mockResolvedValueOnce({
          results: [{ key: 'alert:AML-2', value: 2 }],
          nextCursor: undefined,
        }),
    };
    kvsMock.query.mockReturnValue(queryChain);

    const results = await listByPrefix('alert:');
    expect(results).toHaveLength(2);
    expect(queryChain.cursor).toHaveBeenCalledWith('c1');
  });
});
