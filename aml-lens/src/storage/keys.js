// KVS key builders. Single source of truth for all key patterns.
// See 04_ARCHITECTURE section 3.

export const keys = {
  alert: (issueKey) => `alert:${issueKey}`,
  truth: (alertId) => `truth:${alertId}`,
  draft: (issueKey) => `draft:${issueKey}`,
  audit: (issueKey, timestampMs, rand6) => `audit:${issueKey}:${timestampMs}:${rand6}`,
  auditPrefix: (issueKey) => `audit:${issueKey}:`,
  config: () => 'config:current',
  configVersion: (n) => `config:v${n}`,
  metaSeed: () => 'meta:seed',
};
