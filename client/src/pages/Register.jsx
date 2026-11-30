import { useState } from 'react';
import { Link, useNavigate, Navigate } from 'react-router-dom';
import { useAuth } from '../context/AuthContext.js';
import toast from 'react-hot-toast';
import { FiAlertCircle, FiCheck, FiArrowLeft, FiZap } from 'react-icons/fi';
import Seo from '../components/Seo.jsx';

const PERKS = [
  '20 free credits after verifying your email — no card needed',
  'Stream AI content in 102 languages',
  'Reality Check scores every generation',
  'SEO package + inline images for blogs',
  'PDF Deep Analyzer included',
];

export default function Register() {
  const { register, user } = useAuth();
  const navigate = useNavigate();
  const [form, setForm] = useState({ name: '', email: '', password: '' });
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(false);

  // Already signed in — no reason to sit on the sign-up form.
  if (user) return <Navigate to="/dashboard" replace />;

  const handleChange = (e) => setForm({ ...form, [e.target.name]: e.target.value });

  const handleSubmit = async (e) => {
    e.preventDefault();
    setLoading(true); setError('');
    try {
      const { data } = await register(form.name, form.email, form.password);
      toast.success(data?.message || 'Account created — welcome to Penlix!');
      navigate('/dashboard');
    } catch (err) {
      const message = err.response?.data?.message || 'Registration failed. Please try again.';
      setError(message);
      toast.error(message);
    } finally {
      setLoading(false);
    }
  };

  const inputClass = 'w-full bg-gray-50 dark:bg-ink-page border border-gray-200 dark:border-slate-800 rounded-xl px-4 py-3 text-sm text-gray-900 dark:text-white focus:outline-none focus:ring-2 focus:ring-teak-500 focus:border-teak-500 focus:bg-white dark:focus:bg-ink-raised transition placeholder-gray-400 dark:placeholder-slate-500';

  return (
    <div className="min-h-screen flex">
      <Seo title="Create Your Penlix Account — Free Credits" description="Create a free Penlix account and start generating AI content in 102 languages. No credit card required." path="/register" noindex />

      {/* ── Left: Feature panel ──────────────────────────────── */}
      <div className="hidden lg:flex w-[44%] bg-gradient-to-br from-gray-950 via-teak-950 to-gray-900 flex-col justify-between p-12 flex-shrink-0">
        <Link to="/" className="flex items-center gap-2.5">
          <img src="/brand/penlix-mark-white.svg" alt="Penlix" className="h-9 w-auto" />
          <span className="text-white font-black text-2xl tracking-tight">Penlix</span>
        </Link>

        <div>
          <div className="inline-flex items-center gap-2 bg-teak-500/20 border border-teak-400/30 text-teak-300 text-xs font-bold px-4 py-1.5 rounded-full mb-6">
            <FiZap size={11} /> 20 free credits — no credit card
          </div>
          <h2 className="text-4xl font-black text-white leading-tight mb-4 tracking-tight">
            Your AI content<br />studio awaits.
          </h2>
          <p className="text-teak-300 text-sm mb-8 leading-relaxed">
            Create an account in 30 seconds and start generating content that your audience actually reads.
          </p>
          <div className="space-y-3">
            {PERKS.map((p) => (
              <div key={p} className="flex items-center gap-3">
                <div className="w-5 h-5 rounded-full bg-emerald-500/20 border border-emerald-400/30 flex items-center justify-center flex-shrink-0">
                  <FiCheck size={10} className="text-emerald-400" />
                </div>
                <span className="text-gray-300 text-sm">{p}</span>
              </div>
            ))}
          </div>
        </div>

        {/* "10s Avg. time" was an unverified claim, so it is gone.
            "5 Content types" is real: Blog, Social, Email, Ad, Product
            (server/config/contentTypes.js, mirrored in Generator.jsx). */}
        <div className="grid grid-cols-2 gap-3">
          {[['23', 'Languages'], ['5', 'Content types']].map(([val, label]) => (
            <div key={label} className="bg-white/5 dark:bg-ink-card/5 border border-white/10 rounded-xl p-4 text-center">
              <p className="text-2xl font-black text-white">{val}</p>
              <p className="text-xs text-gray-400 dark:text-slate-500 mt-1">{label}</p>
            </div>
          ))}
        </div>
      </div>

      {/* ── Right: Form ─────────────────────────────────────── */}
      <div className="flex-1 flex items-center justify-center p-8 bg-white dark:bg-ink-card">
        <div className="w-full max-w-[360px]">

          {/* Mobile logo */}
          <Link to="/" className="flex items-center gap-2 mb-10 lg:hidden">
            <img src="/brand/penlix-mark.svg" alt="Penlix" className="h-8 w-auto dark:hidden" />
            <img src="/brand/penlix-mark-white.svg" alt="Penlix" className="h-8 w-auto hidden dark:block" />
            <span className="font-black text-gray-900 dark:text-white text-xl">Penlix</span>
          </Link>

          <h1 className="text-3xl font-black text-gray-950 dark:text-white mb-1 tracking-tight">Create your account</h1>
          <p className="text-gray-500 dark:text-slate-400 text-sm mb-8">Get 20 free credits after verifying your email — no card needed</p>

          {error && (
            <div className="flex items-start gap-3 bg-red-50 dark:bg-ink-raised border border-red-100 dark:border-red-900 text-red-700 dark:text-red-300 text-sm px-4 py-3.5 rounded-xl mb-5">
              <FiAlertCircle size={15} className="flex-shrink-0 mt-0.5 text-red-500" />
              <p className="text-xs">{error}</p>
            </div>
          )}

          <form onSubmit={handleSubmit} className="space-y-4">
            <div>
              <label className="block text-xs font-semibold text-gray-700 dark:text-slate-200 mb-1.5 uppercase tracking-wide">Full name</label>
              <input type="text" name="name" value={form.name} onChange={handleChange} required autoComplete="name"
                placeholder="Your name" className={inputClass} />
            </div>
            <div>
              <label className="block text-xs font-semibold text-gray-700 dark:text-slate-200 mb-1.5 uppercase tracking-wide">Email</label>
              <input type="email" name="email" value={form.email} onChange={handleChange} required autoComplete="email"
                placeholder="you@example.com" className={inputClass} />
            </div>
            <div>
              <label className="block text-xs font-semibold text-gray-700 dark:text-slate-200 mb-1.5 uppercase tracking-wide">Password</label>
              <input type="password" name="password" value={form.password} onChange={handleChange} required minLength={6} autoComplete="new-password"
                placeholder="Min. 6 characters" className={inputClass} />
            </div>

            <button type="submit" disabled={loading}
              className="w-full bg-teak-600 hover:bg-teak-700 text-white py-3.5 rounded-xl font-bold transition disabled:opacity-60 text-sm shadow-md shadow-teak-900/20 mt-2 flex items-center justify-center gap-2">
              {loading ? (
                <><span className="animate-spin h-4 w-4 border-2 border-white border-t-transparent rounded-full" /> Creating account...</>
              ) : (
                <><FiZap size={14} /> Create free account</>
              )}
            </button>
          </form>

          <p className="text-xs text-gray-400 dark:text-slate-500 text-center mt-4 leading-relaxed">
            By creating an account you agree to our{' '}
            <Link to="/privacy" className="text-indigo-600 dark:text-ink-link hover:underline font-medium">privacy policy</Link>.
          </p>

          <div className="mt-6 pt-6 border-t border-gray-100 dark:border-slate-800 flex items-center justify-between text-sm">
            <Link to="/" className="text-gray-400 dark:text-slate-500 hover:text-gray-600 dark:hover:text-slate-400 flex items-center gap-1 transition">
              <FiArrowLeft size={12} /> Home
            </Link>
            <span className="text-gray-500 dark:text-slate-400">
              Have an account?{' '}
              <Link to="/login" className="text-indigo-600 dark:text-ink-link hover:text-indigo-800 dark:hover:text-ink-link font-semibold transition">
                Sign in
              </Link>
            </span>
          </div>
        </div>
      </div>
    </div>
  );
}
