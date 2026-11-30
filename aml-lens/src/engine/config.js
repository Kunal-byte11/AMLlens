// Engine configuration: thresholds, weights, bands and clause map.
// Thresholds are illustrative demo values only - not legal guidance (A-06).
// Jurisdiction flavour: India (PMLA, RBI KYC, FIU-IND).

import { ValidationError } from '../errors.js';

export const DEFAULT_CONFIG = {
  version: 'v1.0',

  // R1 - Near-threshold deposits
  reportingThresholdInr: 100000,
  r1MinRatio: 0.9,         // 90% of threshold
  r1MaxRatioExclusive: 1.0, // strictly less than 100%
  r1MinCount: 3,
  r1WindowDays: 7,

  // R2 - Velocity
  r2MinCount: 10,
  r2WindowHours: 24,

  // R3 - Amount spike
  r3SpikeMult: 5,          // 5x the customer's trailing median
  r3AbsMinInr: 50000,      // INR 50,000 absolute floor
  r3LookbackDays: 90,
  r3MinHistoryCount: 5,    // need at least 5 prior transactions to compute median

  // Weights for each rule (summed, capped at 100)
  weights: {
    R1: 40,
    R2: 35,  // raised from 25 so R2-only alerts reach Medium (band >= 30)
    R3: 30,
  },

  // Band cut-offs (inclusive lower bound)
  bands: {
    Low: 0,
    Medium: 30,
    High: 60,
  },

  // Maps each triggered rule to the AML policy clause it activates.
  clauseMap: {
    R1: 'AML-POL-3.1',
    R2: 'AML-POL-3.2',
    R3: 'AML-POL-3.3',
  },

  // All valid clause IDs for citation validation.
  knownClauseIds: ['AML-POL-3.1', 'AML-POL-3.2', 'AML-POL-3.3', 'AML-POL-5.1', 'AML-POL-6.1'],
};

// Validates that a config object is internally consistent.
// Returns the validated config; throws ValidationError on failure.
export function validateConfig(config) {
  if (!config || typeof config !== 'object') {
    throw new ValidationError('Config must be an object.');
  }

  const posInt = (name, val) => {
    if (!Number.isInteger(val) || val <= 0) {
      throw new ValidationError(`${name} must be a positive integer, got ${val}.`);
    }
  };

  posInt('reportingThresholdInr', config.reportingThresholdInr);
  posInt('r1MinCount', config.r1MinCount);
  posInt('r1WindowDays', config.r1WindowDays);
  posInt('r2MinCount', config.r2MinCount);
  posInt('r2WindowHours', config.r2WindowHours);
  posInt('r3LookbackDays', config.r3LookbackDays);
  posInt('r3MinHistoryCount', config.r3MinHistoryCount);

  if (typeof config.r3SpikeMult !== 'number' || config.r3SpikeMult <= 0) {
    throw new ValidationError('r3SpikeMult must be a positive number.');
  }
  if (typeof config.r3AbsMinInr !== 'number' || config.r3AbsMinInr <= 0) {
    throw new ValidationError('r3AbsMinInr must be a positive number.');
  }

  const { weights } = config;
  if (!weights || typeof weights.R1 !== 'number' || typeof weights.R2 !== 'number' || typeof weights.R3 !== 'number') {
    throw new ValidationError('Config must have numeric weights for R1, R2, R3.');
  }

  if (!config.bands || typeof config.bands.Low !== 'number') {
    throw new ValidationError('Config must include bands with numeric thresholds.');
  }

  if (!Array.isArray(config.knownClauseIds) || config.knownClauseIds.length === 0) {
    throw new ValidationError('Config must include a non-empty knownClauseIds array.');
  }

  return config;
}

// Returns the band label for a given numeric score.
export function scoreToBand(score, bands) {
  const b = bands || DEFAULT_CONFIG.bands;
  if (score >= b.High) return 'High';
  if (score >= b.Medium) return 'Medium';
  return 'Low';
}
