import { Link } from 'react-router-dom';

// Shown beside an error when a request failed with HTTP 402 — the user is
// out of credits. Link only; checkout is not built yet (Paddle later).
export default function OutOfCreditsCard() {
  return (
    <div className="mt-3 rounded-xl border border-amber-200 dark:border-amber-900 bg-amber-50 dark:bg-amber-950/50 px-4 py-3 text-sm">
      <p className="font-semibold text-amber-800 dark:text-amber-300">You&apos;re out of credits</p>
      <p className="text-xs mt-0.5 text-amber-700/80 dark:text-amber-300/80">Buy more credits to keep going.</p>
      <Link to="/pricing" className="mt-2 inline-flex items-center bg-teak-600 text-white px-3.5 py-2 rounded-lg font-semibold hover:bg-teak-700 transition text-xs">Buy credits</Link>
    </div>
  );
}
