import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { FiDownload, FiMoon, FiSun } from 'react-icons/fi';
import toast from 'react-hot-toast';
import { useAuth } from '../context/AuthContext.js';
import api from '../services/api.js';
import Seo from '../components/Seo.jsx';
import EditProfile from '../components/EditProfile.jsx';
import ChangePassword from '../components/ChangePassword.jsx';

// Settings is its own page now. The profile form, password form, two-step
// verification and data download used to sit under the tabs on /dashboard.
export default function Settings() {
  const { user, toggleTwoFactor } = useAuth();
  const [downloading, setDownloading] = useState(false);
  // Two-step verification switch. The initial state comes from the user
  // profile (formatUser exposes twoFactorEnabled) and is re-synced when
  // the profile loads, so an already-enabled account shows as on.
  const [twoFactorEnabled, setTwoFactorEnabled] = useState(false);
  const [twoFactorLoading, setTwoFactorLoading] = useState(false);
  // Appearance — light / dark theme. Same mechanism the navbar toggle
  // used: the saved `penlix-theme` preference is applied on load by
  // index.html + index.js; this only switches it and persists it.
  const [darkMode, setDarkMode] = useState(() => document.documentElement.classList.contains('dark'));

  useEffect(() => {
    document.documentElement.classList.toggle('dark', darkMode);
    localStorage.setItem('penlix-theme', darkMode ? 'dark' : 'light');
  }, [darkMode]);

  useEffect(() => {
    setTwoFactorEnabled(user?.twoFactorEnabled === true);
  }, [user?.twoFactorEnabled]);

  // Admins always have 2FA enforced at login, even if the stored flag is
  // off — the card must say so instead of offering to "Enable" it.
  const twoFactorActive = twoFactorEnabled || user?.isAdmin === true;

  const handleToggleTwoFactor = async () => {
    setTwoFactorLoading(true);
    try {
      const data = await toggleTwoFactor(!twoFactorEnabled);
      setTwoFactorEnabled(data.twoFactorEnabled === true);
      toast.success(data.twoFactorEnabled
        ? 'Two-step verification enabled. Signing in will now also need a code sent to your email.'
        : 'Two-step verification disabled.');
    } catch (err) {
      toast.error(err.response?.data?.message || 'Could not update two-step verification. Please try again.');
    } finally {
      setTwoFactorLoading(false);
    }
  };

  // Download everything Penlix stores about you as one JSON file.
  // The server answers with a blob; on error (e.g. the 5/hour limit) the
  // error body is also a blob, so read its text before showing the message.
  const handleDownloadData = async () => {
    setDownloading(true);
    try {
      const res = await api.get('/user/data-export', { responseType: 'blob' });
      const url = window.URL.createObjectURL(new Blob([res.data], { type: 'application/json' }));
      const a = document.createElement('a');
      a.href = url;
      a.download = `penlix-data-${new Date().toISOString().slice(0, 10)}.json`;
      document.body.appendChild(a);
      a.click();
      a.remove();
      window.URL.revokeObjectURL(url);
      toast.success('Your data has been downloaded.');
    } catch (err) {
      let message = 'Could not download your data. Please try again.';
      const data = err.response?.data;
      if (data instanceof Blob) {
        try {
          const parsed = JSON.parse(await data.text());
          if (parsed?.message) message = parsed.message;
        } catch {
          // Keep the generic message when the error body is not JSON.
        }
      } else if (data?.message) {
        message = data.message;
      }
      toast.error(message);
    } finally {
      setDownloading(false);
    }
  };

  return (
    <div className="min-h-screen bg-gray-50/80 dark:bg-ink-page">
      <Seo title="Penlix Settings — Profile & Security" description="Your Penlix settings — edit your profile, change your password and manage two-step verification." path="/settings" noindex />
      <div className="max-w-5xl mx-auto px-4 py-7">
        <h1 className="text-2xl font-black text-gray-900 dark:text-white tracking-tight mb-6">Settings</h1>
        <div className="space-y-4">
          <EditProfile />
          <ChangePassword />

          {/* Appearance — light / dark theme (moved here from the navbar). */}
          <div className="bg-white dark:bg-ink-card border border-gray-200 dark:border-slate-800 rounded-2xl p-5 flex items-center justify-between gap-4 flex-wrap">
            <div>
              <h2 className="text-sm font-bold text-gray-900 dark:text-white">Appearance</h2>
              <p className="text-xs text-gray-500 dark:text-slate-400 mt-1 max-w-md leading-relaxed">
                Choose how Penlix looks. Your choice is saved on this device.
              </p>
              <p className="text-xs font-semibold mt-1.5 text-gray-500 dark:text-slate-400">
                Current: {darkMode ? 'Dark' : 'Light'}
              </p>
            </div>
            <button
              onClick={() => setDarkMode((value) => !value)}
              className="bg-gray-100 dark:bg-ink-raised hover:bg-gray-200 dark:hover:bg-ink-raised text-gray-700 dark:text-slate-200 text-sm font-bold px-4 py-2.5 rounded-xl transition flex items-center gap-2 flex-shrink-0"
              aria-label={darkMode ? 'Switch to light mode' : 'Switch to dark mode'}
            >
              {darkMode ? <FiSun size={14} /> : <FiMoon size={14} />}
              {darkMode ? 'Light mode' : 'Dark mode'}
            </button>
          </div>

          {/* Security — two-step verification (email OTP). */}
          <div className="bg-white dark:bg-ink-card border border-gray-200 dark:border-slate-800 rounded-2xl p-5 flex items-center justify-between gap-4 flex-wrap">
            <div>
              <h2 className="text-sm font-bold text-gray-900 dark:text-white">Two-step verification</h2>
              <p className="text-xs text-gray-500 dark:text-slate-400 mt-1 max-w-md leading-relaxed">
                When on, signing in also needs a 6-digit code sent to your email.
                {user?.isAdmin ? ' Required for admin accounts and cannot be turned off.' : ''}
              </p>
              <p className={`text-xs font-semibold mt-1.5 ${twoFactorActive ? 'text-emerald-600 dark:text-emerald-400' : 'text-gray-500 dark:text-slate-400'}`}>
                Status: {twoFactorActive ? (user?.isAdmin ? 'On — required for admin accounts' : 'On') : 'Off'}
              </p>
            </div>
            <button
              onClick={handleToggleTwoFactor}
              disabled={twoFactorLoading || user?.isAdmin === true}
              className={`text-sm font-bold px-4 py-2.5 rounded-xl transition flex-shrink-0 disabled:opacity-60 ${
                twoFactorActive
                  ? 'bg-teak-600 hover:bg-teak-700 text-white'
                  : 'bg-gray-100 dark:bg-ink-raised hover:bg-gray-200 dark:hover:bg-ink-raised text-gray-700 dark:text-slate-200'
              }`}
            >
              {twoFactorLoading
                ? 'Saving…'
                : twoFactorActive
                  ? user?.isAdmin ? 'Enabled' : 'Enabled — turn off'
                  : 'Enable'}
            </button>
          </div>

          {/* Your data — download everything Penlix stores about you. */}
          <div className="bg-white dark:bg-ink-card border border-gray-200 dark:border-slate-800 rounded-2xl p-5 flex items-center justify-between gap-4 flex-wrap">
            <div>
              <h2 className="text-sm font-bold text-gray-900 dark:text-white">Your data</h2>
              <p className="text-xs text-gray-500 dark:text-slate-400 mt-1 max-w-md leading-relaxed">
                Download everything Penlix stores about you — your profile, generations, uploads, feedback and
                glossary suggestions — as one JSON file. See the{' '}
                <Link to="/privacy" className="text-indigo-600 dark:text-ink-link underline">Privacy Policy</Link>{' '}
                for details.
              </p>
            </div>
            <button
              onClick={handleDownloadData}
              disabled={downloading}
              className="bg-teak-600 hover:bg-teak-700 disabled:opacity-60 text-white text-sm font-bold px-4 py-2.5 rounded-xl transition flex items-center gap-2 flex-shrink-0"
            >
              <FiDownload size={14} />
              {downloading ? 'Preparing…' : 'Download my data'}
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}
