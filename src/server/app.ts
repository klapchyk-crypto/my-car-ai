import 'dotenv/config';
import express, {type Express, type NextFunction, type Request, type Response} from 'express';
import {
  aiLogs,
  auditLogs,
  claimAdminAccess,
  confirmPasswordReset,
  getAdminClaimStatus,
  listRegisteredUsers,
  logAiCall,
  logAudit,
  loginAdmin,
  loginUser,
  registerUser,
  requestPasswordReset,
  revokeSessionToken,
  verifySessionToken,
  verifyUserEmail,
  type PublicUser,
  type UserRole,
} from './authStore.ts';
import {
  createSubscriptionCheckout,
  executeDispatchOutreach,
  lookupPartsAndVin,
  searchNearbyServiceCenters,
  sendTransactionalNotification,
} from './externalAdapters.ts';
import {
  analyzeDispatchRequest,
  compareRepairQuotes,
  runCarAssistantChat,
  searchPartsViaWebGrounding,
  searchUkraineServicesViaMapsGrounding,
  type SupportedLang,
} from './gemini.ts';
import {getIntegrationsStatus} from './integrations.ts';
import {createRateLimiter} from './rateLimit.ts';
import {
  getSupabaseServerClient,
  getSupabaseUserClient,
  hasSupabaseServiceRole,
  isSupabaseConfiguredOnServer,
  persistSupabaseAiLog,
  persistSupabaseAuditLog,
  verifySupabaseBearerToken,
} from './supabaseAdmin.ts';

interface AuthedRequest extends Request {
  authUser?: PublicUser;
  authRole?: UserRole;
  authToken?: string;
  authSource?: 'supabase' | 'preview';
  profileFound?: boolean;
  profileError?: string;
}

function extractBearer(req: Request): string | undefined {
  const header = req.headers.authorization;
  if (!header || !header.startsWith('Bearer ')) return undefined;
  return header.slice(7).trim();
}

async function resolveAuth(req: AuthedRequest): Promise<void> {
  const token = extractBearer(req);
  if (!token) return;

  if (isSupabaseConfiguredOnServer) {
    const sbVerified = await verifySupabaseBearerToken(token);
    if (sbVerified) {
      req.authUser = sbVerified.user;
      req.authRole = sbVerified.role;
      req.authToken = token;
      req.authSource = 'supabase';
      req.profileFound = sbVerified.profileFound;
      req.profileError = sbVerified.profileError;
    }
    return;
  }

  const localVerified = verifySessionToken(token);
  if (localVerified) {
    req.authUser = localVerified.user;
    req.authRole = localVerified.role;
    req.authToken = token;
    req.authSource = 'preview';
  }
}

async function protectAuthedRoute(req: AuthedRequest, res: Response, next: NextFunction) {
  await resolveAuth(req);
  if (isSupabaseConfiguredOnServer && !req.authUser) {
    res.status(401).json({
      error: 'Authentication required. Sign in with Supabase to access My Car AI.',
      code: 'AUTH_REQUIRED',
    });
    return;
  }
  next();
}

async function requireAdmin(req: AuthedRequest, res: Response, next: NextFunction) {
  await resolveAuth(req);
  if (!req.authUser || req.authRole !== 'admin') {
    res.status(403).json({
      error: 'Administrator role required.',
      code: 'ADMIN_FORBIDDEN',
    });
    return;
  }
  next();
}

function blockLocalAuthWhenSupabaseActive(_req: Request, res: Response, next: NextFunction) {
  if (isSupabaseConfiguredOnServer) {
    res.status(410).json({
      error: 'Local preview authentication is disabled because Supabase Auth is active.',
      code: 'USE_SUPABASE_AUTH',
    });
    return;
  }
  next();
}

function mapGeminiError(error: unknown): {status: number; message: string; code: string} {
  const err = error as Error & {status?: number; code?: string; name?: string};
  const msg = err?.message || 'AI request failed.';
  if (err?.code === 'MISSING_API_KEY') {
    return {
      status: 503,
      code: 'MISSING_API_KEY',
      message:
        'GEMINI_API_KEY is not configured. Add it in Vercel Environment Variables or Settings > Secrets to enable live Gemini AI responses.',
    };
  }
  if (msg.includes('API_KEY_INVALID') || msg.includes('PERMISSION_DENIED') || err?.status === 403) {
    return {
      status: 403,
      code: 'API_KEY_INVALID',
      message: 'Gemini API key was rejected. Please verify GEMINI_API_KEY in Vercel Environment Variables.',
    };
  }
  if (msg.includes('RESOURCE_EXHAUSTED') || msg.includes('quota') || err?.status === 429) {
    return {
      status: 429,
      code: 'QUOTA_EXCEEDED',
      message:
        'Gemini API rate or daily quota limit reached on this key. Please retry in a minute or check billing/quota for GEMINI_API_KEY in Google AI Studio.',
    };
  }
  if (
    err?.name === 'AbortError' ||
    err?.name === 'TimeoutError' ||
    msg.toLowerCase().includes('timeout') ||
    msg.toLowerCase().includes('timed out') ||
    err?.status === 408 ||
    err?.status === 504
  ) {
    return {
      status: 504,
      code: 'AI_TIMEOUT',
      message:
        'Gemini AI or live external search took too long to respond. Please retry with a shorter query.',
    };
  }
  if (msg.includes('503') || msg.includes('UNAVAILABLE') || msg.includes('high demand') || err?.status === 503) {
    return {
      status: 503,
      code: 'MODEL_OVERLOADED',
      message: 'Gemini AI is experiencing temporary high demand. Please retry in a few seconds.',
    };
  }
  if (err?.status === 400 || msg.includes('INVALID_ARGUMENT')) {
    return {
      status: 400,
      code: 'AI_BAD_REQUEST',
      message: 'Gemini rejected the request format (e.g., unsupported attachment). Please try again with plain text or a smaller image.',
    };
  }
  return {status: 500, code: 'AI_ERROR', message: msg};
}

export function createApiApp(): Express {
  const app = express();
  app.set('trust proxy', 1);
  app.use(express.json({limit: '12mb'}));

  // Security headers (iframe-compatible for preview & production)
  app.use((_req, res, next) => {
    res.setHeader('X-Content-Type-Options', 'nosniff');
    res.setHeader('Referrer-Policy', 'strict-origin-when-cross-origin');
    res.setHeader('Permissions-Policy', 'camera=(self), microphone=(self), geolocation=(self)');
    next();
  });

  const aiRateLimiter = createRateLimiter({windowMs: 60_000, max: 20, keyPrefix: 'ai'});
  const adminRateLimiter = createRateLimiter({windowMs: 60_000, max: 40, keyPrefix: 'admin'});
  const authRateLimiter = createRateLimiter({windowMs: 60_000, max: 15, keyPrefix: 'auth'});
  const externalRateLimiter = createRateLimiter({windowMs: 60_000, max: 30, keyPrefix: 'ext'});

  // --- HEALTH & INTEGRATIONS STATUS ---
  app.get('/api/health', (_req, res) => {
    res.json({
      status: 'ok',
      supabaseConfigured: isSupabaseConfiguredOnServer,
      supabaseServiceRoleConfigured: hasSupabaseServiceRole,
      timestamp: new Date().toISOString(),
    });
  });

  app.get('/api/integrations/status', (_req, res) => {
    res.json({
      integrations: getIntegrationsStatus(),
      supabaseConfigured: isSupabaseConfiguredOnServer,
      supabaseServiceRoleConfigured: hasSupabaseServiceRole,
    });
  });

  // --- PREVIEW-ONLY AUTH ROUTES (Automatically disabled once Supabase Auth is configured) ---
  app.post('/api/auth/register', authRateLimiter, blockLocalAuthWhenSupabaseActive, (req, res) => {
    try {
      const {email, password, fullName, role, city, consentAccepted} = req.body ?? {};
      const result = registerUser({
        email: String(email || ''),
        password: String(password || ''),
        fullName: String(fullName || ''),
        role: role === 'partner' ? 'partner' : 'owner',
        city: String(city || 'Київ'),
        consentAccepted: Boolean(consentAccepted),
      });
      const emailConfigured = Boolean(process.env.RESEND_API_KEY);
      res.status(201).json({
        user: result.user,
        token: result.token,
        emailDeliveryConfigured: emailConfigured,
        previewVerificationCode: emailConfigured ? undefined : result.verificationCode,
      });
    } catch (err) {
      const code = (err as Error).message;
      const status = code === 'EMAIL_EXISTS' ? 409 : 400;
      res.status(status).json({error: code});
    }
  });

  app.post('/api/auth/login', authRateLimiter, blockLocalAuthWhenSupabaseActive, (req, res) => {
    try {
      const {email, password} = req.body ?? {};
      const result = loginUser(String(email || ''), String(password || ''));
      res.json(result);
    } catch (err) {
      res.status(401).json({error: (err as Error).message});
    }
  });

  app.post('/api/auth/logout', async (req: AuthedRequest, res) => {
    await resolveAuth(req);
    if (req.authSource === 'preview') {
      revokeSessionToken(req.authToken);
    }
    res.json({ok: true});
  });

  app.get('/api/auth/me', async (req: AuthedRequest, res) => {
    await resolveAuth(req);
    if (!req.authUser) {
      res.status(401).json({error: 'Not authenticated'});
      return;
    }
    res.json({
      user: req.authUser,
      source: req.authSource,
      profileFound: req.profileFound ?? true,
      profileError: req.profileError,
    });
  });

  app.post('/api/auth/verify-email', authRateLimiter, blockLocalAuthWhenSupabaseActive, (req, res) => {
    try {
      const {code} = req.body ?? {};
      const user = verifyUserEmail(String(code || ''));
      res.json({user});
    } catch (err) {
      res.status(400).json({error: (err as Error).message});
    }
  });

  app.post('/api/auth/request-reset', authRateLimiter, blockLocalAuthWhenSupabaseActive, (req, res) => {
    const {email} = req.body ?? {};
    const {resetCode} = requestPasswordReset(String(email || ''));
    const emailConfigured = Boolean(process.env.RESEND_API_KEY);
    res.json({
      ok: true,
      emailDeliveryConfigured: emailConfigured,
      previewResetCode: !emailConfigured && resetCode ? resetCode : undefined,
    });
  });

  app.post('/api/auth/confirm-reset', authRateLimiter, blockLocalAuthWhenSupabaseActive, (req, res) => {
    try {
      const {code, newPassword} = req.body ?? {};
      confirmPasswordReset(String(code || ''), String(newPassword || ''));
      res.json({ok: true});
    } catch (err) {
      res.status(400).json({error: (err as Error).message});
    }
  });

  // --- ADMIN AUTH & PROTECTED ROUTES ---
  app.get('/api/admin/claim-status', adminRateLimiter, (_req, res) => {
    if (isSupabaseConfiguredOnServer) {
      res.json({mode: 'supabase_rbac'});
      return;
    }
    res.json(getAdminClaimStatus());
  });

  app.post('/api/admin/claim', adminRateLimiter, blockLocalAuthWhenSupabaseActive, (req, res) => {
    try {
      const {email, passcode} = req.body ?? {};
      const result = claimAdminAccess(String(email || ''), String(passcode || ''));
      res.status(201).json(result);
    } catch (err) {
      const code = (err as Error).message;
      res.status(code === 'ADMIN_ALREADY_CONFIGURED' ? 409 : 400).json({error: code});
    }
  });

  app.post('/api/admin/login', adminRateLimiter, blockLocalAuthWhenSupabaseActive, (req, res) => {
    try {
      const {email, passcode} = req.body ?? {};
      const result = loginAdmin(String(email || ''), String(passcode || ''));
      res.json(result);
    } catch (err) {
      res.status(401).json({error: (err as Error).message});
    }
  });

  app.get('/api/admin/overview', adminRateLimiter, requireAdmin, async (req: AuthedRequest, res) => {
    if (isSupabaseConfiguredOnServer) {
      const sb =
        (req.authToken ? getSupabaseUserClient(req.authToken) : null) ||
        (hasSupabaseServiceRole ? getSupabaseServerClient() : null);
      if (sb) {
        const [profilesRes, vehiclesCount, centersCount, requestsCount, quotesCount, aiLogsRes, auditRes] =
          await Promise.all([
            sb
              .from('profiles')
              .select('id, email, full_name, role, subscription_plan, created_at')
              .order('created_at', {ascending: false})
              .limit(100),
            sb.from('vehicles').select('id', {count: 'exact', head: true}),
            sb.from('service_centers').select('id', {count: 'exact', head: true}),
            sb.from('dispatch_requests').select('id', {count: 'exact', head: true}),
            sb.from('repair_quotes').select('id', {count: 'exact', head: true}),
            sb.from('ai_logs').select('*').order('created_at', {ascending: false}).limit(50),
            sb.from('audit_logs').select('*').order('created_at', {ascending: false}).limit(50),
          ]);

        res.json({
          source: 'supabase',
          counts: {
            vehicles: vehiclesCount.count ?? 0,
            serviceCenters: centersCount.count ?? 0,
            dispatchRequests: requestsCount.count ?? 0,
            quotes: quotesCount.count ?? 0,
          },
          users: (profilesRes.data || []).map((p) => ({
            id: p.id,
            email: p.email,
            fullName: p.full_name || p.email,
            role: p.role,
            plan: p.subscription_plan,
            createdAt: p.created_at,
          })),
          integrations: getIntegrationsStatus(),
          aiLogs: (aiLogsRes.data || []).map((l) => ({
            id: l.id,
            actorEmail: l.actor_email,
            endpoint: l.endpoint,
            model: l.model,
            status: l.status,
            latencyMs: l.latency_ms,
            summary: l.summary,
            timestamp: l.created_at,
          })),
          auditLogs: (auditRes.data || []).map((a) => ({
            id: a.id,
            actorEmail: a.actor_email,
            role: a.role,
            action: a.action,
            target: `${a.entity_type}${a.entity_id ? `:${a.entity_id}` : ''}`,
            timestamp: a.created_at,
          })),
        });
        return;
      }
    }

    res.json({
      source: 'preview',
      users: listRegisteredUsers(),
      integrations: getIntegrationsStatus(),
      auditLogs: auditLogs.slice(0, 50),
      aiLogs: aiLogs.slice(0, 50),
    });
  });

  app.post(
    '/api/admin/partners/:id/review',
    adminRateLimiter,
    requireAdmin,
    async (req: AuthedRequest, res) => {
      const appId = String(req.params.id || '').trim();
      const status =
        req.body?.status === 'approved'
          ? 'approved'
          : req.body?.status === 'rejected'
            ? 'rejected'
            : null;
      if (!appId || !status) {
        res.status(400).json({error: 'Valid partner application id and status (approved|rejected) required.'});
        return;
      }

      if (isSupabaseConfiguredOnServer) {
        const sb =
          (req.authToken ? getSupabaseUserClient(req.authToken) : null) ||
          (hasSupabaseServiceRole ? getSupabaseServerClient() : null);
        if (sb) {
          const {data: appRow, error: fetchErr} = await sb
            .from('partner_applications')
            .select('*')
            .eq('id', appId)
            .maybeSingle();

          if (fetchErr || !appRow) {
            res.status(404).json({error: 'Partner application not found.'});
            return;
          }

          const {error: updErr} = await sb
            .from('partner_applications')
            .update({
              status,
              reviewed_by: req.authUser?.id || null,
              reviewed_at: new Date().toISOString(),
            })
            .eq('id', appId);

          if (updErr) {
            res.status(500).json({error: 'Failed to update partner application.'});
            return;
          }

          if (status === 'approved') {
            await sb
              .from('profiles')
              .update({role: 'partner', subscription_plan: 'business'})
              .eq('id', appRow.applicant_id)
              .neq('role', 'admin');

            await sb.from('service_centers').insert({
              owner_id: appRow.applicant_id,
              name: appRow.name,
              city: appRow.city,
              region_label: `${appRow.city} · Partner`,
              address: appRow.address,
              phone: appRow.phone,
              email: appRow.email,
              specializations: appRow.specializations || [],
              brands: appRow.brands || [],
              partnership_status: 'verified_partner',
              rating_source: 'Admin Verified Partner',
            });
          }

          await persistSupabaseAuditLog({
            actorId: req.authUser?.id,
            actorEmail: req.authUser?.email || 'admin',
            role: 'admin',
            action: status === 'approved' ? 'PARTNER_APPROVED' : 'PARTNER_REJECTED',
            entityType: 'partner_application',
            entityId: appId,
          });

          res.json({ok: true, status});
          return;
        }
      }

      logAudit(req.authUser?.email || 'admin', 'admin', `PARTNER_${status.toUpperCase()}`, appId);
      res.json({ok: true, status});
    }
  );

  // --- SERVER-SIDE GEMINI AI ROUTES (Protected + Rate-Limited) ---
  app.post('/api/ai/chat', protectAuthedRoute, aiRateLimiter, async (req: AuthedRequest, res) => {
    const started = Date.now();
    const actor = req.authUser?.email || 'guest-preview';
    try {
      const {message, language, vehicle, userCity, history, attachments} = req.body ?? {};
      if (!message || typeof message !== 'string' || message.trim().length === 0) {
        res.status(400).json({error: 'Message is required.'});
        return;
      }
      const lang: SupportedLang = ['uk', 'ru', 'de', 'en'].includes(language) ? language : 'uk';
      const result = await runCarAssistantChat({
        message: message.trim().slice(0, 4000),
        language: lang,
        vehicle,
        userCity:
          typeof userCity === 'string' && userCity.trim()
            ? userCity.trim().slice(0, 60)
            : req.authUser?.city,
        history: Array.isArray(history) ? history : [],
        attachments: Array.isArray(attachments) ? attachments : [],
      });

      const latencyMs = Date.now() - started;
      logAiCall({
        actorEmail: actor,
        endpoint: '/api/ai/chat',
        model: result.model,
        status: 'ok',
        latencyMs,
        summary: message.trim().slice(0, 80),
      });
      await persistSupabaseAiLog({
        userId: req.authSource === 'supabase' ? req.authUser?.id : null,
        actorEmail: actor,
        endpoint: '/api/ai/chat',
        model: result.model,
        status: 'ok',
        latencyMs,
        summary: message.trim().slice(0, 80),
      }).catch(() => {});
      res.json(result);
    } catch (error) {
      const mapped = mapGeminiError(error);
      const latencyMs = Date.now() - started;
      logAiCall({
        actorEmail: actor,
        endpoint: '/api/ai/chat',
        model: 'gemini-4-hydrogen',
        status: 'error',
        latencyMs,
        summary: mapped.code,
      });
      await persistSupabaseAiLog({
        userId: req.authSource === 'supabase' ? req.authUser?.id : null,
        actorEmail: actor,
        endpoint: '/api/ai/chat',
        model: 'gemini-4-hydrogen',
        status: 'error',
        latencyMs,
        summary: mapped.code,
      }).catch(() => {});
      res.status(mapped.status).json({error: mapped.message, code: mapped.code});
    }
  });

  app.post('/api/ai/dispatch-analyze', protectAuthedRoute, aiRateLimiter, async (req: AuthedRequest, res) => {
    const started = Date.now();
    const actor = req.authUser?.email || 'guest-preview';
    try {
      const {symptom, locationCity, preferredTime, language, vehicle} = req.body ?? {};
      if (!symptom || typeof symptom !== 'string' || !vehicle) {
        res.status(400).json({error: 'Vehicle and symptom description are required.'});
        return;
      }
      const lang: SupportedLang = ['uk', 'ru', 'de', 'en'].includes(language) ? language : 'uk';
      const analysis = await analyzeDispatchRequest({
        symptom: symptom.trim().slice(0, 3000),
        locationCity: String(locationCity || 'Київ').slice(0, 80),
        preferredTime: String(preferredTime || 'Flexible').slice(0, 80),
        language: lang,
        vehicle,
      });

      const latencyMs = Date.now() - started;
      logAudit(actor, req.authRole || 'owner', 'DISPATCH_ANALYZED', `${vehicle.make} ${vehicle.model}`);
      logAiCall({
        actorEmail: actor,
        endpoint: '/api/ai/dispatch-analyze',
        model: 'gemini-4-hydrogen',
        status: 'ok',
        latencyMs,
        summary: `${vehicle.make} ${vehicle.model} (${analysis.urgency})`,
      });
      await Promise.all([
        persistSupabaseAiLog({
          userId: req.authSource === 'supabase' ? req.authUser?.id : null,
          actorEmail: actor,
          endpoint: '/api/ai/dispatch-analyze',
          model: 'gemini-4-hydrogen',
          status: 'ok',
          latencyMs,
          summary: `${vehicle.make} ${vehicle.model} (${analysis.urgency})`,
        }).catch(() => {}),
        persistSupabaseAuditLog({
          actorId: req.authSource === 'supabase' ? req.authUser?.id : null,
          actorEmail: actor,
          role: req.authRole || 'owner',
          action: 'DISPATCH_ANALYZED',
          entityType: 'dispatch_request',
          metadata: {vehicle: `${vehicle.make} ${vehicle.model}`, urgency: analysis.urgency},
        }).catch(() => {}),
      ]);
      res.json({analysis});
    } catch (error) {
      const mapped = mapGeminiError(error);
      const latencyMs = Date.now() - started;
      logAiCall({
        actorEmail: actor,
        endpoint: '/api/ai/dispatch-analyze',
        model: 'gemini-4-hydrogen',
        status: 'error',
        latencyMs,
        summary: mapped.code,
      });
      res.status(mapped.status).json({error: mapped.message, code: mapped.code});
    }
  });

  app.post('/api/ai/compare-quotes', protectAuthedRoute, aiRateLimiter, async (req: AuthedRequest, res) => {
    const started = Date.now();
    const actor = req.authUser?.email || 'guest-preview';
    try {
      const {language, vehicle, symptom, quotes} = req.body ?? {};
      if (!vehicle || !Array.isArray(quotes) || quotes.length < 2) {
        res.status(400).json({error: 'At least two quotes and vehicle context are required.'});
        return;
      }
      const lang: SupportedLang = ['uk', 'ru', 'de', 'en'].includes(language) ? language : 'uk';
      const comparison = await compareRepairQuotes({
        language: lang,
        vehicle,
        symptom: String(symptom || '').slice(0, 1500),
        quotes,
      });
      const latencyMs = Date.now() - started;
      logAiCall({
        actorEmail: actor,
        endpoint: '/api/ai/compare-quotes',
        model: 'gemini-4-hydrogen',
        status: 'ok',
        latencyMs,
        summary: `Compared ${quotes.length} quotes`,
      });
      await persistSupabaseAiLog({
        userId: req.authSource === 'supabase' ? req.authUser?.id : null,
        actorEmail: actor,
        endpoint: '/api/ai/compare-quotes',
        model: 'gemini-4-hydrogen',
        status: 'ok',
        latencyMs,
        summary: `Compared ${quotes.length} quotes`,
      }).catch(() => {});
      res.json({comparison});
    } catch (error) {
      const mapped = mapGeminiError(error);
      logAiCall({
        actorEmail: actor,
        endpoint: '/api/ai/compare-quotes',
        model: 'gemini-4-hydrogen',
        status: 'error',
        latencyMs: Date.now() - started,
        summary: mapped.code,
      });
      res.status(mapped.status).json({error: mapped.message, code: mapped.code});
    }
  });

  // --- EXTERNAL INTEGRATION SERVER ADAPTERS (Never expose keys to client) ---
  app.post('/api/dispatch/outreach', protectAuthedRoute, externalRateLimiter, async (req: AuthedRequest, res) => {
    try {
      const {requestId, messageDraft, targets, preferredChannels} = req.body ?? {};
      if (!requestId || !messageDraft || !Array.isArray(targets) || targets.length === 0) {
        res.status(400).json({error: 'requestId, messageDraft, and target workshops are required.'});
        return;
      }

      const outcome = await executeDispatchOutreach({
        requestId: String(requestId),
        messageDraft: String(messageDraft),
        targets,
        preferredChannels: Array.isArray(preferredChannels) ? preferredChannels : undefined,
        ownerEmail: req.authUser?.email,
      });

      const actor = req.authUser?.email || 'guest-preview';
      logAudit(actor, req.authRole || 'owner', 'DISPATCH_OUTREACH_APPROVED', String(requestId));
      await persistSupabaseAuditLog({
        actorId: req.authSource === 'supabase' ? req.authUser?.id : null,
        actorEmail: actor,
        role: req.authRole || 'owner',
        action: 'DISPATCH_OUTREACH_APPROVED',
        entityType: 'dispatch_request',
        entityId: String(requestId),
        metadata: {targetsCount: targets.length, providers: outcome.providerSummary},
      }).catch(() => {});

      res.json(outcome);
    } catch (error) {
      res.status(500).json({error: (error as Error).message});
    }
  });

  app.get('/api/services/nearby', externalRateLimiter, async (req, res) => {
    try {
      const city = typeof req.query.city === 'string' ? req.query.city : undefined;
      const query = typeof req.query.q === 'string' ? req.query.q : undefined;
      const lat = typeof req.query.lat === 'string' ? Number(req.query.lat) : undefined;
      const lng = typeof req.query.lng === 'string' ? Number(req.query.lng) : undefined;
      const result = await searchNearbyServiceCenters({city, query, lat, lng});
      res.json(result);
    } catch (error) {
      res.status(502).json({error: (error as Error).message});
    }
  });

  app.post('/api/services/ai-search', protectAuthedRoute, aiRateLimiter, async (req: AuthedRequest, res) => {
    try {
      const {city, query, lat, lng, language} = req.body ?? {};
      const lang: SupportedLang = ['uk', 'ru', 'de', 'en'].includes(language) ? language : 'uk';
      const targetCity =
        typeof city === 'string' && city.trim() && city !== 'All'
          ? city.trim().slice(0, 80)
          : req.authUser?.city || 'Київ';
      const result = await searchUkraineServicesViaMapsGrounding({
        city: targetCity,
        query: typeof query === 'string' ? query.trim().slice(0, 140) : undefined,
        lat: typeof lat === 'number' ? lat : undefined,
        lng: typeof lng === 'number' ? lng : undefined,
        language: lang,
      });
      res.json(result);
    } catch (error) {
      const mapped = mapGeminiError(error);
      res.status(mapped.status).json({error: mapped.message, code: mapped.code});
    }
  });

  app.post('/api/parts/lookup', externalRateLimiter, async (req: AuthedRequest, res) => {
    try {
      const {vin, query, make, model, year, vehicleSummary, includeWebSearch, language} = req.body ?? {};
      const result = await lookupPartsAndVin({
        vin: typeof vin === 'string' ? vin : undefined,
        query: typeof query === 'string' ? query : undefined,
        make: typeof make === 'string' ? make : undefined,
        model: typeof model === 'string' ? model : undefined,
        year: typeof year === 'number' || typeof year === 'string' ? year : undefined,
      });

      let webSearch: {summary: string; sources: Array<{title?: string; url: string}>; model: string} | null = null;
      if (includeWebSearch && typeof query === 'string' && query.trim().length > 1) {
        await resolveAuth(req);
        if (!isSupabaseConfiguredOnServer || req.authUser) {
          try {
            const lang: SupportedLang = ['uk', 'ru', 'de', 'en'].includes(language) ? language : 'uk';
            webSearch = await searchPartsViaWebGrounding({
              vin: typeof vin === 'string' ? vin : undefined,
              vehicleSummary: typeof vehicleSummary === 'string' ? vehicleSummary : undefined,
              query: query.trim().slice(0, 160),
              language: lang,
            });
          } catch {
            webSearch = null;
          }
        }
      }

      res.json({...result, webSearch});
    } catch (error) {
      res.status(502).json({error: (error as Error).message});
    }
  });

  app.post('/api/billing/checkout', protectAuthedRoute, externalRateLimiter, async (req: AuthedRequest, res) => {
    try {
      const plan = req.body?.plan === 'business' ? 'business' : 'premium';
      const origin =
        process.env.APP_URL?.trim() ||
        `${req.protocol}://${req.get('host') || 'localhost:3000'}`;
      const result = await createSubscriptionCheckout({
        plan,
        customerEmail: req.authUser?.email,
        origin,
      });
      res.json(result);
    } catch (error) {
      res.status(502).json({error: (error as Error).message});
    }
  });

  app.post(
    '/api/notifications/email',
    protectAuthedRoute,
    externalRateLimiter,
    async (req: AuthedRequest, res) => {
      try {
        const {subject, body} = req.body ?? {};
        if (!subject || !body) {
          res.status(400).json({error: 'subject and body are required.'});
          return;
        }
        const result = await sendTransactionalNotification({
          toEmail: req.authUser?.email,
          subject: String(subject),
          body: String(body),
        });
        res.json(result);
      } catch (error) {
        res.status(502).json({error: (error as Error).message});
      }
    }
  );

  // Guarantee every unknown /api/* route returns structured JSON (never HTML or plain text)
  app.use('/api', (_req, res) => {
    res.status(404).json({
      error: 'API endpoint not found.',
      code: 'API_NOT_FOUND',
    });
  });

  // Global Express JSON error handler (catches malformed JSON body, payload-too-large, or unexpected errors)
  app.use((err: unknown, req: Request, res: Response, next: NextFunction) => {
    if (res.headersSent) {
      next(err);
      return;
    }
    const e = err as {status?: number; statusCode?: number; type?: string; message?: string};
    if (e?.type === 'entity.too.large' || e?.status === 413) {
      res.status(413).json({
        error: 'Request payload is too large. Please upload a smaller image or document.',
        code: 'PAYLOAD_TOO_LARGE',
      });
      return;
    }
    if (e instanceof SyntaxError || e?.type === 'entity.parse.failed') {
      res.status(400).json({
        error: 'Malformed JSON request body.',
        code: 'INVALID_JSON',
      });
      return;
    }
    const status = e?.status || e?.statusCode || 500;
    if (req.path.startsWith('/api')) {
      res.status(status).json({
        error: e?.message || 'Unexpected internal server error.',
        code: 'INTERNAL_SERVER_ERROR',
      });
      return;
    }
    res.status(status).json({
      error: e?.message || 'Unexpected server error.',
      code: 'SERVER_ERROR',
    });
  });

  return app;
}
