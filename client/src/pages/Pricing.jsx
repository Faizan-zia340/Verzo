import { useEffect, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { useAuth } from '../context/AuthContext.js';
import api from '../services/api.js';
import { FiCheck, FiZap } from 'react-icons/fi';
import LoadingSpinner from '../components/LoadingSpinner.jsx';
import toast from 'react-hot-toast';
import Seo from '../components/Seo.jsx';

// Feature lists are marketing copy, not prices — they stay in the page,
// keyed by plan id. Prices and credit amounts come from the API
// (GET /api/billing/packages), which reads the single source of truth
// in server/config/pricing.js.
const PAID_FEATURES = {
  starter: ['50 credits', 'All content types', 'Content history', 'Community support'],
  growth: ['120 credits', 'All content types', 'Content history', 'Priority support', 'RAG generation'],
  pro: ['300 credits', 'All content types', 'Content history', 'Priority support', 'RAG generation', 'Dedicated support'],
};

export default function Pricing() {
  const { user } = useAuth();
  const navigate = useNavigate();
  const [loadingPlan, setLoadingPlan] = useState(null);
  const [error, setError] = useState('');
  const [plans, setPlans] = useState(null);
  const [loadingPlans, setLoadingPlans] = useState(true);
  const [loadError, setLoadError] = useState('');
  // Gateway chosen per paid plan ('stripe' | 'jazzcash' | 'easypaisa').
  // Only gateways the server reports as configured are ever offered.
  const [gatewayByPlan, setGatewayByPlan] = useState({});
  // JazzCash inline form (mobile + last 6 CNIC digits). Held in state only
  // until the payment is submitted, then cleared — never stored or logged.
  const [jcForm, setJcForm] = useState(null);

  const availableGateways = plans?.gateways
    ? ['stripe', 'jazzcash', 'easypaisa'].filter((g) => plans.gateways[g])
    : [];
  const pkrById = Object.fromEntries((plans?.pkrPackages || []).map((p) => [p.id, p.amountPkr ?? 0]));

  const gatewayFor = (planId) =>
    gatewayByPlan[planId] || (availableGateways.includes('stripe') ? 'stripe' : availableGateways[0] || 'stripe');

  const loadPlans = async () => {
    setLoadingPlans(true);
    setLoadError('');
    try {
      const { data } = await api.get('/billing/packages');
      setPlans(data);
    } catch (err) {
      setLoadError(err.response?.data?.message || 'Could not load pricing. Please try again.');
    } finally {
      setLoadingPlans(false);
    }
  };

  useEffect(() => {
    loadPlans();
  }, []);

  const handleBuy = async (plan) => {
    if (plan.free) { navigate(user ? '/dashboard' : '/register'); return; }
    if (!user) { navigate('/login'); return; }

    const gateway = gatewayFor(plan.id);
    if (gateway === 'jazzcash') {
      // Open the inline mobile + CNIC form; the Pay button submits it.
      setJcForm((f) => (f?.planId === plan.id ? null : { planId: plan.id, mobileNumber: '', cnicLast6: '' }));
      return;
    }
    if (gateway === 'easypaisa') {
      setLoadingPlan(plan.id);
      setError('');
      try {
        const { data } = await api.post('/billing/easypaisa/initiate', { planId: plan.id });
        // Hand the customer to Easypaisa's page with the signed form.
        const form = document.createElement('form');
        form.method = 'POST';
        form.action = data.actionUrl;
        for (const [name, value] of Object.entries(data.fields || {})) {
          const input = document.createElement('input');
          input.type = 'hidden';
          input.name = name;
          input.value = value;
          form.appendChild(input);
        }
        document.body.appendChild(form);
        form.submit();
      } catch (err) {
        const message = err.response?.data?.message || 'Could not start Easypaisa payment. Please try again.';
        setError(message);
        toast.error(message);
        setLoadingPlan(null);
      }
      return;
    }

    setLoadingPlan(plan.id);
    setError('');
    try {
      const { data } = await api.post('/billing/checkout', { planId: plan.id });
      window.location.href = data.url;
    } catch (err) {
      const message = err.response?.data?.message || 'Could not start checkout. Please try again.';
      setError(message);
      toast.error(message);
      setLoadingPlan(null);
    }
  };

  // JazzCash charges the wallet in one call; the customer authorizes with
  // their MPIN on their phone, so the request can take a while — give it
  // 3 minutes instead of the default 30s timeout.
  const handleJazzCashPay = async (plan) => {
    if (!jcForm || !user) return;
    setLoadingPlan(plan.id);
    setError('');
    const payload = { planId: plan.id, mobileNumber: jcForm.mobileNumber, cnicLast6: jcForm.cnicLast6 };
    setJcForm(null); // used once — clear the number + CNIC digits at once
    try {
      const { data } = await api.post('/billing/jazzcash/initiate', payload, { timeout: 180000 });
      if (data.creditsGranted) {
        toast.success('Payment successful — your credits are ready!');
        navigate(`/payment-success?gateway=jazzcash&ref=${encodeURIComponent(data.gatewayTxnRef)}`);
      } else {
        setError('Payment completed but credits are still processing. Check your Dashboard in a minute.');
      }
    } catch (err) {
      const message = err.response?.data?.message
        || 'Payment is taking longer than expected — check your Dashboard; your credits will appear there if the payment went through.';
      setError(message);
      toast.error(message);
    } finally {
      setLoadingPlan(null);
    }
  };

  // Free tier is not a paid package: it comes from the API's freeCredits
  // so the signup offer can never disagree with the server either.
  const displayPlans = plans
    ? [
        {
          id: 'free',
          name: 'Free',
          price: 'Free',
          credits: plans.freeCredits ?? 0,
          features: [`${plans.freeCredits ?? 0} credits on signup`, 'All content types', 'Content history', 'Community support'],
          cta: 'Get Started Free',
          free: true,
        },
        ...plans.packages.map((pkg) => ({
          id: pkg.id,
          name: pkg.name,
          price: `$${((pkg.amount ?? 0) / 100).toFixed(2)}`,
          credits: pkg.credits ?? 0,
          features: PAID_FEATURES[pkg.id] || [`${pkg.credits ?? 0} credits`, 'All content types', 'Content history'],
          cta: 'Buy Now',
          popular: pkg.popular,
        })),
      ]
    : [];

  return (
    <div className="bg-gradient-to-br from-teak-50 to-white dark:from-ink-page dark:to-ink-card">
      <Seo title="Penlix Pricing — Buy Credits, No Subscription" description="Buy Penlix credits once and use them whenever. Simple, transparent pricing with no subscriptions and no surprises." path="/pricing" />
      <div className="max-w-5xl mx-auto px-4 py-16">
        <div className="text-center mb-14">
          <span className="inline-block bg-teak-100 dark:bg-ink-raised text-teak-700 dark:text-teak-400 text-sm font-semibold px-4 py-1.5 rounded-full mb-4">
            Pricing
          </span>
          <h1 className="text-4xl font-extrabold text-gray-900 dark:text-white mb-3">
            Simple, transparent pricing
          </h1>
          <p className="text-gray-500 dark:text-slate-400 text-lg max-w-xl mx-auto">
            Buy credits once, use them whenever. No subscriptions, no surprises.
          </p>
          {error && (
            <p className="mt-4 text-red-500 text-sm bg-red-50 dark:bg-ink-raised inline-block px-4 py-2 rounded-lg">{error}</p>
          )}
        </div>

        {loadingPlans ? (
          <div className="flex justify-center py-16">
            <LoadingSpinner />
          </div>
        ) : loadError ? (
          <div className="text-center py-16">
            <p className="text-red-500 text-sm bg-red-50 dark:bg-ink-raised inline-block px-4 py-2 rounded-lg mb-4">{loadError}</p>
            <div>
              <button
                onClick={loadPlans}
                className="py-2.5 px-6 rounded-xl font-semibold text-sm bg-teak-600 text-white hover:bg-teak-700 transition"
              >
                Retry
              </button>
            </div>
          </div>
        ) : (
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-8">
            {displayPlans.map((plan) => (
              <div
                key={plan.id}
                className={`relative rounded-2xl border p-8 flex flex-col bg-white dark:bg-ink-card shadow-sm transition hover:shadow-md
                  ${plan.popular ? 'border-teak-500 ring-2 ring-teak-500' : 'border-gray-200 dark:border-slate-800'}`}
              >
                {plan.popular && (
                  <span className="absolute -top-3.5 left-1/2 -translate-x-1/2 whitespace-nowrap bg-teak-600 text-white text-xs font-bold px-4 py-1 rounded-full shadow">
                    Most Popular
                  </span>
                )}

                <div className="mb-6">
                  <p className="text-sm font-semibold text-gray-500 dark:text-slate-400 uppercase tracking-wider mb-1">{plan.name}</p>
                  <div className="flex flex-wrap items-end gap-1">
                    <span className="text-4xl font-extrabold text-gray-900 dark:text-white">
                      {!plan.free && gatewayFor(plan.id) !== 'stripe' && (pkrById[plan.id] ?? 0) > 0
                        ? `Rs ${(pkrById[plan.id] ?? 0).toLocaleString('en-PK')}`
                        : plan.price}
                    </span>
                    {!plan.free && <span className="text-gray-400 dark:text-slate-500 text-sm mb-1 whitespace-nowrap">one-time</span>}
                  </div>
                  <div className="flex items-center gap-1.5 mt-2">
                    <FiZap className="text-teak-600 dark:text-teak-400" size={14} />
                    <span className="text-sm font-semibold text-teak-600 dark:text-teak-400">{plan.credits} credits</span>
                  </div>
                  {!plan.free && availableGateways.length > 1 && (
                    <div className="flex flex-wrap gap-2 mt-4" role="group" aria-label="Payment method">
                      {availableGateways.map((g) => (
                        <button
                          key={g}
                          type="button"
                          onClick={() => setGatewayByPlan((prev) => ({ ...prev, [plan.id]: g }))}
                          className={`px-3 py-1.5 rounded-full text-xs font-semibold border transition
                            ${gatewayFor(plan.id) === g
                              ? 'bg-teak-600 text-white border-teak-600'
                              : 'border-gray-300 dark:border-slate-700 text-gray-600 dark:text-slate-300 hover:bg-gray-50 dark:hover:bg-ink-raised'}`}
                        >
                          {g === 'stripe' ? 'Card' : g === 'jazzcash' ? 'JazzCash' : 'Easypaisa'}
                        </button>
                      ))}
                    </div>
                  )}
                  {!plan.free && gatewayFor(plan.id) !== 'stripe' && (pkrById[plan.id] ?? 0) <= 0 && (
                    <p className="text-xs text-amber-600 dark:text-amber-400 mt-3">
                      PKR price coming soon — card payment is available for now.
                    </p>
                  )}
                </div>

                <ul className="space-y-3 mb-8 flex-1">
                  {plan.features.map((f) => (
                    <li key={f} className="flex items-start gap-2 text-sm text-gray-600 dark:text-slate-400">
                      <FiCheck className="text-green-500 flex-shrink-0 mt-0.5" size={15} />
                      {f}
                    </li>
                  ))}
                </ul>

                {jcForm?.planId === plan.id && (
                  <div className="mb-4 space-y-3">
                    <input
                      type="tel"
                      inputMode="numeric"
                      placeholder="JazzCash mobile number (03XXXXXXXXX)"
                      value={jcForm.mobileNumber}
                      onChange={(e) => setJcForm({ ...jcForm, mobileNumber: e.target.value })}
                      className="w-full px-3 py-2.5 rounded-xl border border-gray-300 dark:border-slate-700 bg-white dark:bg-ink-raised text-sm text-gray-900 dark:text-white outline-none focus:ring-2 focus:ring-teak-500"
                    />
                    <input
                      type="password"
                      inputMode="numeric"
                      placeholder="Last 6 digits of CNIC"
                      maxLength={6}
                      value={jcForm.cnicLast6}
                      onChange={(e) => setJcForm({ ...jcForm, cnicLast6: e.target.value.replace(/[^0-9]/g, '').slice(0, 6) })}
                      className="w-full px-3 py-2.5 rounded-xl border border-gray-300 dark:border-slate-700 bg-white dark:bg-ink-raised text-sm text-gray-900 dark:text-white outline-none focus:ring-2 focus:ring-teak-500"
                    />
                    <p className="text-xs text-gray-400 dark:text-slate-500">
                      You will approve the payment with your JazzCash MPIN on your phone. Your number and CNIC digits are used only for this payment.
                    </p>
                    <button
                      onClick={() => handleJazzCashPay(plan)}
                      disabled={loadingPlan !== null}
                      className="w-full py-3 rounded-xl font-semibold text-sm transition disabled:opacity-60 flex items-center justify-center gap-2 bg-teak-600 text-white hover:bg-teak-700"
                    >
                      {loadingPlan === plan.id ? <LoadingSpinner size="sm" /> : 'Pay with JazzCash'}
                    </button>
                  </div>
                )}

                <button
                  onClick={() => handleBuy(plan)}
                  disabled={loadingPlan !== null || (!plan.free && gatewayFor(plan.id) !== 'stripe' && (pkrById[plan.id] ?? 0) <= 0)}
                  className={`w-full py-3 rounded-xl font-semibold text-sm transition disabled:opacity-60 flex items-center justify-center gap-2
                    ${plan.popular
                      ? 'bg-teak-600 text-white hover:bg-teak-700 shadow-md'
                      : plan.free
                        ? 'border border-gray-300 dark:border-slate-700 text-gray-700 dark:text-slate-200 hover:bg-gray-50 dark:hover:bg-ink-raised'
                        : 'bg-teak-600 text-white hover:bg-teak-700'
                    }`}
                >
                  {loadingPlan === plan.id ? <LoadingSpinner size="sm" /> : plan.cta}
                </button>
              </div>
            ))}
          </div>
        )}

        <p className="text-center text-xs text-gray-400 dark:text-slate-500 mt-10">
          Payments are processed securely. Credits never expire.
        </p>
      </div>
    </div>
  );
}
