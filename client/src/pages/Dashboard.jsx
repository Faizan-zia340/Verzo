import { useEffect, useState } from 'react';
import { motion } from 'framer-motion';
import { useCredits } from '../context/CreditContext.js';
import { useAuth } from '../context/AuthContext.js';
import AccountOverview from '../components/AccountOverview.jsx';
import Generator from '../components/Generator.jsx';
import ContentHistory from '../components/ContentHistory.jsx';
import { Link, useSearchParams } from 'react-router-dom';
import { FiZap, FiFileText, FiMail, FiUser, FiEdit3, FiClock } from 'react-icons/fi';
import toast from 'react-hot-toast';
import api from '../services/api.js';
import Seo from '../components/Seo.jsx';

const greet = () => {
  const h = new Date().getHours();
  if (h < 12) return 'Good morning';
  if (h < 17) return 'Good afternoon';
  return 'Good evening';
};

// Dashboard is the main page: Overview, Generate and History tabs.
// Account stuff (profile, password, two-step, data) lives on /settings.
// The tab is URL-driven (?tab=generate / ?tab=history) so a tab is
// deep-linkable and survives refresh; the old /generate and /history
// URLs redirect here.
export default function Dashboard() {
  const { user } = useAuth();
  const { fetchCredits, credits, loading } = useCredits();
  const [resending, setResending] = useState(false);
  const [resent, setResent] = useState(false);
  const [searchParams, setSearchParams] = useSearchParams();
  const tabParam = searchParams.get('tab');
  const tab = ['overview', 'generate', 'history'].includes(tabParam) ? tabParam : 'overview';
  const setTab = (next) => setSearchParams(next === 'overview' ? {} : { tab: next }, { replace: true });

  useEffect(() => { fetchCredits(); }, [fetchCredits]);

  const handleResendVerification = async () => {
    setResending(true);
    try {
      const { data } = await api.post('/auth/resend-verification');
      toast.success(data?.message || 'Verification email sent.');
      setResent(true);
      // Re-enable after 60s so the user can resend if the email never arrived.
      setTimeout(() => setResent(false), 60000);
    } catch (err) {
      toast.error(err.response?.data?.message || 'Could not send the verification email. Please try again.');
    } finally {
      setResending(false);
    }
  };

  return (
    <div className="min-h-screen bg-gray-50/80 dark:bg-ink-page">
      <Seo title="Penlix Dashboard — Your Content" description="Your Penlix dashboard — generate content, track credits and view your history." path="/dashboard" noindex />

      {/* ── Welcome banner ─────────────────────────────────── */}
      <div className="bg-gradient-to-r from-teak-600 via-teak-600 to-teak-700">
        <div className="max-w-5xl mx-auto px-4 py-4 flex items-center justify-between flex-wrap gap-3">
          <motion.div initial={{ opacity: 0, x: -16 }} animate={{ opacity: 1, x: 0 }} transition={{ duration: 0.4 }}>
            <p className="text-teak-100 text-sm font-medium">{greet()}</p>
            <h1 className="text-xl font-black text-white tracking-tight">{user?.name}</h1>
          </motion.div>
          <motion.div initial={{ opacity: 0, x: 16 }} animate={{ opacity: 1, x: 0 }} transition={{ duration: 0.4 }}
            className="flex items-center gap-3">
            <div className="bg-white/10 dark:bg-ink-card/10 border border-white/20 text-white px-4 py-2 rounded-xl flex items-center gap-2 text-sm font-semibold">
              <FiZap size={13} className="text-yellow-300" />
              {loading && credits === null ? '…' : credits ?? user?.credits ?? 0} credits
            </div>
            <Link to="/pdf"
              className="bg-white/10 dark:bg-ink-card/10 border border-white/20 hover:bg-white/20 text-white px-4 py-2 rounded-xl flex items-center gap-2 text-sm font-medium transition">
              <FiFileText size={13} /> PDF Analyzer
            </Link>
          </motion.div>
        </div>
      </div>

      {/* ── Content ─────────────────────────────────────────── */}
      <div className="max-w-5xl mx-auto px-4 py-7">

        {/* Email verification — only new unverified accounts see this.
            Existing accounts are treated as verified, so they never see it. */}
        {user?.isEmailVerified === false && (
          <div className="bg-amber-50 dark:bg-ink-raised border border-amber-200 dark:border-amber-900/50 rounded-2xl px-5 py-4 mb-6 flex items-center justify-between gap-4 flex-wrap">
            <div className="flex items-start gap-3">
              <FiMail size={16} className="text-amber-600 dark:text-amber-400 flex-shrink-0 mt-0.5" />
              <div>
                <p className="text-sm font-bold text-amber-800 dark:text-amber-200">Verify your email to get your 20 free credits</p>
                <p className="text-xs text-amber-700 dark:text-amber-300 mt-0.5">
                  We sent a verification link to {user.email}. Your credits arrive as soon as you click it.
                </p>
              </div>
            </div>
            <button
              onClick={handleResendVerification}
              disabled={resending || resent}
              className="bg-amber-600 hover:bg-amber-700 disabled:opacity-60 text-white text-sm font-bold px-4 py-2 rounded-xl transition flex-shrink-0"
            >
              {resent ? 'Email sent — check your inbox' : resending ? 'Sending…' : 'Resend email'}
            </button>
          </div>
        )}

        {/* Tab bar */}
        <motion.div
          initial={{ opacity: 0, y: 10 }} animate={{ opacity: 1, y: 0 }} transition={{ duration: 0.35, delay: 0.1 }}
          className="flex gap-1 p-1 bg-white dark:bg-ink-card border border-gray-200 dark:border-slate-800 rounded-xl shadow-sm mb-6 w-fit max-w-full overflow-x-auto"
        >
          {[
            { key: 'overview', label: 'Overview', icon: FiUser },
            { key: 'generate', label: 'Generate', icon: FiEdit3 },
            { key: 'history', label: 'History', icon: FiClock },
          ].map(({ key, label, icon: Icon }) => (
            <button
              key={key}
              onClick={() => setTab(key)}
              className={`flex items-center gap-2 px-5 py-2.5 rounded-lg text-sm font-semibold transition-all ${
                tab === key
                  ? 'bg-teak-600 text-white shadow-sm'
                  : 'text-gray-500 dark:text-slate-400 hover:text-gray-800 dark:hover:text-slate-100 hover:bg-gray-50 dark:hover:bg-ink-raised'
              }`}
            >
              <Icon size={14} /> {label}
            </button>
          ))}
        </motion.div>

        {/* Tab content — stats now live inside Overview, so Generate and
            History get the full width to themselves. */}
        <motion.div initial={{ opacity: 0, y: 10 }} animate={{ opacity: 1, y: 0 }} transition={{ duration: 0.35, delay: 0.15 }}>
          {tab === 'overview' ? <AccountOverview /> : tab === 'generate' ? <Generator /> : <ContentHistory />}
        </motion.div>
      </div>
    </div>
  );
}
