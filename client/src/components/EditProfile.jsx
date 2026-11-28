import { useState } from 'react';
import { useAuth } from '../context/AuthContext.js';
import api from '../services/api.js';
import toast from 'react-hot-toast';

// Edit profile, moved out of the dashboard overview into Settings.
// Name applies at once; an email change needs the current password and
// only applies after the verification link is clicked.
export default function EditProfile() {
  const { user, setUser } = useAuth();
  const [name, setName] = useState(user?.name || '');
  const [email, setEmail] = useState(user?.email || '');
  const [password, setPassword] = useState('');
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState('');

  const emailChanged = email.trim().toLowerCase() !== (user?.email || '').toLowerCase();

  const handleSave = async (e) => {
    e.preventDefault();
    if (!name.trim()) { setError('Please enter your name.'); return; }
    if (!email.trim()) { setError('Please enter your email.'); return; }
    if (emailChanged && !password) { setError('Enter your current password to change your email.'); return; }
    setSaving(true);
    setError('');
    try {
      const { data } = await api.put('/user/profile', {
        name: name.trim(),
        email: email.trim(),
        ...(emailChanged ? { currentPassword: password } : {}),
      });
      // Merge into the stored user — the response is a partial profile,
      // so keep isAdmin / twoFactorEnabled / isEmailVerified as they are.
      setUser({ ...user, name: data.name, email: data.email, pendingEmail: data.pendingEmail || user?.pendingEmail });
      toast.success(data.message || 'Profile updated.');
      setPassword('');
    } catch (err) {
      setError(err.response?.data?.message || 'Could not update your profile. Please try again.');
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="bg-white dark:bg-ink-card border border-gray-200 dark:border-slate-800 rounded-2xl p-5">
      <h2 className="text-sm font-bold text-gray-900 dark:text-white">Edit profile</h2>
      <p className="text-xs text-gray-500 dark:text-slate-400 mt-1 max-w-md leading-relaxed">
        Your name applies at once. Changing your email needs your current password, and it only applies after you click the verification link sent to the new address.
      </p>
      <form onSubmit={handleSave} className="mt-4 space-y-3 max-w-md">
        <div>
          <label className="block text-xs font-semibold text-gray-600 dark:text-slate-400 mb-1">Name</label>
          <input value={name} onChange={(e) => setName(e.target.value)} maxLength={50}
            className="w-full border border-gray-200 dark:border-slate-800 bg-gray-50 dark:bg-ink-page rounded-xl px-4 py-2.5 text-sm text-gray-900 dark:text-white focus:outline-none focus:ring-2 focus:ring-teak-500" />
        </div>
        <div>
          <label className="block text-xs font-semibold text-gray-600 dark:text-slate-400 mb-1">Email</label>
          <input type="email" value={email} onChange={(e) => setEmail(e.target.value)}
            className="w-full border border-gray-200 dark:border-slate-800 bg-gray-50 dark:bg-ink-page rounded-xl px-4 py-2.5 text-sm text-gray-900 dark:text-white focus:outline-none focus:ring-2 focus:ring-teak-500" />
        </div>
        {emailChanged && (
          <div>
            <label className="block text-xs font-semibold text-gray-600 dark:text-slate-400 mb-1">Current password</label>
            <input type="password" value={password} onChange={(e) => setPassword(e.target.value)} placeholder="Required to change your email"
              className="w-full border border-gray-200 dark:border-slate-800 bg-gray-50 dark:bg-ink-page rounded-xl px-4 py-2.5 text-sm text-gray-900 dark:text-white focus:outline-none focus:ring-2 focus:ring-teak-500" />
          </div>
        )}
        {error && <p className="text-xs text-red-500 bg-red-50 dark:bg-ink-raised px-3 py-2 rounded-lg border border-red-100 dark:border-red-900/50">{error}</p>}
        <button type="submit" disabled={saving}
          className="bg-teak-600 hover:bg-teak-700 disabled:opacity-60 text-white text-sm font-bold px-4 py-2.5 rounded-xl transition">
          {saving ? 'Saving…' : 'Save'}
        </button>
      </form>
      {user?.pendingEmail && (
        <p className="text-xs text-amber-700 dark:text-amber-300 bg-amber-50 dark:bg-ink-raised border border-amber-200 dark:border-amber-900/50 rounded-xl px-3 py-2 mt-4 max-w-md leading-relaxed">
          Verification email sent to {user.pendingEmail} — your email changes once you confirm it.
        </p>
      )}
    </div>
  );
}
