import {createClient, type SupabaseClient} from '@supabase/supabase-js';
import type {PublicUser, UserRole} from './authStore.ts';

function envVal(name: string): string {
  const v = process.env[name]?.trim() || '';
  if (!v || v.startsWith('MY_') || v.startsWith('your_')) return '';
  return v;
}

const supabaseUrl = envVal('SUPABASE_URL') || envVal('VITE_SUPABASE_URL');
const serviceRoleKey = envVal('SUPABASE_SERVICE_ROLE_KEY');
const anonKey = envVal('VITE_SUPABASE_ANON_KEY');

export const isSupabaseConfiguredOnServer =
  supabaseUrl.startsWith('https://') && (serviceRoleKey.length > 0 || anonKey.length > 0);

export const hasSupabaseServiceRole =
  supabaseUrl.startsWith('https://') && serviceRoleKey.length > 0;

let adminClient: SupabaseClient | null = null;

export function getSupabaseServerClient(): SupabaseClient | null {
  if (!isSupabaseConfiguredOnServer) return null;
  if (!adminClient) {
    // Prefer service_role key strictly on server; fallback to anon key only for JWT getUser verification
    adminClient = createClient(supabaseUrl, serviceRoleKey || anonKey, {
      auth: {
        persistSession: false,
        autoRefreshToken: false,
      },
    });
  }
  return adminClient;
}

export function getSupabaseUserClient(token: string): SupabaseClient | null {
  const key = anonKey || serviceRoleKey;
  if (!supabaseUrl.startsWith('https://') || !key || !token) return null;
  return createClient(supabaseUrl, key, {
    auth: {
      persistSession: false,
      autoRefreshToken: false,
    },
    global: {
      headers: {
        Authorization: `Bearer ${token}`,
      },
    },
  });
}

export async function verifySupabaseBearerToken(
  token: string | undefined
): Promise<{user: PublicUser; role: UserRole; profileFound: boolean; profileError?: string} | null> {
  if (!token) return null;
  const sb = getSupabaseServerClient();
  if (!sb) return null;

  const {data, error} = await sb.auth.getUser(token);
  if (error || !data?.user) return null;

  const authUser = data.user;
  let role: UserRole = 'owner';
  let fullName =
    (authUser.user_metadata?.full_name as string | undefined) ||
    authUser.email?.split('@')[0] ||
    'Owner';
  let city = (authUser.user_metadata?.city as string | undefined) || 'Київ';
  let plan: 'free' | 'premium' | 'business' = 'free';
  let consentAcceptedAt = authUser.created_at;

  // Read authoritative role from public.profiles (never trust client-supplied role).
  // Try server client first, then user-JWT client (satisfies profiles_select_own_or_admin RLS),
  // and fall back to minimal select('id, role') in case optional columns are missing.
  let profile: {
    full_name?: string | null;
    role?: string | null;
    city?: string | null;
    subscription_plan?: string | null;
    gdpr_consent_at?: string | null;
  } | null = null;
  let lastError: string | undefined;

  const tryReadProfile = async (client: SupabaseClient) => {
    const fullRes = await client
      .from('profiles')
      .select('full_name, role, city, subscription_plan, gdpr_consent_at')
      .eq('id', authUser.id)
      .maybeSingle();
    if (fullRes.data) return fullRes.data;
    if (fullRes.error) {
      lastError = `${fullRes.error.code || 'ERR'}: ${fullRes.error.message}`;
      const minRes = await client
        .from('profiles')
        .select('id, role')
        .eq('id', authUser.id)
        .maybeSingle();
      if (minRes.data) return minRes.data;
      if (minRes.error) {
        lastError = `${minRes.error.code || 'ERR'}: ${minRes.error.message}`;
      }
    }
    return null;
  };

  profile = await tryReadProfile(sb);
  if (!profile) {
    const userSb = getSupabaseUserClient(token);
    if (userSb) {
      profile = await tryReadProfile(userSb);
    }
  }

  if (profile) {
    lastError = undefined;
    if (profile.role === 'owner' || profile.role === 'partner' || profile.role === 'admin') {
      role = profile.role;
    }
    if (profile.full_name) fullName = profile.full_name;
    if (profile.city) city = profile.city;
    if (
      profile.subscription_plan === 'free' ||
      profile.subscription_plan === 'premium' ||
      profile.subscription_plan === 'business'
    ) {
      plan = profile.subscription_plan;
    }
    if (profile.gdpr_consent_at) consentAcceptedAt = profile.gdpr_consent_at;
  }

  return {
    role,
    profileFound: Boolean(profile),
    profileError: lastError,
    user: {
      id: authUser.id,
      email: authUser.email || '',
      fullName,
      role,
      city,
      plan,
      emailVerified: Boolean(authUser.email_confirmed_at),
      consentAcceptedAt,
      createdAt: authUser.created_at,
    },
  };
}

export async function persistSupabaseAuditLog(params: {
  actorId?: string | null;
  actorEmail: string;
  role: string;
  action: string;
  entityType: string;
  entityId?: string;
  metadata?: Record<string, unknown>;
}) {
  if (!hasSupabaseServiceRole) return;
  const sb = getSupabaseServerClient();
  if (!sb) return;
  await sb.from('audit_logs').insert({
    actor_id: params.actorId || null,
    actor_email: params.actorEmail,
    role: params.role,
    action: params.action,
    entity_type: params.entityType,
    entity_id: params.entityId || null,
    metadata: params.metadata || {},
  });
}

export async function persistSupabaseAiLog(params: {
  userId?: string | null;
  actorEmail: string;
  endpoint: string;
  model: string;
  status: 'ok' | 'error';
  latencyMs: number;
  summary: string;
}) {
  if (!hasSupabaseServiceRole) return;
  const sb = getSupabaseServerClient();
  if (!sb) return;
  await sb.from('ai_logs').insert({
    user_id: params.userId || null,
    actor_email: params.actorEmail,
    endpoint: params.endpoint,
    model: params.model,
    status: params.status,
    latency_ms: params.latencyMs,
    summary: params.summary.slice(0, 200),
  });
}
