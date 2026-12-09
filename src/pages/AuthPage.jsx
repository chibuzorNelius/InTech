import { useEffect, useState } from 'react';
import { Link, useLocation, useNavigate, useSearchParams } from 'react-router-dom';
import { ArrowRight, CheckCircle2, Eye, EyeOff, ShieldCheck } from 'lucide-react';
import { useAuth } from '../context/AuthContext.jsx';
import { isSupabaseConfigured } from '../lib/supabaseClient.js';

export default function AuthPage() {
  const [searchParams, setSearchParams] = useSearchParams();
  const mode = searchParams.get('mode') || 'login';
  const navigate = useNavigate();
  const location = useLocation();
  const { isAuthenticated, signIn, signUp, resetPassword } = useAuth();

  const [displayName, setDisplayName] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState('');
  const [successMsg, setSuccessMsg] = useState('');

  const destination = location.state?.from || '/dashboard';

  useEffect(() => {
    if (isAuthenticated) {
      navigate(destination, { replace: true });
    }
  }, [isAuthenticated, navigate, destination]);

  const setMode = (nextMode) => {
    setError('');
    setSuccessMsg('');
    setSearchParams({ mode: nextMode });
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    setError('');
    setSuccessMsg('');

    if (!isSupabaseConfigured) {
      setError('Sign-in is temporarily unavailable. Please try again shortly.');
      return;
    }

    if (!email.trim() || !email.includes('@')) {
      setError('Please enter a valid email address.');
      return;
    }

    if (mode !== 'reset' && password.length < 6) {
      setError('Password must be at least 6 characters.');
      return;
    }

    if (mode === 'signup' && displayName.trim().length < 2) {
      setError('Please enter your display name.');
      return;
    }

    setSubmitting(true);
    try {
      if (mode === 'login') {
        await signIn({ email, password });
        navigate(destination, { replace: true });
      } else if (mode === 'signup') {
        const res = await signUp({ email, password, displayName });
        if (res?.session) {
          navigate(destination, { replace: true });
        } else {
          setSuccessMsg(
            'Account created. Check your inbox to verify your email address before signing in.'
          );
        }
      } else {
        await resetPassword(email);
        setSuccessMsg('Password reset link sent if an account exists for this email.');
      }
    } catch (err) {
      const msg = String(err?.message || 'Authentication failed.');
      if (msg.toLowerCase().includes('already registered')) {
        setError('An account with this email already exists. Try signing in instead.');
      } else if (msg.toLowerCase().includes('invalid login credentials')) {
        setError('Incorrect email or password.');
      } else {
        setError(msg);
      }
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="min-h-[calc(100vh-8rem)] bg-slate-50 flex items-center justify-center px-4 py-10 sm:py-14">
      <div className="w-full max-w-5xl bg-white border border-slate-200 rounded-2xl overflow-hidden grid grid-cols-1 lg:grid-cols-12">
        {/* Left Editorial Column */}
        <div className="lg:col-span-5 min-w-0 bg-slate-950 text-white p-6 sm:p-10 flex flex-col justify-between relative overflow-hidden">
          <img
            src="/src/assets/images/event_hackathon_sprint_1796801772588.jpg"
            alt="Developers collaborating at a technology hackathon"
            className="absolute inset-0 w-full h-full object-cover object-center opacity-25"
          />
          <div
            aria-hidden="true"
            className="absolute inset-0 bg-gradient-to-b from-slate-950/90 via-slate-950/80 to-slate-950/95"
          />

          <div className="relative z-10 space-y-6">
            <p className="text-xs font-semibold tracking-wider text-blue-400">
              InTech Builder Workspace
            </p>
            <h1 className="font-display text-3xl font-bold leading-tight text-white">
              Plan your year in technology with clarity.
            </h1>
            <p className="text-sm text-slate-300 leading-relaxed">
              Save African and global tech conferences, compare verified ticket budgets, log
              applications, and submit community events for review.
            </p>

            <ul className="space-y-3 pt-2 text-xs text-slate-300">
              <li className="flex items-start gap-2.5">
                <ShieldCheck className="w-4 h-4 text-blue-400 shrink-0 mt-0.5" aria-hidden="true" />
                <span>Verified source URLs and transparent self-reported vs. confirmed records</span>
              </li>
              <li className="flex items-start gap-2.5">
                <ShieldCheck className="w-4 h-4 text-blue-400 shrink-0 mt-0.5" aria-hidden="true" />
                <span>Cross-device My Budget &amp; Deadline Tracker synced to your account</span>
              </li>
              <li className="flex items-start gap-2.5">
                <ShieldCheck className="w-4 h-4 text-blue-400 shrink-0 mt-0.5" aria-hidden="true" />
                <span>Optional public builder profile for your skills and participation history</span>
              </li>
            </ul>
          </div>

          <div className="relative z-10 pt-8 mt-8 border-t border-slate-800">
            <Link
              to="/events"
              className="inline-flex items-center gap-1.5 text-xs font-semibold text-blue-400 hover:text-blue-300"
            >
              <span>Browse verified events without signing in</span>
              <ArrowRight className="w-3.5 h-3.5" aria-hidden="true" />
            </Link>
          </div>
        </div>

        {/* Right Form Column */}
        <div className="lg:col-span-7 min-w-0 p-6 sm:p-10 flex flex-col justify-center space-y-6">
          {/* Mode Tabs */}
          {mode !== 'reset' && (
            <div className="inline-flex flex-wrap p-1 bg-slate-100 rounded-xl w-fit max-w-full" role="tablist">
              <button
                type="button"
                role="tab"
                aria-selected={mode === 'login'}
                onClick={() => setMode('login')}
                className={`px-4 py-2 text-xs font-semibold rounded-lg transition-colors ${
                  mode === 'login' ? 'bg-slate-900 text-white' : 'text-slate-600 hover:text-slate-900'
                }`}
              >
                Sign In
              </button>
              <button
                type="button"
                role="tab"
                aria-selected={mode === 'signup'}
                onClick={() => setMode('signup')}
                className={`px-4 py-2 text-xs font-semibold rounded-lg transition-colors ${
                  mode === 'signup' ? 'bg-slate-900 text-white' : 'text-slate-600 hover:text-slate-900'
                }`}
              >
                Create Account
              </button>
            </div>
          )}

          <div className="space-y-1.5">
            <h2 className="font-display text-2xl sm:text-3xl font-bold text-slate-900">
              {mode === 'signup'
                ? 'Create your InTech account'
                : mode === 'reset'
                  ? 'Reset your password'
                  : 'Welcome back to InTech'}
            </h2>
            <p className="text-sm text-slate-600">
              {mode === 'signup'
                ? 'Save opportunities to your budget, track applications, and submit events.'
                : mode === 'reset'
                  ? 'Enter your email address and we will send a recovery link.'
                  : 'Access your personal planning budget, bookings, and technology profile.'}
            </p>
          </div>

          {error && (
            <div role="alert" className="bg-rose-50 border border-rose-200 text-rose-800 rounded-xl p-3.5 text-sm">
              {error}
            </div>
          )}

          {successMsg && (
            <div className="bg-emerald-50 border border-emerald-200 text-emerald-900 rounded-xl p-3.5 text-sm flex items-start gap-2">
              <CheckCircle2 className="w-4 h-4 mt-0.5 shrink-0" />
              <span>{successMsg}</span>
            </div>
          )}

          <form onSubmit={handleSubmit} className="space-y-4">
            {mode === 'signup' && (
              <div>
                <label htmlFor="displayName" className="block text-xs font-semibold text-slate-700 mb-1.5">
                  Full Name or Display Name
                </label>
                <input
                  id="displayName"
                  type="text"
                  required
                  value={displayName}
                  onChange={(e) => setDisplayName(e.target.value)}
                  placeholder="e.g. Chinedu Okafor"
                  className="w-full px-3.5 py-2.5 text-sm border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-600"
                />
              </div>
            )}

            <div>
              <label htmlFor="email" className="block text-xs font-semibold text-slate-700 mb-1.5">
                Email Address
              </label>
              <input
                id="email"
                type="email"
                required
                autoComplete="email"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                placeholder="you@example.com"
                className="w-full px-3.5 py-2.5 text-sm border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-600"
              />
            </div>

            {mode !== 'reset' && (
              <div>
                <div className="flex items-center justify-between mb-1.5">
                  <label htmlFor="password" className="block text-xs font-semibold text-slate-700">
                    Password
                  </label>
                  {mode === 'login' && (
                    <button
                      type="button"
                      onClick={() => setMode('reset')}
                      className="text-xs font-medium text-blue-600 hover:underline"
                    >
                      Forgot password?
                    </button>
                  )}
                </div>
                <div className="relative">
                  <input
                    id="password"
                    type={showPassword ? 'text' : 'password'}
                    required
                    autoComplete={mode === 'signup' ? 'new-password' : 'current-password'}
                    value={password}
                    onChange={(e) => setPassword(e.target.value)}
                    placeholder="Minimum 6 characters"
                    className="w-full pl-3.5 pr-10 py-2.5 text-sm border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-600"
                  />
                  <button
                    type="button"
                    onClick={() => setShowPassword((v) => !v)}
                    aria-label={showPassword ? 'Hide password' : 'Show password'}
                    className="absolute right-2.5 top-1/2 -translate-y-1/2 p-1 text-slate-400 hover:text-slate-700"
                  >
                    {showPassword ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                  </button>
                </div>
              </div>
            )}

            <button
              type="submit"
              disabled={submitting}
              className="w-full py-3 px-4 text-sm font-semibold text-white bg-blue-600 rounded-lg hover:bg-blue-700 transition-colors disabled:opacity-60"
            >
              {submitting
                ? 'Please wait...'
                : mode === 'signup'
                  ? 'Create Account'
                  : mode === 'reset'
                    ? 'Send Reset Link'
                    : 'Sign In to Workspace'}
            </button>
          </form>

          {mode === 'reset' && (
            <div className="pt-2 border-t border-slate-100 text-xs">
              <button
                type="button"
                onClick={() => setMode('login')}
                className="font-semibold text-blue-600 hover:underline"
              >
                Back to Sign In
              </button>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
