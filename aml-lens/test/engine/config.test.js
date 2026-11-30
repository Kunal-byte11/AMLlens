import { describe, it, expect } from '@jest/globals';
import { DEFAULT_CONFIG, validateConfig, scoreToBand } from '../../src/engine/config.js';

describe('validateConfig', () => {
  it('passes on the default config', () => {
    expect(() => validateConfig(DEFAULT_CONFIG)).not.toThrow();
  });

  it('throws E_VALIDATION on a negative threshold', () => {
    const bad = { ...DEFAULT_CONFIG, reportingThresholdInr: -1 };
    expect(() => validateConfig(bad)).toThrow(/positive integer/);
  });

  it('throws E_VALIDATION on zero threshold', () => {
    const bad = { ...DEFAULT_CONFIG, reportingThresholdInr: 0 };
    expect(() => validateConfig(bad)).toThrow(/positive integer/);
  });

  it('throws E_VALIDATION on non-integer threshold', () => {
    const bad = { ...DEFAULT_CONFIG, reportingThresholdInr: 1.5 };
    expect(() => validateConfig(bad)).toThrow(/positive integer/);
  });

  it('allows weights summing above 100 (scoring caps at 100)', () => {
    const cfg = { ...DEFAULT_CONFIG, weights: { R1: 50, R2: 50, R3: 50 } };
    expect(() => validateConfig(cfg)).not.toThrow();
  });

  it('throws on missing knownClauseIds', () => {
    const bad = { ...DEFAULT_CONFIG, knownClauseIds: [] };
    expect(() => validateConfig(bad)).toThrow(/non-empty knownClauseIds/);
  });

  it('throws on non-object config', () => {
    expect(() => validateConfig(null)).toThrow(/Config must be an object/);
  });

  it('throws on invalid r3SpikeMult and r3AbsMinInr', () => {
    expect(() => validateConfig({ ...DEFAULT_CONFIG, r3SpikeMult: 0 })).toThrow(/r3SpikeMult/);
    expect(() => validateConfig({ ...DEFAULT_CONFIG, r3AbsMinInr: -5 })).toThrow(/r3AbsMinInr/);
  });

  it('throws on invalid weights or bands', () => {
    expect(() => validateConfig({ ...DEFAULT_CONFIG, weights: { R1: 10 } })).toThrow(
      /numeric weights/
    );
    expect(() => validateConfig({ ...DEFAULT_CONFIG, bands: {} })).toThrow(/bands/);
  });
});

describe('scoreToBand', () => {
  const bands = DEFAULT_CONFIG.bands; // Low:0, Medium:30, High:60

  it('returns Low for score 0', () => expect(scoreToBand(0, bands)).toBe('Low'));
  it('returns Low for score 29', () => expect(scoreToBand(29, bands)).toBe('Low'));
  it('returns Medium for score 30', () => expect(scoreToBand(30, bands)).toBe('Medium'));
  it('returns Medium for score 59', () => expect(scoreToBand(59, bands)).toBe('Medium'));
  it('returns High for score 60', () => expect(scoreToBand(60, bands)).toBe('High'));
  it('returns High for score 100', () => expect(scoreToBand(100, bands)).toBe('High'));
});
