// Structured JSON logger.
// NEVER log note text, customer names or tokens (05_SECURITY section 13).
// Log E_FORBIDDEN events as warn. Log Admin actions as info.

const LOG_LEVEL = process.env.AML_LENS_LOG_LEVEL || 'info';

const LEVELS = { debug: 0, info: 1, warn: 2, error: 3 };

function shouldLog(level) {
  return (LEVELS[level] ?? 0) >= (LEVELS[LOG_LEVEL] ?? 1);
}

function emit(level, event, extra = {}) {
  if (!shouldLog(level)) return;
  // Extra must never include note text, names, or tokens - callers are responsible.
  const entry = { level, event, ...extra };
  console.log(JSON.stringify(entry));
}

export const logger = {
  debug: (event, extra) => emit('debug', event, extra),
  info: (event, extra) => emit('info', event, extra),
  warn: (event, extra) => emit('warn', event, extra),
  error: (event, extra) => emit('error', event, extra),
};
