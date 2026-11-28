// Crash reporting helpers for the ErrorBoundary. Only the sanitised route
// and a truncated error + component stack ever leave the browser — never
// the raw URL, query, hash, localStorage, user object or tokens.
export const MAX_CRASH_MESSAGE = 2000;

// Bare pathname only. /verify-email/<token> and /reset-password/<token>
// carry single-use tokens, so they collapse to the route name.
export function sanitizePath(rawPath) {
  const path = String(rawPath || '/').split(/[?#]/)[0] || '/';
  if (path.startsWith('/verify-email/')) return '/verify-email/[redacted]';
  if (path.startsWith('/reset-password/')) return '/reset-password/[redacted]';
  return path;
}

// A tokenised URL in an error message (or stack) would leak the token to
// the feedback store: strip full URLs, token query params and bearer tokens.
const stripSensitive = (text) =>
  String(text || '')
    .replace(/https?:\/\/[^\s'"<>]+/g, '[redacted-url]')
    .replace(/\b(token|access_token|auth|password)=[^\s&'"]+/gi, '$1=[redacted]')
    .replace(/\bBearer\s+[^\s'"]+/gi, 'Bearer [redacted]');

export function buildCrashMessage({ path, errorName, errorMessage, componentStack }) {
  const header = `Crash on ${sanitizePath(path)}: ${errorName || 'Error'}: ${stripSensitive(errorMessage) || 'Unknown error'}`;
  const stack = stripSensitive(componentStack).trim();
  return (stack ? `${header}\n${stack}` : header).slice(0, MAX_CRASH_MESSAGE);
}

let sent = false;

// Fire-and-forget: one report per page load, never blocks the fallback UI.
// The once-per-load cap is set only after a send succeeds, so a failed
// attempt does not swallow the next crash's report.
export function reportCrash(error, info) {
  if (sent) return;
  try {
    const body = JSON.stringify({
      page: 'ErrorBoundary',
      category: 'Bug',
      message: buildCrashMessage({
        path: window.location.pathname,
        errorName: error?.name,
        errorMessage: error?.message,
        componentStack: info?.componentStack,
      }),
    });
    const url = '/api/feedback';
    if (navigator.sendBeacon) {
      const ok = navigator.sendBeacon(url, new Blob([body], { type: 'application/json' }));
      if (ok) {
        sent = true;
        return;
      }
    }
    fetch(url, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      credentials: 'same-origin',
      keepalive: true,
      body,
    }).then((res) => {
      if (res.ok) sent = true;
    }).catch(() => {});
  } catch {
    // Reporting must never throw into the boundary itself.
  }
}
