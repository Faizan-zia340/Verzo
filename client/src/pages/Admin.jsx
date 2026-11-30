import { useEffect, useState } from 'react';
import { Navigate, Link } from 'react-router-dom';
import { motion } from 'framer-motion';
import { useAuth } from '../context/AuthContext.js';
import api from '../services/api.js';
import { formatDistanceToNow } from 'date-fns';
import toast from 'react-hot-toast';
import {
  FiShield, FiUsers, FiZap, FiDatabase, FiEdit2, FiX, FiCheck,
  FiSearch, FiTrash2, FiPlus, FiBarChart2, FiSettings, FiArrowLeft,
  FiActivity, FiMail, FiGlobe, FiEdit3, FiMessageSquare,
  FiChevronsLeft, FiChevronsRight,
} from 'react-icons/fi';
import DrawerIcon from '../components/DrawerIcon.jsx';
import Seo from '../components/Seo.jsx';

// formatDistanceToNow throws on an invalid date — guard once, use everywhere.
const timeAgo = (value) => {
  const d = new Date(value);
  return value && !Number.isNaN(d.getTime()) ? formatDistanceToNow(d, { addSuffix: true }) : '—';
};

// ── Credit Edit Modal ──────────────────────────────────────────────
function EditModal({ user, onClose, onSave }) {
  const [adjustment, setAdjustment] = useState('');
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');

  const handleSave = async () => {
    const num = parseInt(adjustment);
    if (isNaN(num) || num === 0) { setError('Enter a non-zero integer (e.g. 50 or -10)'); return; }
    setLoading(true); setError('');
    try {
      const { data } = await api.put(`/admin/users/${user._id}/credits`, { credits: num });
      onSave(data.user);
      toast.success(`Credits updated for ${user.name}`);
    } catch (err) {
      setError(err.response?.data?.message || 'Failed to update credits');
    } finally { setLoading(false); }
  };

  return (
    <div className="fixed inset-0 bg-black/50 backdrop-blur-sm flex items-center justify-center z-[60] px-4">
      <motion.div initial={{ opacity: 0, scale: 0.95, y: 8 }} animate={{ opacity: 1, scale: 1, y: 0 }}
        className="bg-white dark:bg-ink-card rounded-2xl shadow-xl border border-gray-100 dark:border-slate-800 w-full max-w-sm p-6">
        <div className="flex items-center justify-between mb-5">
          <h3 className="text-base font-bold text-gray-900 dark:text-white">Adjust Credits</h3>
          <button onClick={onClose} className="w-8 h-8 flex items-center justify-center rounded-xl hover:bg-gray-100 dark:hover:bg-ink-raised text-gray-400 dark:text-slate-500 hover:text-gray-600 dark:hover:text-slate-400 transition">
            <FiX size={16} />
          </button>
        </div>
        <div className="bg-gray-50 dark:bg-ink-page rounded-xl p-4 mb-5 border border-gray-100 dark:border-slate-800">
          <p className="font-semibold text-gray-900 dark:text-white text-sm">{user.name}</p>
          <p className="text-xs text-gray-500 dark:text-slate-400 mt-0.5">{user.email}</p>
          <div className="flex items-center gap-1.5 mt-2">
            <FiZap size={11} className="text-teak-600 dark:text-teak-400" />
            <span className="text-xs text-teak-600 dark:text-teak-400 font-bold">{user.credits} credits currently</span>
          </div>
        </div>
        <label className="block text-xs font-semibold text-gray-600 dark:text-slate-400 mb-1.5 uppercase tracking-wide">
          Adjustment <span className="text-gray-400 dark:text-slate-500 font-normal normal-case">(positive to add, negative to remove)</span>
        </label>
        <input
          type="number" value={adjustment} onChange={(e) => setAdjustment(e.target.value)}
          placeholder="e.g. 50 or -10" autoFocus
          className="w-full border border-gray-200 dark:border-slate-800 bg-gray-50 dark:bg-ink-page rounded-xl px-4 py-3 text-sm text-gray-900 dark:text-white focus:outline-none focus:ring-2 focus:ring-teak-500 focus:bg-white dark:focus:bg-ink-raised transition mb-3"
        />
        {error && <p className="text-red-500 text-xs mb-3 bg-red-50 dark:bg-ink-raised px-3 py-2 rounded-lg border border-red-100">{error}</p>}
        <div className="flex gap-2.5">
          <button onClick={onClose} className="flex-1 border border-gray-200 dark:border-slate-800 text-gray-600 dark:text-slate-400 py-2.5 rounded-xl text-sm font-medium hover:bg-gray-50 dark:hover:bg-ink-raised transition">Cancel</button>
          <button onClick={handleSave} disabled={loading}
            className="flex-1 bg-teak-600 text-white py-2.5 rounded-xl text-sm font-bold hover:bg-teak-700 transition disabled:opacity-60 flex items-center justify-center gap-1.5 shadow-sm">
            {loading ? <span className="animate-spin h-4 w-4 border-2 border-white border-t-transparent rounded-full" /> : <><FiCheck size={13} /> Save</>}
          </button>
        </div>
      </motion.div>
    </div>
  );
}

// ── Delete User Confirmation Modal ───────────────────────────────
// In-app replacement for window.confirm: native confirms are
// auto-dismissed by automated browsers (so the delete never ran)
// and are fragile UX. Follows the EditModal pattern above.
function DeleteUserModal({ user, deleting, error, onClose, onConfirm }) {
  return (
    <div className="fixed inset-0 bg-black/50 backdrop-blur-sm flex items-center justify-center z-[60] px-4">
      <motion.div initial={{ opacity: 0, scale: 0.95, y: 8 }} animate={{ opacity: 1, scale: 1, y: 0 }}
        className="bg-white dark:bg-ink-card rounded-2xl shadow-xl border border-gray-100 dark:border-slate-800 w-full max-w-sm p-6">
        <div className="flex items-center justify-between mb-5">
          <h3 className="text-base font-bold text-gray-900 dark:text-white">Delete User</h3>
          <button onClick={onClose} disabled={deleting} className="w-8 h-8 flex items-center justify-center rounded-xl hover:bg-gray-100 dark:hover:bg-ink-raised text-gray-400 dark:text-slate-500 hover:text-gray-600 dark:hover:text-slate-400 transition disabled:opacity-60">
            <FiX size={16} />
          </button>
        </div>
        <div className="bg-gray-50 dark:bg-ink-page rounded-xl p-4 mb-5 border border-gray-100 dark:border-slate-800">
          <p className="font-semibold text-gray-900 dark:text-white text-sm">{user.name}</p>
          <p className="text-xs text-gray-500 dark:text-slate-400 mt-0.5">{user.email}</p>
        </div>
        <p className="text-sm text-gray-600 dark:text-slate-400 mb-5">
          This permanently removes the account and all of its content and credit history. This cannot be undone.
        </p>
        {error && <p className="text-red-500 text-xs mb-3 bg-red-50 dark:bg-ink-raised px-3 py-2 rounded-lg border border-red-100">{error}</p>}
        <div className="flex gap-2.5">
          <button onClick={onClose} disabled={deleting} className="flex-1 border border-gray-200 dark:border-slate-800 text-gray-600 dark:text-slate-400 py-2.5 rounded-xl text-sm font-medium hover:bg-gray-50 dark:hover:bg-ink-raised transition disabled:opacity-60">Cancel</button>
          <button onClick={onConfirm} disabled={deleting}
            className="flex-1 bg-red-600 text-white py-2.5 rounded-xl text-sm font-bold hover:bg-red-700 transition disabled:opacity-60 flex items-center justify-center gap-1.5 shadow-sm">
            {deleting ? <span className="animate-spin h-4 w-4 border-2 border-white border-t-transparent rounded-full" /> : <><FiTrash2 size={13} /> Delete</>}
          </button>
        </div>
      </motion.div>
    </div>
  );
}

// ── Stat Card ──────────────────────────────────────────────────────
// Option C — Soft Tints (Faizy, 2026-11-30, preview admin-stat-cards-preview):
// flat teak tints with dark text, no gradients. Light tints in both themes,
// exactly as picked from the preview.
function StatCard({ label, value, icon, loading, bg }) {
  return (
    <motion.div whileHover={{ y: -2 }}
      className={`${bg} border border-[rgba(138,109,59,0.14)] rounded-[20px] p-5 shadow-sm transition-shadow hover:shadow-md`}>
      <div className="w-[46px] h-[46px] bg-[rgba(255,255,255,0.65)] rounded-[13px] flex items-center justify-center mb-4">
        {icon}
      </div>
      <p className="text-[13px] font-bold text-[#877651] uppercase tracking-[0.09em] mb-1">{label}</p>
      {loading
        ? <div className="h-8 w-24 bg-[#8b6f47]/15 rounded-lg animate-pulse" />
        : <p className="text-[40px] font-extrabold tracking-[-0.02em] leading-[1.05] text-[#2e2413]">{typeof value === 'number' ? value.toLocaleString() : value}</p>
      }
    </motion.div>
  );
}

// ── Overview + Activity Feed ───────────────────────────────────────
const ACTIVITY_RANGES = [
  { value: '', label: 'Last 20' },
  { value: '3', label: 'Last 3 days' },
  { value: '7', label: 'Last 7 days' },
  { value: '15', label: 'Last 15 days' },
  { value: '30', label: 'Last 30 days' },
];

function Overview({ stats, loadingStats, statsError }) {
  const [activity, setActivity] = useState([]);
  const [loadingActivity, setLoadingActivity] = useState(true);
  const [range, setRange] = useState('');

  useEffect(() => {
    setLoadingActivity(true);
    api.get(range ? `/admin/activity?days=${range}` : '/admin/activity')
      .then(({ data }) => setActivity(Array.isArray(data) ? data : []))
      .catch(() => setActivity([]))
      .finally(() => setLoadingActivity(false));
  }, [range]);

  const TYPE_COLORS = {
    blog: 'bg-teak-500/20 text-teak-700 dark:text-teak-300 border border-teak-500/30',
    social: 'bg-violet-500/20 text-violet-700 dark:text-violet-300 border border-violet-500/30',
    email: 'bg-blue-500/20 text-blue-700 dark:text-blue-300 border border-blue-500/30',
    ad: 'bg-rose-500/20 text-rose-700 dark:text-rose-300 border border-rose-500/30',
    product: 'bg-emerald-500/20 text-emerald-700 dark:text-emerald-300 border border-emerald-500/30',
  };

  const STAT_CARDS = [
    { label: 'Total Users', value: stats?.userCount ?? 0, icon: <FiUsers size={23} className="text-[#7d6338]" />, bg: 'bg-[#f4eddc]' },
    { label: 'Total Credits', value: stats?.totalCredits ?? 0, icon: <FiZap size={23} className="text-[#7d6338]" />, bg: 'bg-[#f0e7cf]' },
    { label: 'Total Generations', value: stats?.totalGenerations ?? 0, icon: <FiBarChart2 size={23} className="text-[#7d6338]" />, bg: 'bg-[#ece0c0]' },
    { label: 'RAG Contexts', value: stats?.contextCount ?? 0, icon: <FiDatabase size={23} className="text-[#7d6338]" />, bg: 'bg-[#e7d8b0]' },
  ];

  return (
    <div className="space-y-6">
      <div>
        <h2 className="text-xl font-black text-gray-900 dark:text-white mb-0.5">Overview</h2>
        <p className="text-sm text-gray-500 dark:text-slate-400">Platform stats at a glance</p>
      </div>

      {statsError ? (
        <p className="text-sm text-red-600 dark:text-red-400 bg-red-50 dark:bg-ink-raised border border-red-100 dark:border-red-900 rounded-xl px-4 py-3">
          Couldn&apos;t load platform stats — try reloading the page.
        </p>
      ) : (
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
          {STAT_CARDS.map((c) => (
            <StatCard key={c.label} {...c} loading={loadingStats} />
          ))}
        </div>
      )}

      {/* Activity Feed */}
      <div className="bg-white dark:bg-ink-card border border-gray-100 dark:border-slate-800 rounded-2xl shadow-sm overflow-hidden">
        <div className="px-6 py-4 border-b border-gray-100 dark:border-slate-800 flex items-center justify-between">
          <div className="flex items-center gap-2">
            <h3 className="font-bold text-gray-900 dark:text-white text-sm">Recent Activity</h3>
          </div>
          <select
            value={range}
            onChange={(e) => setRange(e.target.value)}
            aria-label="Filter activity by time range"
            className="text-xs text-gray-500 dark:text-slate-400 bg-gray-100 dark:bg-ink-raised px-2.5 py-1 rounded-full font-medium border-0 outline-none cursor-pointer"
          >
            {ACTIVITY_RANGES.map((r) => (
              <option key={r.value || 'all'} value={r.value}>{r.label}</option>
            ))}
          </select>
        </div>
        {loadingActivity ? (
          <div className="p-6 space-y-3">
            {[1, 2, 3, 4].map((i) => (
              <div key={i} className="flex gap-3 animate-pulse">
                <div className="w-16 h-6 bg-gray-100 dark:bg-ink-raised rounded-full flex-shrink-0 mt-0.5" />
                <div className="flex-1 space-y-1.5 pt-0.5">
                  <div className="h-2.5 bg-gray-100 dark:bg-ink-raised rounded w-3/4" />
                  <div className="h-2 bg-gray-100 dark:bg-ink-raised rounded w-1/2" />
                </div>
              </div>
            ))}
          </div>
        ) : !activity.length ? (
          <div className="py-16 text-center">
            <FiActivity size={24} className="text-gray-300 dark:text-slate-600 mx-auto mb-2" />
            <p className="text-sm text-gray-400 dark:text-slate-500">{range ? `No activity in the last ${range} days.` : 'No activity yet.'}</p>
          </div>
        ) : (
          <div className="divide-y divide-gray-50 dark:divide-slate-800 max-h-96 overflow-y-auto">
            {activity.map((item) => (
              <div key={item._id} className="flex items-start gap-3 px-6 py-3.5 hover:bg-gray-50/80 dark:hover:bg-ink-raised/80 transition">
                <span className={`text-xs font-bold px-2.5 py-1 rounded-full flex-shrink-0 mt-0.5 ${TYPE_COLORS[item.type] || 'bg-gray-100 dark:bg-ink-raised text-gray-600 dark:text-slate-400'}`}>
                  {item.type}
                </span>
                <div className="flex-1 min-w-0">
                  <p className="text-xs text-gray-800 dark:text-slate-100 line-clamp-1 font-medium">{item.prompt}</p>
                  <p className="text-xs text-gray-400 dark:text-slate-500 mt-0.5 flex items-center gap-1.5 flex-wrap">
                    <FiUsers size={9} />
                    <span>{item.user?.name || 'Unknown'}</span>
                    <span>·</span>
                    <span>{item.user?.email || ''}</span>
                    <span>·</span>
                    <span>{timeAgo(item.createdAt)}</span>
                    {item.language && item.language !== 'english_us' && (
                      <><FiGlobe size={9} /> <span>{item.language.replace(/_/g, ' ')}</span></>
                    )}
                  </p>
                </div>
              </div>
            ))}
          </div>
        )}
      </div>
    </div>
  );
}

// ── Grant Credits by Email ─────────────────────────────────────────
// Placeholder flow — Faizy: rework once payments are set up ("admin free
// wale ko kya credit dega, payment lagne ke baad change karega"), so no
// confirmation/limit UI here; only the dark-mode visual fix (S3) applies.
function GrantCreditsForm({ onGranted }) {
  const [email, setEmail] = useState('');
  const [credits, setCredits] = useState('');
  const [loading, setLoading] = useState(false);

  const handleGrant = async (e) => {
    e.preventDefault();
    const num = parseInt(credits);
    if (!email || isNaN(num) || num === 0) { toast.error('Enter a valid email and credit amount.'); return; }
    // Temporary cap until payments rework the grant flow: max 20 per grant.
    if (Math.abs(num) > 20) { toast.error('Max 20 credits per grant'); return; }
    setLoading(true);
    try {
      const { data } = await api.post('/admin/grant-credits', { email, credits: num });
      toast.success(`Granted ${num} credits to ${data.user.email} (new balance: ${data.user.credits})`);
      onGranted?.(data.user);
      setEmail(''); setCredits('');
    } catch (err) {
      toast.error(err.response?.data?.message || 'Failed to grant credits');
    } finally { setLoading(false); }
  };

  return (
    <div className="bg-gradient-to-br from-teak-50 to-teak-100 dark:from-ink-card dark:to-ink-raised border border-teak-100 dark:border-slate-800 rounded-2xl p-6">
      <div className="flex items-center gap-3 mb-5">
        <div className="w-9 h-9 bg-teak-600 rounded-xl flex items-center justify-center shadow-sm">
          <FiMail size={15} className="text-white" />
        </div>
        <div>
          <h3 className="text-sm font-bold text-gray-900 dark:text-white">Grant Credits by Email</h3>
          <p className="text-xs text-gray-500 dark:text-slate-400">Add or remove credits for any user</p>
        </div>
      </div>
      <form onSubmit={handleGrant} className="flex gap-3 flex-wrap">
        <input
          type="email" value={email} onChange={(e) => setEmail(e.target.value)}
          placeholder="user@example.com" required
          className="flex-1 min-w-0 border border-teak-200 bg-white dark:bg-ink-card rounded-xl px-4 py-2.5 text-sm text-gray-900 dark:text-white focus:outline-none focus:ring-2 focus:ring-teak-500 placeholder-gray-400 dark:placeholder-slate-500 shadow-sm"
        />
        <input
          type="number" value={credits} onChange={(e) => setCredits(e.target.value)}
          placeholder="Amount (max 20)" required
          className="w-44 border border-teak-200 bg-white dark:bg-ink-card rounded-xl px-4 py-2.5 text-sm text-gray-900 dark:text-white focus:outline-none focus:ring-2 focus:ring-teak-500 placeholder-gray-400 dark:placeholder-slate-500 shadow-sm"
        />
        <button type="submit" disabled={loading}
          className="bg-teak-600 text-white px-5 py-2.5 rounded-xl text-sm font-bold hover:bg-teak-700 transition disabled:opacity-60 flex items-center gap-2 shadow-sm">
          {loading ? <span className="animate-spin h-4 w-4 border-2 border-white border-t-transparent rounded-full" /> : <><FiZap size={13} /> Grant</>}
        </button>
      </form>
      <p className="text-xs text-gray-500 dark:text-slate-400 mt-3">Max 20 credits per grant — temporary limit until payments rework the grant flow.</p>
    </div>
  );
}

// ── User Management ────────────────────────────────────────────────
function UserManagement() {
  const { user: currentUser } = useAuth();
  const [users, setUsers] = useState([]);
  const [loading, setLoading] = useState(true);
  const [search, setSearch] = useState('');
  const [editTarget, setEditTarget] = useState(null);
  const [deleteTarget, setDeleteTarget] = useState(null);
  const [deleteError, setDeleteError] = useState('');
  const [deletingId, setDeletingId] = useState(null);

  useEffect(() => {
    api.get('/admin/users')
      .then(({ data }) => setUsers(Array.isArray(data) ? data : []))
      .catch(() => setUsers([]))
      .finally(() => setLoading(false));
  }, []);

  const filtered = users.filter((u) => {
    const q = search.toLowerCase();
    return u.name?.toLowerCase().includes(q) || u.email?.toLowerCase().includes(q);
  });

  const handleSave = (updated) => {
    setUsers((prev) => prev.map((u) => (u._id === updated._id ? { ...u, credits: updated.credits } : u)));
    setEditTarget(null);
  };

  const handleDelete = async (target) => {
    const isSelf = String(target._id) === String(currentUser?._id);
    if (target.isAdmin || isSelf) return; // backend also enforces this
    setDeletingId(target._id);
    setDeleteError('');
    try {
      const { data } = await api.delete(`/admin/users/${target._id}`);
      setUsers((prev) => prev.filter((u) => u._id !== target._id));
      setDeleteTarget(null);
      toast.success(`Deleted ${data.email || target.email}`);
    } catch (err) {
      setDeleteError(err.response?.data?.message || 'Failed to delete user');
    } finally {
      setDeletingId(null);
    }
  };

  return (
    <div className="space-y-5">
      <div>
        <h2 className="text-xl font-black text-gray-900 dark:text-white mb-0.5">User Management</h2>
        <p className="text-sm text-gray-500 dark:text-slate-400">{users.length} registered users</p>
      </div>

      <GrantCreditsForm onGranted={handleSave} />

      <div className="relative">
        <FiSearch className="absolute left-4 top-1/2 -translate-y-1/2 text-gray-400 dark:text-slate-500" size={15} />
        <input
          type="text" placeholder="Search by name or email..." value={search} onChange={(e) => setSearch(e.target.value)}
          className={`w-full border border-gray-200 dark:border-slate-800 bg-white dark:bg-ink-card text-gray-800 dark:text-slate-100 text-sm rounded-xl pl-11 py-3 focus:outline-none focus:ring-2 focus:ring-teak-500 shadow-sm placeholder-gray-400 dark:placeholder-slate-500 ${search ? 'pr-20' : 'pr-4'}`}
        />
        {search && (
          <span className="absolute right-4 top-1/2 -translate-y-1/2 text-xs text-gray-400 dark:text-slate-500 font-medium">
            {filtered.length} of {users.length}
          </span>
        )}
      </div>

      <div className="bg-white dark:bg-ink-card border border-gray-100 dark:border-slate-800 rounded-2xl shadow-sm overflow-hidden">
        {loading ? (
          <div className="py-20 flex flex-col items-center gap-3">
            <span className="animate-spin h-7 w-7 border-2 border-teak-500 border-t-transparent rounded-full" />
            <p className="text-sm text-gray-400 dark:text-slate-500">Loading users...</p>
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-sm">
              <thead>
                <tr className="bg-gray-50 dark:bg-ink-page border-b border-gray-100 dark:border-slate-800">
                  {['User', 'Credits', 'Role', 'Joined', 'Action'].map((h) => (
                    <th key={h} className="px-5 py-4 text-left text-xs font-bold text-gray-500 dark:text-slate-400 uppercase tracking-wider">{h}</th>
                  ))}
                </tr>
              </thead>
              <tbody className="divide-y divide-gray-50 dark:divide-slate-800">
                {filtered.map((u) => (
                  <tr key={u._id} className="hover:bg-gray-50/80 dark:hover:bg-ink-raised/80 transition">
                    <td className="px-5 py-4">
                      <div className="flex items-center gap-3">
                        <div className="w-8 h-8 rounded-full bg-gradient-to-br from-teak-100 to-teak-200 flex items-center justify-center text-teak-700 text-xs font-black flex-shrink-0">
                          {u.name?.charAt(0)?.toUpperCase()}
                        </div>
                        <div>
                          <p className="font-semibold text-gray-900 dark:text-white text-sm">{u.name}</p>
                          <p className="text-xs text-gray-500 dark:text-slate-400 mt-0.5">{u.email}</p>
                        </div>
                      </div>
                    </td>
                    <td className="px-5 py-4">
                      <span className="inline-flex items-center gap-1.5 bg-teak-50 dark:bg-ink-raised border border-teak-100 text-teak-700 dark:text-teak-400 text-xs font-bold px-3 py-1.5 rounded-lg">
                        <FiZap size={10} /> {u.credits}
                      </span>
                    </td>
                    <td className="px-5 py-4">
                      {u.isAdmin
                        ? <span className="bg-violet-100 dark:bg-ink-raised text-violet-700 dark:text-violet-300 border border-violet-200 dark:border-violet-900 text-xs font-bold px-2.5 py-1 rounded-full flex items-center gap-1 w-fit"><FiShield size={9} /> Admin</span>
                        : <span className="bg-gray-100 dark:bg-ink-raised text-gray-500 dark:text-slate-400 text-xs font-semibold px-2.5 py-1 rounded-full">User</span>
                      }
                    </td>
                    <td className="px-5 py-4 text-xs text-gray-500 dark:text-slate-400">
                      {timeAgo(u.createdAt)}
                    </td>
                    <td className="px-5 py-4">
                      <div className="flex items-center gap-2">
                        <button onClick={() => setEditTarget(u)}
                          className="flex items-center gap-1.5 text-xs bg-teak-600 hover:bg-teak-700 text-white px-3 py-1.5 rounded-lg font-semibold transition shadow-sm">
                          <FiEdit2 size={11} /> Edit Credits
                        </button>
                        {u.isAdmin || String(u._id) === String(currentUser?._id) ? (
                          <button disabled
                            title={u.isAdmin ? 'Admin accounts cannot be deleted' : 'You cannot delete your own account'}
                            className="flex items-center gap-1.5 text-xs bg-gray-100 dark:bg-ink-raised text-gray-400 dark:text-slate-500 px-3 py-1.5 rounded-lg font-semibold cursor-not-allowed">
                            <FiTrash2 size={11} /> Delete
                          </button>
                        ) : (
                          <button onClick={() => { setDeleteError(''); setDeleteTarget(u); }} disabled={deletingId === u._id}
                            className="flex items-center gap-1.5 text-xs bg-red-600 hover:bg-red-700 text-white px-3 py-1.5 rounded-lg font-semibold transition shadow-sm disabled:opacity-60">
                            <FiTrash2 size={11} /> {deletingId === u._id ? 'Deleting…' : 'Delete'}
                          </button>
                        )}
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
            {!filtered.length && (
              <div className="text-center py-16">
                <FiUsers size={28} className="text-gray-300 dark:text-slate-600 mx-auto mb-2" />
                <p className="text-sm text-gray-400 dark:text-slate-500">{search ? 'No users match your search.' : 'No users found.'}</p>
              </div>
            )}
          </div>
        )}
      </div>
      {editTarget && <EditModal user={editTarget} onClose={() => setEditTarget(null)} onSave={handleSave} />}
      {deleteTarget && (
        <DeleteUserModal
          user={deleteTarget}
          deleting={deletingId === deleteTarget._id}
          error={deleteError}
          onClose={() => { if (deletingId !== deleteTarget._id) { setDeleteTarget(null); setDeleteError(''); } }}
          onConfirm={() => handleDelete(deleteTarget)}
        />
      )}
    </div>
  );
}

// ── System Settings (RAG) ──────────────────────────────────────────
function SystemSettings() {
  const [contexts, setContexts] = useState([]);
  const [loading, setLoading] = useState(true);
  const [form, setForm] = useState({ title: '', keywords: '', information: '' });
  const [saving, setSaving] = useState(false);
  const [confirmDeleteId, setConfirmDeleteId] = useState(null);
  const [deletingId, setDeletingId] = useState(null);

  useEffect(() => {
    api.get('/admin/contexts')
      .then(({ data }) => setContexts(Array.isArray(data) ? data : []))
      .catch(() => setContexts([]))
      .finally(() => setLoading(false));
  }, []);

  const handleAdd = async (e) => {
    e.preventDefault();
    setSaving(true);
    try {
      const keywords = form.keywords.split(',').map((k) => k.trim()).filter(Boolean);
      const { data } = await api.post('/admin/contexts', { ...form, keywords });
      setContexts((prev) => [data, ...prev]);
      setForm({ title: '', keywords: '', information: '' });
      toast.success('Context document saved.');
    } catch (err) {
      toast.error(err.response?.data?.message || 'Failed to save context');
    } finally { setSaving(false); }
  };

  const handleDelete = async (id) => {
    if (confirmDeleteId !== id) { setConfirmDeleteId(id); return; }
    setConfirmDeleteId(null);
    setDeletingId(id);
    try {
      await api.delete(`/admin/contexts/${id}`);
      setContexts((prev) => prev.filter((c) => c._id !== id));
      toast('Context removed.', { icon: '🗑️' });
    } catch { toast.error('Delete failed.'); }
    finally { setDeletingId(null); }
  };

  const inputClass = 'w-full border border-gray-200 dark:border-slate-800 bg-gray-50 dark:bg-ink-page text-gray-900 dark:text-white text-sm rounded-xl px-4 py-3 focus:outline-none focus:ring-2 focus:ring-teak-500 focus:bg-white dark:focus:bg-ink-raised transition placeholder-gray-400 dark:placeholder-slate-500';

  return (
    <div className="space-y-6">
      <div>
        <h2 className="text-xl font-black text-gray-900 dark:text-white mb-0.5">System Settings</h2>
        <p className="text-sm text-gray-500 dark:text-slate-400">Manage RAG context documents the AI references when generating</p>
      </div>

      <div className="bg-white dark:bg-ink-card border border-gray-100 dark:border-slate-800 rounded-2xl shadow-sm p-6">
        <div className="flex items-center gap-3 mb-5">
          <div className="w-9 h-9 bg-teak-100 dark:bg-ink-raised rounded-xl flex items-center justify-center">
            <FiPlus size={16} className="text-teak-600 dark:text-teak-400" />
          </div>
          <div>
            <h3 className="text-sm font-bold text-gray-900 dark:text-white">Add Context Document</h3>
            <p className="text-xs text-gray-500 dark:text-slate-400">AI references this when users mention matching keywords</p>
          </div>
        </div>
        <form onSubmit={handleAdd} className="space-y-4">
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            <div>
              <label className="block text-xs font-bold text-gray-600 dark:text-slate-400 mb-1.5 uppercase tracking-wide">Title</label>
              <input type="text" value={form.title} onChange={(e) => setForm({ ...form, title: e.target.value })}
                placeholder="e.g. Company Pricing FAQ" required className={inputClass} />
            </div>
            <div>
              <label className="block text-xs font-bold text-gray-600 dark:text-slate-400 mb-1.5 uppercase tracking-wide">
                Keywords <span className="text-gray-400 dark:text-slate-500 font-normal normal-case">(comma-separated)</span>
              </label>
              <input type="text" value={form.keywords} onChange={(e) => setForm({ ...form, keywords: e.target.value })}
                placeholder="pricing, refund, plan" className={inputClass} />
            </div>
          </div>
          <div>
            <label className="block text-xs font-bold text-gray-600 dark:text-slate-400 mb-1.5 uppercase tracking-wide">Reference Information</label>
            <textarea value={form.information} onChange={(e) => setForm({ ...form, information: e.target.value })}
              rows={4} placeholder="Paste trusted reference content that the AI should use..." required
              className={`${inputClass} resize-none`} />
          </div>
          <button type="submit" disabled={saving}
            className="bg-teak-600 hover:bg-teak-700 text-white text-sm px-6 py-3 rounded-xl font-bold transition disabled:opacity-60 flex items-center gap-2 shadow-sm">
            {saving ? <span className="animate-spin h-4 w-4 border-2 border-white border-t-transparent rounded-full" /> : <FiPlus size={14} />}
            Save Context Document
          </button>
        </form>
      </div>

      <div className="bg-white dark:bg-ink-card border border-gray-100 dark:border-slate-800 rounded-2xl shadow-sm overflow-hidden">
        <div className="px-6 py-4 border-b border-gray-100 dark:border-slate-800 flex items-center justify-between">
          <div className="flex items-center gap-2">
            <FiDatabase size={14} className="text-teak-600 dark:text-teak-400" />
            <h3 className="font-bold text-gray-900 dark:text-white text-sm">Saved Context Documents</h3>
          </div>
          <span className="text-xs text-gray-400 dark:text-slate-500 bg-gray-100 dark:bg-ink-raised px-2.5 py-1 rounded-full font-medium">{contexts.length} total</span>
        </div>
        {loading ? (
          <div className="py-16 flex flex-col items-center gap-3">
            <span className="animate-spin h-6 w-6 border-2 border-teak-500 border-t-transparent rounded-full" />
            <p className="text-sm text-gray-400 dark:text-slate-500">Loading...</p>
          </div>
        ) : !contexts.length ? (
          <div className="text-center py-16">
            <FiDatabase size={28} className="text-gray-300 dark:text-slate-600 mx-auto mb-2" />
            <p className="text-sm text-gray-400 dark:text-slate-500">No context documents yet.</p>
          </div>
        ) : (
          <div className="divide-y divide-gray-50 dark:divide-slate-800">
            {contexts.map((ctx) => (
              <div key={ctx._id} className="px-6 py-4 hover:bg-gray-50/80 dark:hover:bg-ink-raised/80 transition">
                <div className="flex items-start justify-between gap-4">
                  <div className="flex-1 min-w-0">
                    <p className="font-bold text-gray-900 dark:text-white text-sm">{ctx.title}</p>
                    <div className="flex flex-wrap gap-1.5 mt-2">
                      {ctx.keywords?.map((kw, i) => (
                        <span key={i} className="bg-teak-100 dark:bg-ink-raised text-teak-700 dark:text-teak-400 border border-teak-200 text-xs px-2.5 py-0.5 rounded-full font-medium">{kw}</span>
                      ))}
                    </div>
                    <p className="text-xs text-gray-500 dark:text-slate-400 mt-2 line-clamp-2 leading-relaxed">{ctx.information}</p>
                  </div>
                  <button onClick={() => handleDelete(ctx._id)} disabled={deletingId === ctx._id}
                    title={confirmDeleteId === ctx._id ? 'Click again to confirm delete' : 'Delete context'}
                    className={`h-8 flex items-center justify-center rounded-xl transition flex-shrink-0 border border-transparent ${
                      confirmDeleteId === ctx._id
                        ? 'px-3 bg-red-600 text-white text-xs font-bold hover:bg-red-700 disabled:opacity-60'
                        : 'w-8 hover:bg-red-50 text-gray-400 dark:text-slate-500 hover:text-red-500 hover:border-red-100'
                    }`}>
                    {deletingId === ctx._id
                      ? <span className="animate-spin h-4 w-4 border-2 border-white border-t-transparent rounded-full" />
                      : confirmDeleteId === ctx._id ? 'Confirm?' : <FiTrash2 size={13} />}
                  </button>
                </div>
              </div>
            ))}
          </div>
        )}
      </div>
    </div>
  );
}

// ── Translation Suggestions (user-submitted glossary terms) ───────
// Approving persists the term server-side (persistApprovedTerm) —
// nothing needs copying. Rejecting stores an optional reason.
function TranslationSuggestions() {
  const [status, setStatus] = useState('pending');
  const [suggestions, setSuggestions] = useState([]);
  const [loading, setLoading] = useState(true);
  const [actingId, setActingId] = useState(null);

  useEffect(() => {
    setLoading(true);
    api.get('/glossary/suggestions', { params: { status } })
      .then(({ data }) => setSuggestions(Array.isArray(data) ? data : []))
      .catch(() => setSuggestions([]))
      .finally(() => setLoading(false));
  }, [status]);

  const decide = async (id, action) => {
    let reason;
    if (action === 'reject') {
      reason = prompt('Reason for rejecting (optional):');
      if (reason === null) return; // cancelled — leave the suggestion pending
    }
    setActingId(id);
    try {
      await api.post(`/glossary/suggestions/${id}/${action}`, action === 'reject' ? { reason } : undefined);
      // A decided row no longer belongs under Pending.
      setSuggestions((prev) => prev.filter((s) => s._id !== id));
      if (action === 'approve') {
        toast.success('Approved — already saved to the glossary');
      } else {
        toast('Suggestion rejected.', { icon: '🗑️' });
      }
    } catch (err) {
      toast.error(err.response?.data?.message || 'Could not update suggestion');
    } finally {
      setActingId(null);
    }
  };

  const statusBadge = (s) => ({
    pending: 'bg-amber-100 dark:bg-ink-raised text-amber-700 dark:text-amber-300 border-amber-200 dark:border-amber-900',
    approved: 'bg-emerald-100 dark:bg-ink-raised text-emerald-700 dark:text-emerald-300 border-emerald-200 dark:border-emerald-900',
    rejected: 'bg-red-100 dark:bg-ink-raised text-red-700 dark:text-red-300 border-red-200 dark:border-red-900',
  }[s] || 'bg-gray-100 dark:bg-ink-raised text-gray-600 dark:text-slate-400 border-gray-200 dark:border-slate-800');

  return (
    <div className="space-y-6">
      <div>
        <h2 className="text-xl font-black text-gray-900 dark:text-white mb-0.5">Translation Suggestions</h2>
        <p className="text-sm text-gray-500 dark:text-slate-400">Users suggest better words — approve to add them to the dictionary</p>
      </div>

      <div className="flex gap-2">
        {['pending', 'approved', 'rejected'].map((s) => (
          <button key={s} onClick={() => setStatus(s)}
            className={`px-4 py-2 rounded-xl text-sm font-medium capitalize transition ${
              status === s ? 'bg-teak-600 text-white shadow-sm' : 'bg-white dark:bg-ink-card text-gray-600 dark:text-slate-400 border border-gray-200 dark:border-slate-800 hover:bg-gray-50 dark:hover:bg-ink-raised'
            }`}>
            {s}
          </button>
        ))}
      </div>

      <div className="bg-white dark:bg-ink-card border border-gray-100 dark:border-slate-800 rounded-2xl shadow-sm overflow-hidden">
        <div className="px-6 py-4 border-b border-gray-100 dark:border-slate-800 flex items-center justify-between">
          <div className="flex items-center gap-2">
            <FiGlobe size={14} className="text-teak-600 dark:text-teak-400" />
            <h3 className="font-bold text-gray-900 dark:text-white text-sm capitalize">{status} suggestions</h3>
          </div>
          <span className="text-xs text-gray-400 dark:text-slate-500 bg-gray-100 dark:bg-ink-raised px-2.5 py-1 rounded-full font-medium">showing {suggestions.length} (latest 100)</span>
        </div>
        {loading ? (
          <div className="py-16 flex flex-col items-center gap-3">
            <span className="animate-spin h-6 w-6 border-2 border-teak-500 border-t-transparent rounded-full" />
            <p className="text-sm text-gray-400 dark:text-slate-500">Loading...</p>
          </div>
        ) : !suggestions.length ? (
          <div className="text-center py-16">
            <FiGlobe size={28} className="text-gray-300 dark:text-slate-600 mx-auto mb-2" />
            <p className="text-sm text-gray-400 dark:text-slate-500">No {status} suggestions.</p>
          </div>
        ) : (
          <div className="divide-y divide-gray-50 dark:divide-slate-800">
            {suggestions.map((s) => (
              <div key={s._id} className="px-6 py-4 hover:bg-gray-50/80 dark:hover:bg-ink-raised/80 transition">
                <div className="flex flex-col gap-3 min-[420px]:flex-row items-start justify-between">
                  <div className="flex-1 min-w-0">
                    <p className="font-bold text-gray-900 dark:text-white text-sm break-words">
                      {s.word} <span className="text-gray-400 dark:text-slate-500 font-medium">→</span>{' '}
                      <span className="text-teak-700 dark:text-teak-400">{s.suggestedTranslation}</span>{' '}
                      <span className="text-xs font-medium text-gray-500 dark:text-slate-400">({s.language})</span>
                    </p>
                    {s.note && <p className="text-xs text-gray-500 dark:text-slate-400 mt-1 leading-relaxed break-words">{s.note}</p>}
                    <p className="text-xs text-gray-400 dark:text-slate-500 mt-2">
                      by {s.suggestedBy?.name || s.suggestedBy?.email || 'unknown'} ·{' '}
                      {timeAgo(s.createdAt)}
                      {s.status !== 'pending' && ` · ${s.status}`}
                      {s.rejectReason && ` · reason: ${s.rejectReason}`}
                    </p>
                  </div>
                  <div className="flex items-center gap-2 flex-shrink-0 flex-wrap">
                    <span className={`text-xs px-2.5 py-1 rounded-full font-medium border capitalize ${statusBadge(s.status)}`}>
                      {s.status}
                    </span>
                    {s.status === 'pending' && (
                      <>
                        <button onClick={() => decide(s._id, 'approve')} disabled={actingId === s._id}
                          className="inline-flex items-center gap-1 bg-emerald-600 hover:bg-emerald-700 text-white text-xs px-3 py-2 rounded-lg font-semibold transition disabled:opacity-50">
                          <FiCheck size={12} /> Approve
                        </button>
                        <button onClick={() => decide(s._id, 'reject')} disabled={actingId === s._id}
                          className="inline-flex items-center gap-1 bg-white dark:bg-ink-card border border-red-200 dark:border-red-900 hover:bg-red-50 text-red-600 dark:text-red-400 text-xs px-3 py-2 rounded-lg font-semibold transition disabled:opacity-50">
                          <FiX size={12} /> Reject
                        </button>
                      </>
                    )}
                  </div>
                </div>
              </div>
            ))}
          </div>
        )}
      </div>
    </div>
  );
}

// ── Testing Feedback (temporary) ───────────────────────────────────
// Reports from the floating Feedback button — newest first, newest 100.
function FeedbackList() {
  const [items, setItems] = useState([]);
  const [loading, setLoading] = useState(true);
  const [fixingId, setFixingId] = useState(null);

  useEffect(() => {
    api.get('/feedback')
      .then(({ data }) => setItems(Array.isArray(data) ? data : []))
      .catch(() => setItems([]))
      .finally(() => setLoading(false));
  }, []);

  const markFixed = async (id) => {
    setFixingId(id);
    try {
      const { data } = await api.patch(`/feedback/${id}/resolve`);
      setItems((list) => list.map((f) => (f._id === id ? { ...f, status: data.status, resolvedAt: data.resolvedAt } : f)));
      toast.success(data.emailSent ? 'Marked as fixed — a thank-you email was sent' : 'Marked as fixed');
    } catch {
      toast.error('Could not mark as fixed.');
    } finally {
      setFixingId(null);
    }
  };

  const categoryBadge = (category) => ({
    Bug: 'bg-red-100 dark:bg-ink-raised text-red-700 dark:text-red-300 border-red-200 dark:border-red-900',
    Suggestion: 'bg-teak-100 dark:bg-ink-raised text-teak-700 dark:text-teak-400 border-teak-200',
    Other: 'bg-gray-100 dark:bg-ink-raised text-gray-600 dark:text-slate-400 border-gray-200 dark:border-slate-800',
  }[category] || 'bg-gray-100 dark:bg-ink-raised text-gray-600 dark:text-slate-400 border-gray-200 dark:border-slate-800');

  return (
    <div className="space-y-6">
      <div>
        <h2 className="text-xl font-black text-gray-900 dark:text-white mb-0.5">Feedback</h2>
        <p className="text-sm text-gray-500 dark:text-slate-400">Tester reports from the floating Feedback button — newest first</p>
      </div>

      <div className="bg-white dark:bg-ink-card border border-gray-100 dark:border-slate-800 rounded-2xl shadow-sm overflow-hidden">
        <div className="px-6 py-4 border-b border-gray-100 dark:border-slate-800 flex items-center justify-between">
          <div className="flex items-center gap-2">
            <FiMessageSquare size={14} className="text-teak-600 dark:text-teak-400" />
            <h3 className="font-bold text-gray-900 dark:text-white text-sm">All feedback</h3>
          </div>
          <span className="text-xs text-gray-400 dark:text-slate-500 bg-gray-100 dark:bg-ink-raised px-2.5 py-1 rounded-full font-medium">showing {items.length} (latest 100)</span>
        </div>
        {loading ? (
          <div className="py-16 flex flex-col items-center gap-3">
            <span className="animate-spin h-6 w-6 border-2 border-teak-500 border-t-transparent rounded-full" />
            <p className="text-sm text-gray-400 dark:text-slate-500">Loading...</p>
          </div>
        ) : !items.length ? (
          <div className="text-center py-16">
            <FiMessageSquare size={28} className="text-gray-300 dark:text-slate-600 mx-auto mb-2" />
            <p className="text-sm text-gray-400 dark:text-slate-500">No feedback yet.</p>
          </div>
        ) : (
          <ul className="divide-y divide-gray-100 dark:divide-slate-800">
            {items.map((item) => (
              <li key={item._id} className="px-6 py-4">
                <div className="flex items-center gap-2 flex-wrap mb-1.5">
                  <span className={`text-xs font-bold px-2.5 py-0.5 rounded-full border ${categoryBadge(item.category)}`}>
                    {item.category}
                  </span>
                  <span className="font-mono text-xs text-gray-500 dark:text-slate-400 bg-gray-100 dark:bg-ink-raised px-1.5 py-0.5 rounded">{item.page}</span>
                  <span className="text-xs text-gray-400 dark:text-slate-500 ml-auto">
                    {timeAgo(item.createdAt)}
                  </span>
                </div>
                <p className="text-sm text-gray-800 dark:text-slate-100 whitespace-pre-wrap">{item.message}</p>
                <p className="text-xs text-gray-400 dark:text-slate-500 mt-1.5">
                  {item.name || 'Anonymous'}
                  {item.user?.email ? ` · ${item.user.email}` : ''}
                </p>
                <div className="flex items-center gap-2 mt-2">
                  <span className={`text-xs font-bold px-2.5 py-0.5 rounded-full border ${item.status === 'resolved' ? 'bg-emerald-100 dark:bg-ink-raised text-emerald-700 dark:text-emerald-300 border-emerald-200 dark:border-emerald-900' : 'bg-amber-100 dark:bg-ink-raised text-amber-700 dark:text-amber-300 border-amber-200 dark:border-amber-900'}`}>
                    {item.status === 'resolved' ? 'Fixed' : 'Open'}
                  </span>
                  {item.status !== 'resolved' && (
                    <button onClick={() => markFixed(item._id)} disabled={fixingId === item._id}
                      className="text-xs font-bold text-teak-700 dark:text-teak-400 hover:underline disabled:opacity-50 disabled:no-underline inline-flex items-center gap-1">
                      {fixingId === item._id && <span className="animate-spin h-3 w-3 border-2 border-teak-500 border-t-transparent rounded-full" />}
                      {fixingId === item._id ? 'Marking…' : 'Mark as fixed'}
                    </button>
                  )}
                </div>
              </li>
            ))}
          </ul>
        )}
      </div>
    </div>
  );
}

// ── Sidebar Nav ────────────────────────────────────────────────────
const NAV = [
  { key: 'overview', label: 'Overview', icon: FiBarChart2 },
  { key: 'users', label: 'User Management', icon: FiUsers },
  { key: 'suggestions', label: 'Translation Suggestions', icon: FiGlobe },
  { key: 'feedback', label: 'Feedback', icon: FiMessageSquare },
  { key: 'settings', label: 'System Settings', icon: FiSettings },
];

// ── Main Admin Page ────────────────────────────────────────────────
export default function Admin() {
  const { user } = useAuth();
  const [section, setSection] = useState('overview');
  const [sidebarOpen, setSidebarOpen] = useState(false);
  const [sidebarCollapsed, setSidebarCollapsed] = useState(false);
  const [stats, setStats] = useState(null);
  const [loadingStats, setLoadingStats] = useState(true);
  const [statsError, setStatsError] = useState(false);

  useEffect(() => {
    if (!user?.isAdmin) return;
    api.get('/admin/stats')
      .then(({ data }) => setStats(data))
      .catch(() => setStatsError(true))
      .finally(() => setLoadingStats(false));
  }, [user]);

  if (!user?.isAdmin) return <Navigate to="/dashboard" replace />;

  return (
    <div className="min-h-screen bg-gray-50 dark:bg-ink-page flex">
      <Seo title="Penlix Admin" description="Penlix admin panel — users, credits and activity." path="/admin" noindex />

      {/* ── Dark Sidebar ────────────────────────────────────── */}
      {/* Mobile: hidden drawer (overlay), opened from the top bar.
          md+: normal fixed sidebar, exactly as before. */}
      {sidebarOpen && (
        <div className="fixed inset-0 bg-black/50 z-40 md:hidden" onClick={() => setSidebarOpen(false)} aria-hidden="true" />
      )}
      <aside className={`fixed md:static inset-y-0 left-0 z-50 md:z-auto w-64 max-w-[70vw] bg-gray-900 flex flex-col py-6 px-3 flex-shrink-0 shadow-lg overflow-y-auto transition-transform duration-300 ${sidebarOpen ? 'translate-x-0' : '-translate-x-full md:translate-x-0'} ${sidebarCollapsed ? 'md:hidden' : ''}`}>
        <div className="flex items-center justify-between px-3 mb-8">
          <div className="flex items-center gap-2.5">
            <div className="w-9 h-9 bg-gradient-to-br from-teak-500 to-teak-700 rounded-xl flex items-center justify-center shadow-lg">
              <FiEdit3 size={15} className="text-white" />
            </div>
            <div>
              <p className="text-sm font-black text-white tracking-tight">Penlix</p>
              <p className="text-xs text-gray-400 dark:text-slate-500">Admin Panel</p>
            </div>
          </div>
          <button onClick={() => setSidebarOpen(false)} aria-label="Close menu"
            className="md:hidden w-8 h-8 flex items-center justify-center rounded-lg text-gray-400 hover:text-white hover:bg-white/10 transition">
            <FiX size={18} />
          </button>
        </div>

        <p className="text-xs font-bold text-gray-500 dark:text-slate-400 uppercase tracking-widest px-3 mb-2">Navigation</p>
        <nav className="space-y-0.5 flex-1">
          {NAV.map(({ key, label, icon: Icon }) => (
            <button key={key} onClick={() => { setSection(key); setSidebarOpen(false); }}
              className={`w-full flex items-center gap-3 px-3 py-2.5 rounded-xl text-sm font-medium transition ${
                section === key
                  ? 'bg-teak-600 text-white shadow-sm shadow-teak-900/20'
                  : 'text-gray-400 hover:text-white hover:bg-white/8'
              }`}>
              <Icon size={15} /> {label}
            </button>
          ))}
        </nav>

        <div className="mt-auto pt-4 border-t border-white/10">
          <div className="px-3 mb-3">
            <p className="text-xs text-gray-500 dark:text-slate-400 mb-0.5">Signed in as</p>
            <p className="text-xs font-semibold text-gray-300 truncate">{user?.email}</p>
          </div>
          <Link to="/dashboard"
            className="flex items-center gap-2 px-3 py-2.5 rounded-xl text-xs text-gray-500 dark:text-slate-400 hover:text-white hover:bg-white/10 transition font-medium">
            <FiArrowLeft size={13} /> Back to Dashboard
          </Link>
        </div>
      </aside>

      {/* ── Main Content ─────────────────────────────────────── */}
      <main className="flex-1 overflow-y-auto min-w-0">
        {/* Top bar */}
        <div className="bg-white dark:bg-ink-card border-b border-gray-100 dark:border-slate-800 px-4 sm:px-8 py-4 flex items-center justify-between gap-3 shadow-sm">
          <div className="flex items-center gap-2 min-w-0 flex-1">
            <button onClick={() => setSidebarOpen(true)} aria-label="Open menu"
              className="md:hidden w-9 h-9 flex items-center justify-center rounded-lg text-gray-500 dark:text-slate-400 hover:text-gray-900 dark:hover:text-white hover:bg-gray-100 dark:hover:bg-ink-raised transition flex-shrink-0">
              <DrawerIcon size={18} direction="left" />
            </button>
            {/* Desktop: collapse / expand the sidebar so it can be closed when not needed. */}
            <button onClick={() => setSidebarCollapsed((value) => !value)}
              aria-label={sidebarCollapsed ? 'Show sidebar' : 'Hide sidebar'}
              className="hidden md:flex w-9 h-9 items-center justify-center rounded-lg text-gray-500 dark:text-slate-400 hover:text-gray-900 dark:hover:text-white hover:bg-gray-100 dark:hover:bg-ink-raised transition flex-shrink-0">
              {sidebarCollapsed ? <FiChevronsRight size={18} /> : <FiChevronsLeft size={18} />}
            </button>
            <div className="min-w-0">
              <h1 className="font-black text-gray-900 dark:text-white text-lg truncate">{NAV.find((n) => n.key === section)?.label}</h1>
              <p className="text-xs text-gray-400 dark:text-slate-500 truncate">Penlix Admin · {new Date().toLocaleDateString('en-US', { weekday: 'long', month: 'long', day: 'numeric' })}</p>
            </div>
          </div>
          <div className="flex items-center gap-2 flex-shrink-0">
            <span className="text-xs bg-violet-100 dark:bg-ink-raised text-violet-700 dark:text-violet-300 border border-violet-200 dark:border-violet-900 font-bold px-3 py-1.5 rounded-full flex items-center gap-1.5">
              <FiShield size={10} /> Admin Access
            </span>
          </div>
        </div>

        <div className="max-w-5xl mx-auto px-4 sm:px-8 pt-7 pb-24">
          {section === 'overview' && <Overview stats={stats} loadingStats={loadingStats} statsError={statsError} />}
          {section === 'users' && <UserManagement />}
          {section === 'suggestions' && <TranslationSuggestions />}
          {section === 'feedback' && <FeedbackList />}
          {section === 'settings' && <SystemSettings />}
        </div>
      </main>
    </div>
  );
}
