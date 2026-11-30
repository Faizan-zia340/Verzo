import { Link } from 'react-router-dom';
import { useEffect, useState } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import {
  FiZap, FiEdit3, FiTrendingUp, FiGlobe, FiFileText,
  FiImage, FiDownload, FiShare2, FiArrowRight, FiCheck, FiStar,
} from 'react-icons/fi';
import { useAuth } from '../context/AuthContext.js';
// Count posts without bundling their content: a static import of the blog
// index would pull all 30 .md files into the main chunk (Home is eager).
// The glob only records the file paths — the content stays in the lazy
// blog chunk that BlogList/BlogPost already load.
const BLOG_POST_COUNT = Object.keys(import.meta.glob('../content/blog/*.md', { query: '?raw', import: 'default' })).length;
import Seo from '../components/Seo.jsx';

const fade = (delay = 0) => ({
  initial: { opacity: 0, y: 24 },
  animate: { opacity: 1, y: 0 },
  transition: { duration: 0.55, delay, ease: [0.22, 1, 0.36, 1] },
});

const FEATURES = [
  { icon: FiZap, title: 'Streaming AI Generation', desc: 'Watch your content appear word-by-word in real time — with Reality Check scoring on every output.', color: 'text-teak-600 dark:text-teak-400', bg: 'bg-teak-50 dark:bg-ink-raised', border: 'border-teak-100 dark:border-slate-800' },
  { icon: FiGlobe, title: '108 Languages & Dialects', desc: 'English, Karachi/Lahore Urdu, Gulf Arabic, French, German, Hindi, Chinese, Japanese and many more.', color: 'text-violet-600 dark:text-violet-400', bg: 'bg-violet-50 dark:bg-ink-raised', border: 'border-violet-100 dark:border-slate-800' },
  { icon: FiEdit3, title: 'One-Click Tuning', desc: 'Shorten, boost engagement, add professionalism or reduce hype — refine any output for 1 credit.', color: 'text-sky-600 dark:text-sky-400', bg: 'bg-sky-50 dark:bg-ink-raised', border: 'border-sky-100 dark:border-slate-800' },
  { icon: FiTrendingUp, title: 'SEO Package Built-in', desc: 'Every generation includes a meta title, meta description, and 5 targeted keywords — automatically.', color: 'text-emerald-600 dark:text-emerald-400', bg: 'bg-emerald-50 dark:bg-ink-raised', border: 'border-emerald-100 dark:border-slate-800' },
  { icon: FiFileText, title: 'PDF Deep Analyzer', desc: 'Upload any PDF — get structured study notes, chapter summaries, and a 10-question test bank instantly.', color: 'text-amber-600 dark:text-amber-400', bg: 'bg-amber-50 dark:bg-ink-raised', border: 'border-amber-100 dark:border-slate-800' },
  { icon: FiImage, title: 'Inline Blog Images', desc: 'Real Unsplash photos downloaded, analyzed by Penlix Vision, and embedded at the perfect spots in your blog.', color: 'text-rose-600 dark:text-rose-400', bg: 'bg-rose-50 dark:bg-ink-raised', border: 'border-rose-100 dark:border-slate-800' },
  { icon: FiDownload, title: 'One-Click Export', desc: 'Download your content as PDF, DOCX or TXT — or copy it to the clipboard — with one click.', color: 'text-teal-600 dark:text-teal-400', bg: 'bg-teal-50 dark:bg-ink-raised', border: 'border-teal-100 dark:border-slate-800' },
  { icon: FiShare2, title: 'Social Share', desc: 'Share directly to LinkedIn or Twitter/X without copying and pasting anything. One button.', color: 'text-pink-600 dark:text-pink-400', bg: 'bg-pink-50 dark:bg-ink-raised', border: 'border-pink-100 dark:border-slate-800' },
  { icon: FiStar, title: 'Reality Check Scoring', desc: 'Reality Check scores every output out of 10 on human-ness, punchiness and clichés — so you see what to trust before you publish.', color: 'text-amber-600 dark:text-amber-400', bg: 'bg-amber-50 dark:bg-ink-raised', border: 'border-amber-100 dark:border-slate-800' },
];

const STATS = [
  { value: '108', label: 'Languages' },
  { value: '5', label: 'Content types' },
  { value: String(BLOG_POST_COUNT), label: 'Blog posts' },
  { value: '20', label: 'Free credits' },
];

const TRUST = [
  'Real-time streaming output',
  'Reality Check scoring',
  'Auto-generated SEO metadata',
  'No credit card required',
];

// Hero H1 stays static for SEO; this line rotates through 6 languages
// (all 108 would take over a minute per cycle) as a live multilingual demo.
const ROTATING_LINES = [
  'Write in English',
  'Roman Urdu mein likhein',
  'اردو میں لکھیں',
  'Escribe en español',
  'Écrivez en français',
  'Schreiben Sie auf Deutsch',
];

function RotatingLanguageLine() {
  const [index, setIndex] = useState(0);
  useEffect(() => {
    const timer = setInterval(() => setIndex((i) => (i + 1) % ROTATING_LINES.length), 2600);
    return () => clearInterval(timer);
  }, []);
  return (
    <span className="inline-flex items-center gap-2 text-base font-semibold text-teak-700 dark:text-teak-400">
      <FiGlobe size={16} className="flex-shrink-0" />
      <AnimatePresence mode="wait">
        <motion.span
          key={index}
          initial={{ opacity: 0, y: 8 }}
          animate={{ opacity: 1, y: 0 }}
          exit={{ opacity: 0, y: -8 }}
          transition={{ duration: 0.3 }}
        >
          {ROTATING_LINES[index]}
        </motion.span>
      </AnimatePresence>
    </span>
  );
}

export default function Home() {
  const { user } = useAuth();
  // Cached session: CTAs show the right state at once, /auth/me
  // validates in the background and flips them if the session is dead.
  const loggedIn = !!user;

  return (
    <main className="bg-white dark:bg-ink-card min-h-screen overflow-hidden">
      <Seo title="Penlix — AI Content That Converts" description="Penlix is an AI content generator that writes, refines and organises marketing content — blogs, emails, social posts and ads — in minutes." path="/" />

      {/* ── Hero ───────────────────────────────────────────────── */}
      <section className="relative bg-gradient-to-b from-slate-50 via-teak-50/30 to-white dark:from-ink-page dark:via-teak-950/25 dark:to-ink-card pt-20 pb-20 px-4">
        <div className="absolute inset-0 bg-[radial-gradient(ellipse_at_top,_var(--tw-gradient-stops))] from-teak-100/40 via-transparent to-transparent dark:from-teak-500/15 dark:via-transparent dark:to-transparent" />

        <div className="max-w-4xl mx-auto text-center relative">
          <motion.div {...fade(0)}>
            <span className="inline-flex items-center gap-2 bg-white dark:bg-ink-card border border-teak-200 text-teak-700 dark:text-teak-400 text-xs font-semibold px-4 py-1.5 rounded-full mb-8 shadow-sm">
              <span className="w-1.5 h-1.5 rounded-full bg-green-400 animate-pulse" />
              Powered by Penlix AI · Reality Check scoring
            </span>
          </motion.div>

          <motion.h1 {...fade(0.07)} className="text-6xl sm:text-7xl font-black text-gray-950 dark:text-white leading-[1.04] mb-6 tracking-tight">
            Write content that<br />
            <span className="text-transparent bg-clip-text bg-gradient-to-r from-teak-600 via-teak-600 to-teak-700 dark:from-teak-400 dark:via-teak-400 dark:to-teak-300">
              actually converts
            </span>
          </motion.h1>

          <motion.p {...fade(0.14)} className="text-lg sm:text-xl text-gray-500 dark:text-slate-400 mb-4 max-w-xl mx-auto leading-relaxed">
            AI-powered blog posts, emails, ads, social content and product descriptions in 108 languages —
            with built-in SEO, Reality Check scoring, and inline images.
          </motion.p>

          <motion.div {...fade(0.17)} className="mb-10">
            <RotatingLanguageLine />
          </motion.div>

          <motion.div {...fade(0.2)} className="flex flex-col sm:flex-row gap-3 justify-center mb-10">
            {loggedIn ? (
              <Link to="/dashboard"
                className="inline-flex items-center justify-center gap-2 bg-teak-600 hover:bg-teak-700 text-white px-8 py-4 rounded-xl font-bold text-base transition shadow-md shadow-teak-900/25">
                Go to Dashboard <FiArrowRight size={16} />
              </Link>
            ) : (
              <>
                <Link to="/register"
                  className="inline-flex items-center justify-center gap-2 bg-teak-600 hover:bg-teak-700 text-white px-8 py-4 rounded-xl font-bold text-base transition shadow-md shadow-teak-900/25">
                  Start free — 20 credits <FiArrowRight size={16} />
                </Link>
                <Link to="/login"
                  className="inline-flex items-center justify-center border-2 border-gray-200 dark:border-slate-800 hover:border-gray-300 dark:hover:border-slate-600 text-gray-700 dark:text-slate-200 px-8 py-4 rounded-xl font-bold text-base bg-white dark:bg-ink-card transition">
                  Sign in
                </Link>
              </>
            )}
          </motion.div>

          <motion.div {...fade(0.26)} className="flex flex-wrap justify-center gap-5">
            {TRUST.map((t) => (
              <span key={t} className="flex items-center gap-1.5 text-sm text-gray-500 dark:text-slate-400">
                <FiCheck size={13} className="text-emerald-500 flex-shrink-0" /> {t}
              </span>
            ))}
          </motion.div>
        </div>

        {/* ── Stats strip, inside the hero (Asan Tijarat pattern) ── */}
        <div className="max-w-3xl mx-auto px-4 mt-16 relative">
          <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
            {STATS.map(({ value, label }, i) => (
              <motion.div
                key={label}
                initial={{ opacity: 0, y: 16 }}
                animate={{ opacity: 1, y: 0 }}
                transition={{ duration: 0.4, delay: 0.3 + i * 0.07 }}
                className="bg-white dark:bg-ink-card border border-gray-100 dark:border-slate-800 rounded-2xl p-6 text-center shadow-sm"
              >
                <p className="text-4xl font-black text-teak-600 dark:text-teak-400 mb-1.5">{value}</p>
                <p className="text-xs text-gray-500 dark:text-slate-400 font-semibold uppercase tracking-wide">{label}</p>
              </motion.div>
            ))}
          </div>
        </div>
      </section>

      {/* ── How It Works ───────────────────────────────────────── */}
      <section className="max-w-4xl mx-auto px-4 py-16">
        <motion.div
          initial={{ opacity: 0, y: 16 }} animate={{ opacity: 1, y: 0 }} transition={{ duration: 0.45 }}
          className="text-center mb-12"
        >
          <h2 className="text-4xl font-black text-gray-950 dark:text-white mb-4 tracking-tight">
            How it works
          </h2>
          <p className="text-gray-500 dark:text-slate-400 max-w-md mx-auto text-base leading-relaxed">
            Three steps, no learning curve. From sign-up to published content in minutes.
          </p>
        </motion.div>

        <div className="relative grid grid-cols-1 md:grid-cols-3 gap-4">
          <div className="hidden md:block absolute top-8 left-[18%] right-[18%] border-t-2 border-dashed border-teak-200 dark:border-teak-800" aria-hidden="true" />
          {[
            { step: 1, title: 'Create your account', desc: 'Sign up, verify your email and get 20 free credits. No credit card required.' },
            { step: 2, title: 'Describe what you need', desc: 'Pick a content type, a language and a topic — then write one short prompt.' },
            { step: 3, title: 'Generate & export', desc: 'Watch it stream in, check the Reality Check score, then download as PDF, DOCX or TXT.' },
          ].map(({ step, title, desc }, i) => (
            <motion.div
              key={step}
              initial={{ opacity: 0, y: 20 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ duration: 0.4, delay: 0.1 + i * 0.08 }}
              className="relative bg-white dark:bg-ink-card border border-gray-100 dark:border-slate-800 rounded-2xl p-6 text-center shadow-sm"
            >
              <div className="w-11 h-11 mx-auto mb-4 rounded-full bg-teak-600 text-white flex items-center justify-center text-base font-black shadow-md shadow-teak-900/25">
                {step}
              </div>
              <h3 className="text-sm font-bold text-gray-900 dark:text-white mb-1.5 leading-snug">{title}</h3>
              <p className="text-xs text-gray-500 dark:text-slate-400 leading-relaxed">{desc}</p>
            </motion.div>
          ))}
        </div>
      </section>

      {/* ── Features ───────────────────────────────────────────── */}
      <section className="max-w-6xl mx-auto px-4 pb-20">
        <motion.div
          initial={{ opacity: 0, y: 16 }} animate={{ opacity: 1, y: 0 }} transition={{ duration: 0.45, delay: 0.2 }}
          className="text-center mb-14"
        >
          <h2 className="text-4xl font-black text-gray-950 dark:text-white mb-4 tracking-tight">
            Everything in one platform
          </h2>
          <p className="text-gray-500 dark:text-slate-400 max-w-lg mx-auto text-base leading-relaxed">
            From idea to published in seconds. Every feature is designed to save you time and produce content that performs.
          </p>
        </motion.div>

        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
          {FEATURES.map(({ icon: Icon, title, desc, color, bg, border }, i) => (
            <motion.div
              key={title}
              initial={{ opacity: 0, y: 20 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ duration: 0.4, delay: 0.25 + i * 0.04 }}
              whileHover={{ y: -4, boxShadow: '0 6px 16px rgba(0,0,0,0.06)' }}
              className={`bg-white dark:bg-ink-card rounded-2xl border ${border} shadow-sm p-6 flex flex-col gap-4 cursor-default transition-shadow`}
            >
              <div className={`w-11 h-11 ${bg} rounded-xl flex items-center justify-center flex-shrink-0`}>
                <Icon size={20} className={color} />
              </div>
              <div>
                <h3 className="text-sm font-bold text-gray-900 dark:text-white mb-1.5 leading-snug">{title}</h3>
                <p className="text-xs text-gray-500 dark:text-slate-400 leading-relaxed">{desc}</p>
              </div>
            </motion.div>
          ))}
        </div>
      </section>

      {/* ── CTA ────────────────────────────────────────────────── */}
      <section className="max-w-2xl mx-auto px-4 pb-24">
        <motion.div
          initial={{ opacity: 0, y: 20 }} animate={{ opacity: 1, y: 0 }} transition={{ duration: 0.5, delay: 0.3 }}
          className="relative bg-gradient-to-br from-teak-600 via-teak-600 to-teak-700 rounded-3xl p-12 shadow-lg shadow-teak-900/25 text-center overflow-hidden"
        >
          <div className="absolute inset-0 bg-[radial-gradient(ellipse_at_bottom_right,_var(--tw-gradient-stops))] from-teak-500/30 via-transparent to-transparent" />
          <div className="relative">
            <h2 className="text-4xl font-black text-white mb-3 tracking-tight">Ready to write smarter?</h2>
            {loggedIn ? (
              <>
                <p className="text-teak-100 mb-8 max-w-xs mx-auto">Your dashboard is waiting — pick up where you left off.</p>
                <Link to="/dashboard"
                  className="inline-flex items-center gap-2 bg-white dark:bg-ink-card text-teak-700 dark:text-teak-400 font-bold px-8 py-4 rounded-xl hover:bg-teak-50 dark:hover:bg-ink-raised transition shadow-lg text-sm">
                  Go to Dashboard <FiArrowRight size={15} />
                </Link>
              </>
            ) : (
              <>
                <p className="text-teak-100 mb-8 max-w-xs mx-auto">Get 20 free credits. No credit card required.</p>
                <Link to="/register"
                  className="inline-flex items-center gap-2 bg-white dark:bg-ink-card text-teak-700 dark:text-teak-400 font-bold px-8 py-4 rounded-xl hover:bg-teak-50 dark:hover:bg-ink-raised transition shadow-lg text-sm">
                  Create free account <FiArrowRight size={15} />
                </Link>
              </>
            )}
          </div>
        </motion.div>
      </section>
    </main>
  );
}
