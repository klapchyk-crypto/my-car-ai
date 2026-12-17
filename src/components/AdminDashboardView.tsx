import React, {useEffect, useState} from 'react';
import {Check, Lock, Shield, ShieldAlert, X} from 'lucide-react';
import {useApp} from '../context/AppContext';
import {safeParseJson} from '../lib/safeFetch';
import {getSupabaseClient} from '../lib/supabase';
import {fetchUserProfile} from '../lib/supabaseData';
import type {IntegrationStatusItem} from '../types';

interface ServerAdminOverview {
  source?: 'supabase' | 'preview';
  counts?: {
    vehicles: number;
    serviceCenters: number;
    dispatchRequests: number;
    quotes: number;
  };
  users: Array<{id: string; email: string; fullName: string; role: string; plan: string; createdAt: string}>;
  integrations: IntegrationStatusItem[];
  auditLogs: Array<{id: string; actorEmail: string; role: string; action: string; target: string; timestamp: string}>;
  aiLogs: Array<{id: string; actorEmail: string; endpoint: string; model: string; status: string; latencyMs: number; summary: string; timestamp: string}>;
}

export const AdminDashboardView: React.FC = () => {
  const {
    t,
    user,
    authToken,
    setAuthSession,
    setView,
    vehicles,
    serviceCenters,
    dispatchRequests,
    quotes,
    partnerApplications,
    reviewPartnerApplication,
  } = useApp();

  const [claimMode, setClaimMode] = useState<'env_passcode' | 'claimed' | 'unclaimed' | 'supabase_rbac'>('unclaimed');
  const [adminEmail, setAdminEmail] = useState('admin@mycar.ai');
  const [passcode, setPasscode] = useState('');
  const [authError, setAuthError] = useState<string | null>(null);
  const [refreshNote, setRefreshNote] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);

  const [overview, setOverview] = useState<ServerAdminOverview | null>(null);
  const [section, setSection] = useState<
    'overview' | 'partners' | 'requests' | 'integrations' | 'logs' | 'subscriptions'
  >('overview');

  const isAdmin = user?.role === 'admin' && Boolean(authToken);

  useEffect(() => {
    fetch('/api/admin/claim-status')
      .then((r) => safeParseJson<{mode?: 'unclaimed' | 'claimed' | 'supabase_rbac'}>(r))
      .then((parsed) => {
        if (parsed.data?.mode) setClaimMode(parsed.data.mode);
      })
      .catch(() => {});
  }, []);

  useEffect(() => {
    if (!isAdmin || !authToken) return;
    fetch('/api/admin/overview', {
      headers: {Authorization: `Bearer ${authToken}`},
    })
      .then((r) => (r.ok ? safeParseJson<ServerAdminOverview>(r) : null))
      .then((parsed) => {
        if (parsed?.data) setOverview(parsed.data);
      })
      .catch(() => {});
  }, [isAdmin, authToken]);

  const handleAdminAuth = async (e: React.FormEvent) => {
    e.preventDefault();
    setAuthError(null);
    setLoading(true);
    try {
      const endpoint = claimMode === 'unclaimed' ? '/api/admin/claim' : '/api/admin/login';
      const res = await fetch(endpoint, {
        method: 'POST',
        headers: {'Content-Type': 'application/json'},
        body: JSON.stringify({email: adminEmail, passcode}),
      });
      const parsed = await safeParseJson<{user?: typeof user; token?: string; error?: string}>(res);
      if (!res.ok || !parsed.data?.user || !parsed.data?.token) {
        throw new Error(parsed.errorMessage || 'Admin authentication failed');
      }
      setAuthSession(parsed.data.user, parsed.data.token, false);
      setClaimMode('claimed');
      setPasscode('');
    } catch (err) {
      setAuthError((err as Error).message);
    } finally {
      setLoading(false);
    }
  };

  if (!isAdmin) {
    if (claimMode === 'supabase_rbac') {
      const handleRefreshRole = async () => {
        if (!authToken) {
          setView('auth');
          return;
        }
        setLoading(true);
        setRefreshNote(null);
        try {
          const sb = getSupabaseClient();
          let activeToken = authToken;
          let resolvedUser = user;
          let serverProfileFound: boolean | undefined;
          let serverProfileError: string | undefined;

          if (sb) {
            const {data: sessionData} = await sb.auth.getSession();
            if (sessionData.session?.access_token) {
              activeToken = sessionData.session.access_token;
            }
            if (sessionData.session?.user) {
              resolvedUser = await fetchUserProfile(sessionData.session.user, activeToken);
            }
          }

          const res = await fetch('/api/auth/me', {
            headers: {Authorization: `Bearer ${activeToken}`},
          });
          if (res.ok) {
            const parsedMe = await safeParseJson<{
              user?: typeof user;
              profileFound?: boolean;
              profileError?: string;
            }>(res);
            const data = parsedMe.data;
            serverProfileFound = data?.profileFound;
            serverProfileError = data?.profileError;
            if (data?.user && data.user.role === 'admin') {
              resolvedUser = data.user;
            } else if (!resolvedUser && data?.user) {
              resolvedUser = data.user;
            }
          }

          if (resolvedUser) {
            setAuthSession(resolvedUser, activeToken, false);
            if (resolvedUser.role !== 'admin') {
              setRefreshNote(
                `Checked Supabase: role is "${resolvedUser.role}" (server profile found: ${
                  serverProfileFound === undefined ? 'unknown' : serverProfileFound ? 'yes' : 'no'
                }${serverProfileError ? ` · ${serverProfileError}` : ''}).`
              );
            }
          } else {
            setRefreshNote('Could not verify Supabase session. Please sign in again.');
          }
        } catch (err) {
          setRefreshNote((err as Error).message || 'Failed to refresh role.');
        } finally {
          setLoading(false);
        }
      };

      return (
        <div className="max-w-md mx-auto my-8 liquid-glass rounded-3xl p-6 sm:p-8 space-y-5">
          <div className="flex items-center gap-3">
            <Shield className="w-6 h-6 text-sky-400" />
            <div>
              <h2 className="text-lg font-display font-semibold text-white">{t.nav.admin}</h2>
              <p className="text-xs text-slate-400">Supabase RBAC Protected Console</p>
            </div>
          </div>

          <p className="text-xs text-slate-300 leading-relaxed">
            Supabase Auth &amp; RLS are active. Sign in with an account whose role in{' '}
            <span className="font-mono text-sky-300">public.profiles</span> is set to{' '}
            <span className="font-mono text-sky-300">admin</span>.
          </p>

          <div className="rounded-xl bg-[#060910] border border-white/10 p-3 text-xs font-mono text-slate-300 space-y-1.5">
            <div>
              {user && authToken
                ? `Signed in: ${user.email} · Current role: ${user.role}`
                : 'Current session: Guest / DEMO (not signed in via Supabase)'}
            </div>
            {refreshNote && <div className="text-amber-300">{refreshNote}</div>}
          </div>

          <div className="flex flex-col gap-2.5">
            {user && authToken && (
              <button
                type="button"
                disabled={loading}
                onClick={() => void handleRefreshRole()}
                className="w-full liquid-btn-glass py-2.5 rounded-xl text-xs font-semibold cursor-pointer"
              >
                {loading ? t.common.loading : 'Refresh Role from Supabase'}
              </button>
            )}
            <button
              type="button"
              onClick={() => setView('auth')}
              className="w-full liquid-btn-primary py-3 rounded-xl text-xs font-semibold cursor-pointer"
            >
              Sign In with Supabase Admin Account
            </button>
          </div>
        </div>
      );
    }

    return (
      <div className="max-w-md mx-auto my-8 liquid-glass rounded-3xl p-6 sm:p-8 space-y-5">
        <div className="flex items-center gap-3">
          <Shield className="w-6 h-6 text-sky-400" />
          <div>
            <h2 className="text-lg font-display font-semibold text-white">{t.nav.admin}</h2>
            <p className="text-xs text-slate-400">
              {claimMode === 'unclaimed'
                ? 'First-Run Admin Setup — Claim Server Admin Passcode'
                : 'Server-Verified Administrator Sign-In'}
            </p>
          </div>
        </div>

        <p className="text-xs text-slate-300 leading-relaxed">
          {claimMode === 'unclaimed'
            ? 'ADMIN_PASSCODE is not configured in Secrets yet. Set a one-time server-hashed administrator password (min. 8 characters) to unlock Admin Console routes.'
            : 'Enter your administrator credentials verified on the server.'}
        </p>

        {authError && (
          <div className="rounded-xl bg-rose-950/60 border border-rose-500/40 p-3 text-xs text-rose-200 flex items-center gap-2">
            <ShieldAlert className="w-4 h-4 shrink-0" />
            <span>{authError}</span>
          </div>
        )}

        <form onSubmit={handleAdminAuth} className="space-y-4 text-xs">
          <div>
            <label className="text-slate-400">Admin Email</label>
            <input
              type="email"
              required
              value={adminEmail}
              onChange={(e) => setAdminEmail(e.target.value)}
              className="mt-1 w-full rounded-xl bg-[#060910] border border-white/12 px-3.5 py-2.5 text-sm text-white"
            />
          </div>
          <div>
            <label className="text-slate-400">
              {claimMode === 'unclaimed' ? 'Choose Admin Passcode (min 8 chars)' : 'Admin Passcode'}
            </label>
            <div className="relative mt-1">
              <Lock className="w-4 h-4 text-slate-500 absolute left-3.5 top-3" />
              <input
                type="password"
                required
                minLength={8}
                value={passcode}
                onChange={(e) => setPasscode(e.target.value)}
                className="w-full rounded-xl bg-[#060910] border border-white/12 pl-10 pr-3.5 py-2.5 text-sm text-white"
              />
            </div>
          </div>
          <button
            type="submit"
            disabled={loading}
            className="w-full liquid-btn-primary py-3 rounded-xl text-xs font-semibold cursor-pointer"
          >
            {loading
              ? t.common.loading
              : claimMode === 'unclaimed'
                ? 'Claim Admin Access'
                : 'Unlock Admin Console'}
          </button>
        </form>
      </div>
    );
  }

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4 border-b border-white/[0.07] pb-6">
        <div className="space-y-1">
          <p className="text-xs font-mono text-sky-400">
            RBAC Verified ({overview?.source === 'supabase' ? 'Supabase LIVE' : 'Server Preview'}) · {user.email}
          </p>
          <h2 className="text-2xl sm:text-3xl font-display font-semibold text-white">
            {t.nav.admin}
          </h2>
        </div>

        <div className="flex flex-wrap gap-1 p-1 rounded-xl bg-white/[0.04] border border-white/[0.08]">
          {(
            [
              ['overview', 'Overview'],
              ['partners', `Partners (${partnerApplications.length})`],
              ['requests', 'Requests & Quotes'],
              ['integrations', 'Integrations'],
              ['logs', 'AI & Audit Logs'],
              ['subscriptions', 'Plans'],
            ] as const
          ).map(([key, label]) => (
            <button
              key={key}
              type="button"
              onClick={() => setSection(key)}
              className={`px-3 py-1.5 rounded-lg text-xs font-medium cursor-pointer ${
                section === key ? 'bg-white/15 text-white' : 'text-slate-400 hover:text-white'
              }`}
            >
              {label}
            </button>
          ))}
        </div>
      </div>

      {section === 'overview' && (
        <div className="space-y-6">
          <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
            <div className="surface-obsidian rounded-2xl p-5">
              <div className="text-xs text-slate-400">Registered Users</div>
              <div className="mt-2 text-2xl font-display font-semibold text-white font-mono tabular-nums">
                {overview?.users.length ?? 1}
              </div>
            </div>
            <div className="surface-obsidian rounded-2xl p-5">
              <div className="text-xs text-slate-400">Vehicles in Platform</div>
              <div className="mt-2 text-2xl font-display font-semibold text-white font-mono tabular-nums">
                {overview?.counts ? overview.counts.vehicles : vehicles.length}
              </div>
            </div>
            <div className="surface-obsidian rounded-2xl p-5">
              <div className="text-xs text-slate-400">Service Centers</div>
              <div className="mt-2 text-2xl font-display font-semibold text-white font-mono tabular-nums">
                {overview?.counts ? overview.counts.serviceCenters : serviceCenters.length}
              </div>
            </div>
            <div className="surface-obsidian rounded-2xl p-5">
              <div className="text-xs text-slate-400">Active Integrations</div>
              <div className="mt-2 text-2xl font-display font-semibold text-sky-300 font-mono tabular-nums">
                {(overview?.integrations || []).filter((i) => i.status === 'connected').length} /{' '}
                {overview?.integrations.length || 11}
              </div>
            </div>
          </div>

          <div className="surface-obsidian rounded-3xl p-6 space-y-3">
            <h3 className="text-sm font-semibold text-white">
              Registered Accounts ({overview?.source === 'supabase' ? 'Supabase public.profiles' : 'Server Session Store'})
            </h3>
            <div className="divide-y divide-white/[0.06] text-xs">
              {(overview?.users || []).map((u) => (
                <div key={u.id} className="py-3 flex items-center justify-between gap-4">
                  <div>
                    <div className="text-white font-medium">{u.fullName} ({u.email})</div>
                    <div className="text-slate-500 font-mono">Role: {u.role} · Plan: {u.plan}</div>
                  </div>
                  <span className="font-mono text-slate-500">{u.createdAt.slice(0, 10)}</span>
                </div>
              ))}
            </div>
          </div>
        </div>
      )}

      {section === 'partners' && (
        <div className="surface-obsidian rounded-3xl divide-y divide-white/[0.07]">
          {partnerApplications.map((app) => (
            <div key={app.id} className="p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
              <div className="space-y-1">
                <div className="text-sm font-semibold text-white">{app.name}</div>
                <div className="text-xs text-slate-400">
                  {app.city} · {app.address} · {app.phone} · {app.email}
                </div>
                <div className="text-xs text-slate-500">
                  Specs: {app.specializations.join(', ')} · Brands: {app.brands.join(', ')}
                </div>
              </div>
              <div className="flex items-center gap-2 shrink-0">
                <span className="text-xs font-mono text-sky-300 mr-2">{app.status}</span>
                {app.status === 'pending' && (
                  <>
                    <button
                      type="button"
                      onClick={() => void reviewPartnerApplication(app.id, 'approved')}
                      className="liquid-btn-primary px-3.5 py-2 rounded-xl text-xs font-medium inline-flex items-center gap-1 cursor-pointer"
                    >
                      <Check className="w-3.5 h-3.5" />
                      <span>Approve</span>
                    </button>
                    <button
                      type="button"
                      onClick={() => void reviewPartnerApplication(app.id, 'rejected')}
                      className="px-3.5 py-2 rounded-xl text-xs text-rose-300 border border-rose-500/35 inline-flex items-center gap-1 cursor-pointer"
                    >
                      <X className="w-3.5 h-3.5" />
                      <span>Reject</span>
                    </button>
                  </>
                )}
              </div>
            </div>
          ))}
        </div>
      )}

      {section === 'requests' && (
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
          <div className="surface-obsidian rounded-3xl p-6 space-y-3">
            <h3 className="text-sm font-semibold text-white">Dispatch Requests ({dispatchRequests.length})</h3>
            <div className="divide-y divide-white/[0.06] text-xs">
              {dispatchRequests.map((r) => (
                <div key={r.id} className="py-3 space-y-1">
                  <div className="flex justify-between font-mono text-sky-300">
                    <span>{r.id} {r.isDemo ? '(DEMO)' : ''}</span>
                    <span>{r.currentStep}</span>
                  </div>
                  <div className="text-slate-200">{r.symptom}</div>
                </div>
              ))}
            </div>
          </div>

          <div className="surface-obsidian rounded-3xl p-6 space-y-3">
            <h3 className="text-sm font-semibold text-white">Quotes & Bookings ({quotes.length})</h3>
            <div className="divide-y divide-white/[0.06] text-xs">
              {quotes.map((q) => (
                <div key={q.id} className="py-3 flex items-center justify-between gap-3">
                  <div>
                    <div className="text-white font-medium">{q.serviceName}</div>
                    <div className="text-slate-500 font-mono">{q.source} · {q.receivedAt}</div>
                  </div>
                  <div className="font-mono text-white tabular-nums">
                    {q.estimatedRepairCost.toLocaleString('uk-UA')} {q.currency}
                  </div>
                </div>
              ))}
            </div>
          </div>
        </div>
      )}

      {section === 'integrations' && (
        <div className="surface-obsidian rounded-3xl overflow-hidden">
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse min-w-[700px]">
              <thead>
                <tr className="border-b border-white/[0.08] text-xs text-slate-400">
                  <th className="p-4 font-medium">Integration Adapter</th>
                  <th className="p-4 font-medium">Status</th>
                  <th className="p-4 font-medium">Required Env Vars</th>
                  <th className="p-4 font-medium">Configuration Note</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-white/[0.06] text-xs">
                {(overview?.integrations || []).map((intg) => (
                  <tr key={intg.id}>
                    <td className="p-4">
                      <div className="text-sm font-medium text-white">{intg.name}</div>
                      <div className="text-slate-500">{intg.description}</div>
                    </td>
                    <td className="p-4 font-mono whitespace-nowrap">
                      <span
                        className={
                          intg.status === 'connected'
                            ? 'text-emerald-400'
                            : intg.status === 'browser_only'
                              ? 'text-sky-300'
                              : 'text-amber-300'
                        }
                      >
                        {intg.status}
                      </span>
                    </td>
                    <td className="p-4 font-mono text-slate-400">
                      {intg.requiredEnv.join(', ')}
                    </td>
                    <td className="p-4 text-slate-300">{intg.setupHint}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {section === 'logs' && (
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
          <div className="surface-obsidian rounded-3xl p-6 space-y-3">
            <h3 className="text-sm font-semibold text-white">AI Call Logs ({overview?.aiLogs.length || 0})</h3>
            <div className="divide-y divide-white/[0.06] text-xs max-h-96 overflow-y-auto">
              {(overview?.aiLogs || []).length === 0 ? (
                <p className="text-slate-500 py-4">No Gemini AI API calls recorded in this server session yet.</p>
              ) : (
                overview!.aiLogs.map((log) => (
                  <div key={log.id} className="py-3 space-y-1">
                    <div className="flex justify-between font-mono">
                      <span className={log.status === 'ok' ? 'text-emerald-400' : 'text-rose-400'}>
                        {log.endpoint} ({log.status})
                      </span>
                      <span className="text-slate-500 tabular-nums">{log.latencyMs}ms</span>
                    </div>
                    <div className="text-slate-300 truncate">{log.summary}</div>
                  </div>
                ))
              )}
            </div>
          </div>

          <div className="surface-obsidian rounded-3xl p-6 space-y-3">
            <h3 className="text-sm font-semibold text-white">System Audit Trail</h3>
            <div className="divide-y divide-white/[0.06] text-xs max-h-96 overflow-y-auto">
              {(overview?.auditLogs || []).map((a) => (
                <div key={a.id} className="py-3 space-y-0.5">
                  <div className="flex justify-between font-mono">
                    <span className="text-sky-300">{a.action}</span>
                    <span className="text-slate-500">{a.timestamp.slice(11, 19)}</span>
                  </div>
                  <div className="text-slate-400">{a.actorEmail} · {a.target}</div>
                </div>
              ))}
            </div>
          </div>
        </div>
      )}

      {section === 'subscriptions' && (
        <div className="surface-obsidian rounded-3xl p-6 space-y-4 text-sm">
          <h3 className="font-display font-semibold text-white">Monetization Tiers (Server Billing Adapter Ready)</h3>
          <p className="text-xs text-amber-300">
            Live payment processing activates automatically via <span className="font-mono">/api/billing/checkout</span> once STRIPE_SECRET_KEY and Stripe Price IDs are configured.
          </p>
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-4 text-xs">
            <div className="rounded-2xl bg-[#060910] border border-white/[0.07] p-4 space-y-1">
              <div className="font-semibold text-white">Free (0 ₴)</div>
              <div className="text-slate-400">Basic vehicle passport, standard AI, reminders.</div>
            </div>
            <div className="rounded-2xl bg-[#060910] border border-sky-400/30 p-4 space-y-1">
              <div className="font-semibold text-white">Premium (390 ₴ / mo)</div>
              <div className="text-slate-400">Full AI Repair Dispatcher, quote comparison, multi-car vault.</div>
            </div>
            <div className="rounded-2xl bg-[#060910] border border-white/[0.07] p-4 space-y-1">
              <div className="font-semibold text-white">Business (2 400 ₴ / mo)</div>
              <div className="text-slate-400">Garage Partner Portal, incoming structured briefs, repair workflow.</div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
