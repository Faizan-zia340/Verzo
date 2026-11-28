// Lazy page imports fail after a deploy: Vercel serves the new index.html
// but the old hashed chunk is gone, so the request returns HTML and the
// import throws "Failed to fetch dynamically imported module". Retry once,
// then reload the page once (sessionStorage-guarded) so the fresh bundle
// loads; a genuinely missing chunk still throws to the ErrorBoundary.
const LOAD_TIMEOUT_MS = 20000; // a stalled chunk must not spin forever

// sessionStorage throws in private mode / when disabled — never let that
// break a page load.
const safeGet = (key) => { try { return sessionStorage.getItem(key); } catch { return null; } };
const safeSet = (key, value) => { try { sessionStorage.setItem(key, value); } catch {} };
const safeRemove = (key) => { try { sessionStorage.removeItem(key); } catch {} };

// Reject a hung import so the retry/reload path below can run.
const withTimeout = (promise) =>
  Promise.race([
    promise,
    new Promise((_, reject) => setTimeout(() => reject(new Error('Chunk load timed out')), LOAD_TIMEOUT_MS)),
  ]);

// One reload budget per chunk/route: a failed Login chunk must not spend
// the budget a failed Pricing chunk needs (and vice versa).
const reloadKey = (id) => `penlix-chunk-reload:${id}`;

export default function lazyWithRetry(importFn, id = 'shared') {
  const key = reloadKey(id);
  const load = () =>
    withTimeout(importFn()).then((m) => {
      safeRemove(key);
      return m;
    });
  return () =>
    load().catch(() =>
      load().catch((err) => {
        if (safeGet(key)) throw err;
        safeSet(key, '1');
        window.location.reload();
        return new Promise(() => {});
      }),
    );
}
