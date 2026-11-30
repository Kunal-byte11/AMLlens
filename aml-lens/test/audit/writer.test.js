import { describe, it, expect, jest, beforeEach } from '@jest/globals';
import { hashNote } from '../../src/audit/writer.js';

// Mock the store module so writeAudit doesn't need a real KVS.
jest.unstable_mockModule('../../src/storage/store.js', () => ({
  setItem: jest.fn().mockResolvedValue(undefined),
  getItem: jest.fn().mockResolvedValue(null),
  listByPrefix: jest.fn().mockResolvedValue([]),
}));

describe('hashNote', () => {
  it('returns null for null input', () => {
    expect(hashNote(null)).toBeNull();
  });

  it('returns null for empty string', () => {
    expect(hashNote('')).toBeNull();
  });

  it('returns a 64-char hex string for a valid note', () => {
    const h = hashNote('This is a test note.');
    expect(h).toMatch(/^[a-f0-9]{64}$/);
  });

  it('is deterministic', () => {
    const a = hashNote('Same note');
    const b = hashNote('Same note');
    expect(a).toBe(b);
  });

  it('normalises whitespace before hashing', () => {
    const a = hashNote('  hello   world  ');
    const b = hashNote('hello world');
    expect(a).toBe(b);
  });

  it('produces different hashes for different texts', () => {
    expect(hashNote('Note A')).not.toBe(hashNote('Note B'));
  });
});

describe('writeAudit', () => {
  let writeAudit;
  let storeMock;

  beforeEach(async () => {
    jest.resetModules();
    storeMock = {
      setItem: jest.fn().mockResolvedValue(undefined),
      getItem: jest.fn().mockResolvedValue(null),
      listByPrefix: jest.fn().mockResolvedValue([]),
    };
    jest.unstable_mockModule('../../src/storage/store.js', () => storeMock);
    ({ writeAudit } = await import('../../src/audit/writer.js'));
  });

  const validRecord = {
    issueKey: 'AML-1',
    alertId: 'ALERT-00001',
    reviewerAccountId: 'acc-001',
    reviewerName: 'Test User',
    decidedAt: new Date().toISOString(),
    decision: 'CLOSE',
    reason: 'No suspicious activity found after review.',
    evidenceTxnIds: [],
    riskScore: 25,
    riskBand: 'Low',
    rulesVersion: 'v1.0',
  };

  it('writes a record and returns the KVS key', async () => {
    const key = await writeAudit(validRecord);
    expect(key).toMatch(/^audit:AML-1:/);
    expect(storeMock.setItem).toHaveBeenCalledTimes(1);
  });

  it('throws E_VALIDATION on a missing required field', async () => {
    const bad = { ...validRecord };
    delete bad.decision;
    await expect(writeAudit(bad)).rejects.toThrow(/missing required field/);
  });

  it('throws E_VALIDATION on a reason shorter than 20 chars', async () => {
    const bad = { ...validRecord, reason: 'Too short' };
    await expect(writeAudit(bad)).rejects.toThrow(/at least 20 characters/);
  });

  it('throws E_VALIDATION on an invalid decision value', async () => {
    const bad = { ...validRecord, decision: 'APPROVE' };
    await expect(writeAudit(bad)).rejects.toThrow(/Invalid decision/);
  });

  it('sets draftEdited=false when draft and final hashes match', async () => {
    const text = 'The note text that is shared.';
    const hash = hashNote(text);
    const rec = { ...validRecord, draftHash: hash, finalNote: text };
    await writeAudit(rec);
    const written = storeMock.setItem.mock.calls[0][1];
    expect(written.draftEdited).toBe(false);
  });

  it('sets draftEdited=true when draft and final hashes differ', async () => {
    const rec = {
      ...validRecord,
      draftHash: hashNote('Original draft.'),
      finalNote: 'Edited version of the note.',
    };
    await writeAudit(rec);
    const written = storeMock.setItem.mock.calls[0][1];
    expect(written.draftEdited).toBe(true);
  });

  it('no update or delete function is exported', async () => {
    const mod = await import('../../src/audit/writer.js');
    expect(mod.updateAudit).toBeUndefined();
    expect(mod.deleteAudit).toBeUndefined();
  });
});
