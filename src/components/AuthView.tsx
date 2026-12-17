import React, {useState} from 'react';
import {ArrowLeft, CheckCircle2, Lock, Mail, ShieldAlert} from 'lucide-react';
import {useApp} from '../context/AppContext';
import {safeParseJson} from '../lib/safeFetch';
import {getSupabaseClient, isSupabaseConfigured} from '../lib/supabase';
import {fetchUserProfile} from '../lib/supabaseData';
import {BrandMark} from './BrandMark';

export const AuthView: React.FC = () => {
  const {t, language, setView, setAuthSession} = useApp();
  const [tab, setTab] = useState<'login' | 'register' | 'reset'>('login');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [fullName, setFullName] = useState('');
  const [city, setCity] = useState('Київ');
  const [role, setRole] = useState<'owner' | 'partner'>('owner');
  const [consent, setConsent] = useState(true);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [info, setInfo] = useState<string | null>(null);

  const [verifyCode, setVerifyCode] = useState('');
  const [pendingVerify, setPendingVerify] = useState(false);

  const [resetCode, setResetCode] = useState('');
  const [newPassword, setNewPassword] = useState('');
  const [resetStage, setResetStage] = useState<'request' | 'confirm'>('request');

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    setInfo(null);
    setLoading(true);

    try {
      const sb = getSupabaseClient();

      if (tab === 'login') {
        if (sb && isSupabaseConfigured) {
          const {data, error: sbErr} = await sb.auth.signInWithPassword({email, password});
          if (sbErr || !data.user || !data.session) throw new Error(sbErr?.message || 'Sign in failed');
          const profile = await fetchUserProfile(data.user, data.session.access_token);
          setAuthSession(profile, data.session.access_token, false);
          setView(profile.role === 'admin' ? 'admin' : profile.role === 'partner' ? 'partner' : 'dashboard');
          return;
        }

        const res = await fetch('/api/auth/login', {
          method: 'POST',
          headers: {'Content-Type': 'application/json'},
          body: JSON.stringify({email, password}),
        });
        const parsed = await safeParseJson<{user?: any; token?: string; error?: string}>(res);
        if (!res.ok || !parsed.data?.user || !parsed.data?.token) {
          throw new Error(parsed.errorMessage || 'INVALID_CREDENTIALS');
        }
        setAuthSession(parsed.data.user, parsed.data.token, false);
        setView(
          parsed.data.user.role === 'admin'
            ? 'admin'
            : parsed.data.user.role === 'partner'
              ? 'partner'
              : 'dashboard'
        );
      } else if (tab === 'register') {
        if (!consent) throw new Error('CONSENT_REQUIRED');

        if (sb && isSupabaseConfigured) {
          const {data, error: sbErr} = await sb.auth.signUp({
            email,
            password,
            options: {
              emailRedirectTo: window.location.origin,
              data: {full_name: fullName, city, role, language},
            },
          });
          if (sbErr) throw new Error(sbErr.message);
          if (data.session && data.user) {
            const profile = await fetchUserProfile(data.user, data.session.access_token);
            setAuthSession(profile, data.session.access_token, false);
            setView(profile.role === 'partner' ? 'partner' : 'dashboard');
            return;
          }
          setInfo('Check your inbox to confirm your Supabase account email before signing in.');
          return;
        }

        const res = await fetch('/api/auth/register', {
          method: 'POST',
          headers: {'Content-Type': 'application/json'},
          body: JSON.stringify({email, password, fullName, city, role, consentAccepted: consent}),
        });
        const parsed = await safeParseJson<{
          user?: any;
          token?: string;
          previewVerificationCode?: string;
          error?: string;
        }>(res);
        if (!res.ok || !parsed.data?.user || !parsed.data?.token) {
          throw new Error(parsed.errorMessage || 'REGISTRATION_FAILED');
        }
        setAuthSession(parsed.data.user, parsed.data.token, false);
        if (parsed.data.previewVerificationCode) {
          setPendingVerify(true);
          setInfo(
            `Email delivery is not configured yet. Preview verification code: ${parsed.data.previewVerificationCode}`
          );
        } else {
          setView(role === 'partner' ? 'partner' : 'dashboard');
        }
      } else if (tab === 'reset') {
        if (sb && isSupabaseConfigured) {
          const {error: resetErr} = await sb.auth.resetPasswordForEmail(email, {
            redirectTo: window.location.origin,
          });
          if (resetErr) throw new Error(resetErr.message);
          setInfo('Password reset link sent via Supabase Auth. Check your inbox.');
          return;
        }

        if (resetStage === 'request') {
          const res = await fetch('/api/auth/request-reset', {
            method: 'POST',
            headers: {'Content-Type': 'application/json'},
            body: JSON.stringify({email}),
          });
          const parsed = await safeParseJson<{previewResetCode?: string}>(res);
          setResetStage('confirm');
          setInfo(
            parsed.data?.previewResetCode
              ? `Reset code generated (email delivery not configured): ${parsed.data.previewResetCode}`
              : 'If an account exists for this email, a reset code has been issued.'
          );
        } else {
          const res = await fetch('/api/auth/confirm-reset', {
            method: 'POST',
            headers: {'Content-Type': 'application/json'},
            body: JSON.stringify({code: resetCode, newPassword}),
          });
          const parsed = await safeParseJson<{ok?: boolean; error?: string}>(res);
          if (!res.ok) throw new Error(parsed.errorMessage || 'INVALID_CODE');
          setInfo('Password updated. You can sign in now.');
          setTab('login');
          setResetStage('request');
        }
      }
    } catch (err) {
      setError((err as Error).message);
    } finally {
      setLoading(false);
    }
  };

  const handleVerifyEmail = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    const res = await fetch('/api/auth/verify-email', {
      method: 'POST',
      headers: {'Content-Type': 'application/json'},
      body: JSON.stringify({code: verifyCode}),
    });
    const parsed = await safeParseJson<{user?: {role?: string}; error?: string}>(res);
    if (!res.ok || !parsed.data?.user) {
      setError(parsed.errorMessage || 'INVALID_CODE');
      return;
    }
    setPendingVerify(false);
    setView(parsed.data.user.role === 'partner' ? 'partner' : 'dashboard');
  };

  const handleOAuthClick = async (provider: 'google' | 'apple') => {
    setError(null);
    const sb = getSupabaseClient();
    if (!sb || !isSupabaseConfigured) {
      setInfo(t.auth.oauthNotConfigured);
      return;
    }
    const {error: oauthErr} = await sb.auth.signInWithOAuth({
      provider,
      options: {redirectTo: window.location.origin},
    });
    if (oauthErr) setError(oauthErr.message);
  };

  const enterDemoDashboard = () => {
    setAuthSession(
      {
        id: 'demo-owner',
        email: 'owner-demo@mycar.ai',
        fullName: 'Олександр (DEMO)',
        role: 'owner',
        city: 'Київ',
        plan: 'premium',
        emailVerified: true,
        consentAcceptedAt: new Date().toISOString(),
        createdAt: new Date().toISOString(),
      },
      null,
      true
    );
    setView('dashboard');
  };

  return (
    <div className="min-h-screen bg-[#04060A] flex flex-col justify-between p-5 sm:p-8">
      <div className="max-w-7xl w-full mx-auto flex items-center justify-between">
        <BrandMark onClick={() => setView('landing')} />
        <button
          type="button"
          onClick={() => setView('landing')}
          className="inline-flex items-center gap-2 text-xs font-medium text-slate-400 hover:text-white cursor-pointer"
        >
          <ArrowLeft className="w-4 h-4" />
          <span>{t.nav.backToSite}</span>
        </button>
      </div>

      <div className="max-w-md w-full mx-auto my-10 liquid-glass rounded-3xl p-6 sm:p-8 space-y-6">
        <div className="space-y-1.5">
          <h1 className="text-2xl font-display font-semibold text-white">{t.auth.title}</h1>
          <p className="text-sm text-slate-400">{t.auth.subtitle}</p>
          <p className="text-xs font-mono text-slate-500 pt-1">
            Auth Backend: {isSupabaseConfigured ? 'Supabase Auth (LIVE)' : 'Local Server Auth (Supabase ready)'}
          </p>
        </div>

        {/* Segmented Auth Mode Tabs */}
        <div className="grid grid-cols-3 gap-1 p-1 rounded-xl bg-white/[0.04] border border-white/[0.08]">
          {(['login', 'register', 'reset'] as const).map((k) => (
            <button
              key={k}
              type="button"
              onClick={() => {
                setTab(k);
                setError(null);
                setInfo(null);
                setPendingVerify(false);
              }}
              className={`py-2 rounded-lg text-xs font-medium transition-colors cursor-pointer ${
                tab === k ? 'bg-white/15 text-white' : 'text-slate-400 hover:text-slate-200'
              }`}
            >
              {k === 'login' ? t.auth.loginTab : k === 'register' ? t.auth.registerTab : t.auth.resetTab}
            </button>
          ))}
        </div>

        {error && (
          <div className="flex items-start gap-2.5 rounded-xl bg-rose-950/60 border border-rose-500/40 p-3 text-xs text-rose-200">
            <ShieldAlert className="w-4 h-4 shrink-0 mt-0.5 text-rose-400" />
            <span>{error}</span>
          </div>
        )}

        {info && (
          <div className="flex items-start gap-2.5 rounded-xl bg-sky-950/50 border border-sky-400/35 p-3 text-xs text-sky-100">
            <CheckCircle2 className="w-4 h-4 shrink-0 mt-0.5 text-sky-300" />
            <span>{info}</span>
          </div>
        )}

        {pendingVerify ? (
          <form onSubmit={handleVerifyEmail} className="space-y-4">
            <div className="space-y-1.5">
              <label className="text-xs font-medium text-slate-300">{t.auth.verifyEmailTitle}</label>
              <input
                type="text"
                required
                value={verifyCode}
                onChange={(e) => setVerifyCode(e.target.value)}
                placeholder="6-digit code"
                className="w-full rounded-xl bg-[#070B12] border border-white/12 px-4 py-3 text-sm font-mono text-white focus:border-sky-400 focus:outline-none"
              />
            </div>
            <button
              type="submit"
              className="w-full liquid-btn-primary py-3 rounded-xl text-sm font-semibold cursor-pointer"
            >
              {t.auth.verifyEmailBtn}
            </button>
          </form>
        ) : (
          <form onSubmit={handleSubmit} className="space-y-4">
            {tab === 'register' && (
              <>
                <div className="grid grid-cols-2 gap-2">
                  <button
                    type="button"
                    onClick={() => setRole('owner')}
                    className={`py-2.5 rounded-xl text-xs font-medium border cursor-pointer ${
                      role === 'owner'
                        ? 'bg-sky-500/20 border-sky-400/50 text-white'
                        : 'bg-white/[0.02] border-white/10 text-slate-400'
                    }`}
                  >
                    {t.auth.roleOwner}
                  </button>
                  <button
                    type="button"
                    onClick={() => setRole('partner')}
                    className={`py-2.5 rounded-xl text-xs font-medium border cursor-pointer ${
                      role === 'partner'
                        ? 'bg-sky-500/20 border-sky-400/50 text-white'
                        : 'bg-white/[0.02] border-white/10 text-slate-400'
                    }`}
                  >
                    {t.auth.rolePartner}
                  </button>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  <div>
                    <label className="text-xs text-slate-400">{t.auth.fullName}</label>
                    <input
                      type="text"
                      required
                      value={fullName}
                      onChange={(e) => setFullName(e.target.value)}
                      className="mt-1 w-full rounded-xl bg-[#070B12] border border-white/12 px-3.5 py-2.5 text-sm text-white focus:border-sky-400 focus:outline-none"
                    />
                  </div>
                  <div>
                    <label className="text-xs text-slate-400">{t.auth.city}</label>
                    <input
                      type="text"
                      value={city}
                      onChange={(e) => setCity(e.target.value)}
                      className="mt-1 w-full rounded-xl bg-[#070B12] border border-white/12 px-3.5 py-2.5 text-sm text-white focus:border-sky-400 focus:outline-none"
                    />
                  </div>
                </div>
              </>
            )}

            <div>
              <label className="text-xs text-slate-400">{t.auth.email}</label>
              <div className="relative mt-1">
                <Mail className="w-4 h-4 text-slate-500 absolute left-3.5 top-3.5" />
                <input
                  type="email"
                  required
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  className="w-full rounded-xl bg-[#070B12] border border-white/12 pl-10 pr-3.5 py-2.5 text-sm text-white focus:border-sky-400 focus:outline-none"
                />
              </div>
            </div>

            {tab !== 'reset' && (
              <div>
                <label className="text-xs text-slate-400">{t.auth.password}</label>
                <div className="relative mt-1">
                  <Lock className="w-4 h-4 text-slate-500 absolute left-3.5 top-3.5" />
                  <input
                    type="password"
                    required
                    minLength={8}
                    value={password}
                    onChange={(e) => setPassword(e.target.value)}
                    className="w-full rounded-xl bg-[#070B12] border border-white/12 pl-10 pr-3.5 py-2.5 text-sm text-white focus:border-sky-400 focus:outline-none"
                  />
                </div>
              </div>
            )}

            {tab === 'reset' && resetStage === 'confirm' && (
              <>
                <div>
                  <label className="text-xs text-slate-400">Reset Code</label>
                  <input
                    type="text"
                    required
                    value={resetCode}
                    onChange={(e) => setResetCode(e.target.value)}
                    className="mt-1 w-full rounded-xl bg-[#070B12] border border-white/12 px-3.5 py-2.5 text-sm font-mono text-white focus:border-sky-400 focus:outline-none"
                  />
                </div>
                <div>
                  <label className="text-xs text-slate-400">New Password</label>
                  <input
                    type="password"
                    required
                    minLength={8}
                    value={newPassword}
                    onChange={(e) => setNewPassword(e.target.value)}
                    className="mt-1 w-full rounded-xl bg-[#070B12] border border-white/12 px-3.5 py-2.5 text-sm text-white focus:border-sky-400 focus:outline-none"
                  />
                </div>
              </>
            )}

            {tab === 'register' && (
              <label className="flex items-start gap-2.5 text-xs text-slate-300 cursor-pointer">
                <input
                  type="checkbox"
                  checked={consent}
                  onChange={(e) => setConsent(e.target.checked)}
                  className="mt-0.5 rounded border-white/20 bg-transparent accent-sky-400"
                />
                <span>{t.auth.consentLabel}</span>
              </label>
            )}

            <button
              type="submit"
              disabled={loading}
              className="w-full liquid-btn-primary py-3 rounded-xl text-sm font-semibold cursor-pointer disabled:opacity-60"
            >
              {loading
                ? t.common.loading
                : tab === 'login'
                  ? t.auth.submitLogin
                  : tab === 'register'
                    ? t.auth.submitRegister
                    : t.auth.submitReset}
            </button>
          </form>
        )}

        {/* OAuth Providers (Google + Apple Architecture Ready via Supabase Auth) */}
        <div className="space-y-2.5 pt-2 border-t border-white/[0.08]">
          <div className="grid grid-cols-2 gap-2.5">
            <button
              type="button"
              onClick={() => void handleOAuthClick('google')}
              className="liquid-btn-glass py-2.5 px-3 rounded-xl text-xs font-medium cursor-pointer"
            >
              {t.auth.googleAuth}
            </button>
            <button
              type="button"
              onClick={() => void handleOAuthClick('apple')}
              className="liquid-btn-glass py-2.5 px-3 rounded-xl text-xs font-medium cursor-pointer"
            >
              {t.auth.appleAuth}
            </button>
          </div>

          <button
            type="button"
            onClick={enterDemoDashboard}
            className="w-full py-2.5 rounded-xl text-xs font-medium text-sky-300 hover:text-white border border-sky-400/25 hover:border-sky-400/50 transition-colors cursor-pointer"
          >
            {t.auth.continueDemo}
          </button>
        </div>
      </div>

      <div className="text-center text-xs text-slate-500 font-mono">{t.brandTagline}</div>
    </div>
  );
};
