import crypto from 'crypto';

export type UserRole = 'owner' | 'partner' | 'admin';

export interface ServerUser {
  id: string;
  email: string;
  fullName: string;
  role: UserRole;
  city: string;
  plan: 'free' | 'premium' | 'business';
  emailVerified: boolean;
  consentAcceptedAt: string;
  passwordSalt: string;
  passwordHash: string;
  createdAt: string;
}

export interface PublicUser {
  id: string;
  email: string;
  fullName: string;
  role: UserRole;
  city: string;
  plan: 'free' | 'premium' | 'business';
  emailVerified: boolean;
  consentAcceptedAt: string;
  createdAt: string;
}

export interface AuditEntry {
  id: string;
  actorEmail: string;
  role: UserRole | 'system';
  action: string;
  target: string;
  timestamp: string;
}

export interface AiLogEntry {
  id: string;
  actorEmail: string;
  endpoint: string;
  model: string;
  status: 'ok' | 'error';
  latencyMs: number;
  summary: string;
  timestamp: string;
}

// Ephemeral in-memory HMAC secret (never hardcoded, never written to files)
const SESSION_SECRET = process.env.SESSION_SECRET || crypto.randomBytes(32).toString('hex');

const usersByEmail = new Map<string, ServerUser>();
const usersById = new Map<string, ServerUser>();
const resetTokens = new Map<string, {email: string; expiresAt: number}>();
const verificationTokens = new Map<string, {email: string; expiresAt: number}>();
const activeSessions = new Map<string, {userId: string; role: UserRole; expiresAt: number}>();

let claimedAdminHash: {salt: string; hash: string; email: string} | null = null;

export const auditLogs: AuditEntry[] = [
  {
    id: 'aud-init-1',
    actorEmail: 'system@mycar.ai',
    role: 'system',
    action: 'PLATFORM_BOOT',
    target: 'My Car AI Server Layer',
    timestamp: new Date().toISOString(),
  },
];

export const aiLogs: AiLogEntry[] = [];

export function logAudit(actorEmail: string, role: UserRole | 'system', action: string, target: string) {
  auditLogs.unshift({
    id: `aud-${crypto.randomBytes(4).toString('hex')}`,
    actorEmail,
    role,
    action,
    target,
    timestamp: new Date().toISOString(),
  });
  if (auditLogs.length > 200) auditLogs.pop();
}

export function logAiCall(entry: Omit<AiLogEntry, 'id' | 'timestamp'>) {
  aiLogs.unshift({
    ...entry,
    id: `ai-${crypto.randomBytes(4).toString('hex')}`,
    timestamp: new Date().toISOString(),
  });
  if (aiLogs.length > 100) aiLogs.pop();
}

function hashPassword(password: string, salt?: string): {salt: string; hash: string} {
  const actualSalt = salt || crypto.randomBytes(16).toString('hex');
  const derived = crypto.scryptSync(password, actualSalt, 64).toString('hex');
  return {salt: actualSalt, hash: derived};
}

function verifyPassword(password: string, salt: string, expectedHash: string): boolean {
  const derived = crypto.scryptSync(password, salt, 64);
  const expected = Buffer.from(expectedHash, 'hex');
  if (derived.length !== expected.length) return false;
  return crypto.timingSafeEqual(derived, expected);
}

export function toPublicUser(user: ServerUser): PublicUser {
  return {
    id: user.id,
    email: user.email,
    fullName: user.fullName,
    role: user.role,
    city: user.city,
    plan: user.plan,
    emailVerified: user.emailVerified,
    consentAcceptedAt: user.consentAcceptedAt,
    createdAt: user.createdAt,
  };
}

function createSessionToken(userId: string, role: UserRole): string {
  const nonce = crypto.randomBytes(24).toString('hex');
  const sig = crypto.createHmac('sha256', SESSION_SECRET).update(`${userId}:${role}:${nonce}`).digest('hex');
  const token = `${nonce}.${sig}`;
  activeSessions.set(token, {
    userId,
    role,
    expiresAt: Date.now() + 1000 * 60 * 60 * 12,
  });
  return token;
}

export function verifySessionToken(token: string | undefined): {user: PublicUser; role: UserRole} | null {
  if (!token) return null;
  const session = activeSessions.get(token);
  if (!session) return null;
  if (Date.now() > session.expiresAt) {
    activeSessions.delete(token);
    return null;
  }
  const user = usersById.get(session.userId);
  if (!user) return null;
  return {user: toPublicUser(user), role: session.role};
}

export function revokeSessionToken(token: string | undefined) {
  if (token) activeSessions.delete(token);
}

export function registerUser(input: {
  email: string;
  password: string;
  fullName: string;
  role?: 'owner' | 'partner';
  city?: string;
  consentAccepted: boolean;
}): {user: PublicUser; token: string; verificationCode: string} {
  const email = input.email.trim().toLowerCase();
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
    throw new Error('INVALID_EMAIL');
  }
  if (!input.password || input.password.length < 8) {
    throw new Error('PASSWORD_TOO_SHORT');
  }
  if (!input.consentAccepted) {
    throw new Error('CONSENT_REQUIRED');
  }
  if (usersByEmail.has(email)) {
    throw new Error('EMAIL_EXISTS');
  }

  const {salt, hash} = hashPassword(input.password);
  const role: UserRole = input.role === 'partner' ? 'partner' : 'owner';
  const user: ServerUser = {
    id: `usr-${crypto.randomBytes(6).toString('hex')}`,
    email,
    fullName: input.fullName.trim().slice(0, 80) || email.split('@')[0],
    role,
    city: (input.city || 'Київ').trim().slice(0, 60),
    plan: role === 'partner' ? 'business' : 'free',
    emailVerified: false,
    consentAcceptedAt: new Date().toISOString(),
    passwordSalt: salt,
    passwordHash: hash,
    createdAt: new Date().toISOString(),
  };

  usersByEmail.set(email, user);
  usersById.set(user.id, user);

  const verificationCode = String(crypto.randomInt(100000, 999999));
  verificationTokens.set(verificationCode, {email, expiresAt: Date.now() + 1000 * 60 * 30});

  const token = createSessionToken(user.id, user.role);
  logAudit(email, user.role, 'USER_REGISTERED', `Role: ${user.role}`);
  return {user: toPublicUser(user), token, verificationCode};
}

export function loginUser(emailRaw: string, password: string): {user: PublicUser; token: string} {
  const email = emailRaw.trim().toLowerCase();
  const user = usersByEmail.get(email);
  if (!user || !verifyPassword(password, user.passwordSalt, user.passwordHash)) {
    throw new Error('INVALID_CREDENTIALS');
  }
  const token = createSessionToken(user.id, user.role);
  logAudit(email, user.role, 'USER_LOGIN', 'Email/Password');
  return {user: toPublicUser(user), token};
}

export function verifyUserEmail(code: string): PublicUser {
  const entry = verificationTokens.get(code.trim());
  if (!entry || Date.now() > entry.expiresAt) {
    throw new Error('INVALID_CODE');
  }
  const user = usersByEmail.get(entry.email);
  if (!user) throw new Error('USER_NOT_FOUND');
  user.emailVerified = true;
  verificationTokens.delete(code.trim());
  logAudit(user.email, user.role, 'EMAIL_VERIFIED', user.id);
  return toPublicUser(user);
}

export function requestPasswordReset(emailRaw: string): {resetCode: string | null} {
  const email = emailRaw.trim().toLowerCase();
  const user = usersByEmail.get(email);
  if (!user) {
    return {resetCode: null};
  }
  const resetCode = String(crypto.randomInt(100000, 999999));
  resetTokens.set(resetCode, {email, expiresAt: Date.now() + 1000 * 60 * 20});
  logAudit(email, user.role, 'PASSWORD_RESET_REQUESTED', user.id);
  return {resetCode};
}

export function confirmPasswordReset(code: string, newPassword: string): boolean {
  if (!newPassword || newPassword.length < 8) {
    throw new Error('PASSWORD_TOO_SHORT');
  }
  const entry = resetTokens.get(code.trim());
  if (!entry || Date.now() > entry.expiresAt) {
    throw new Error('INVALID_CODE');
  }
  const user = usersByEmail.get(entry.email);
  if (!user) throw new Error('USER_NOT_FOUND');
  const {salt, hash} = hashPassword(newPassword);
  user.passwordSalt = salt;
  user.passwordHash = hash;
  resetTokens.delete(code.trim());
  logAudit(user.email, user.role, 'PASSWORD_RESET_COMPLETED', user.id);
  return true;
}

// Secure Admin Bootstrap / Auth (env passcode overrides claimed hash)
export function getAdminClaimStatus(): {mode: 'env_passcode' | 'claimed' | 'unclaimed'} {
  const envPass = process.env.ADMIN_PASSCODE?.trim();
  if (envPass && envPass.length >= 6) return {mode: 'env_passcode'};
  if (claimedAdminHash) return {mode: 'claimed'};
  return {mode: 'unclaimed'};
}

export function claimAdminAccess(emailRaw: string, passcode: string): {user: PublicUser; token: string} {
  if (getAdminClaimStatus().mode !== 'unclaimed') {
    throw new Error('ADMIN_ALREADY_CONFIGURED');
  }
  const email = emailRaw.trim().toLowerCase();
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) throw new Error('INVALID_EMAIL');
  if (!passcode || passcode.length < 8) throw new Error('PASSWORD_TOO_SHORT');

  const {salt, hash} = hashPassword(passcode);
  claimedAdminHash = {salt, hash, email};

  let adminUser = usersByEmail.get(email);
  if (!adminUser) {
    adminUser = {
      id: `adm-${crypto.randomBytes(6).toString('hex')}`,
      email,
      fullName: 'Platform Administrator',
      role: 'admin',
      city: 'Київ',
      plan: 'business',
      emailVerified: true,
      consentAcceptedAt: new Date().toISOString(),
      passwordSalt: salt,
      passwordHash: hash,
      createdAt: new Date().toISOString(),
    };
    usersByEmail.set(email, adminUser);
    usersById.set(adminUser.id, adminUser);
  } else {
    adminUser.role = 'admin';
  }

  const token = createSessionToken(adminUser.id, 'admin');
  logAudit(email, 'admin', 'ADMIN_CLAIMED', 'First-run admin setup');
  return {user: toPublicUser(adminUser), token};
}

export function loginAdmin(emailRaw: string, passcode: string): {user: PublicUser; token: string} {
  const email = emailRaw.trim().toLowerCase();
  const envPass = process.env.ADMIN_PASSCODE?.trim();
  let valid = false;

  if (envPass && envPass.length >= 6) {
    const a = Buffer.from(passcode);
    const b = Buffer.from(envPass);
    valid = a.length === b.length && crypto.timingSafeEqual(a, b);
  } else if (claimedAdminHash) {
    valid =
      claimedAdminHash.email === email &&
      verifyPassword(passcode, claimedAdminHash.salt, claimedAdminHash.hash);
  } else {
    throw new Error('ADMIN_NOT_CLAIMED');
  }

  if (!valid) {
    logAudit(email || 'unknown', 'system', 'ADMIN_LOGIN_FAILED', 'Invalid credentials');
    throw new Error('INVALID_CREDENTIALS');
  }

  let adminUser = usersByEmail.get(email);
  if (!adminUser) {
    const {salt, hash} = hashPassword(passcode);
    adminUser = {
      id: `adm-${crypto.randomBytes(6).toString('hex')}`,
      email,
      fullName: 'Platform Administrator',
      role: 'admin',
      city: 'Київ',
      plan: 'business',
      emailVerified: true,
      consentAcceptedAt: new Date().toISOString(),
      passwordSalt: salt,
      passwordHash: hash,
      createdAt: new Date().toISOString(),
    };
    usersByEmail.set(email, adminUser);
    usersById.set(adminUser.id, adminUser);
  } else {
    adminUser.role = 'admin';
  }

  const token = createSessionToken(adminUser.id, 'admin');
  logAudit(email, 'admin', 'ADMIN_LOGIN', 'Verified admin session');
  return {user: toPublicUser(adminUser), token};
}

export function listRegisteredUsers(): PublicUser[] {
  return Array.from(usersById.values()).map(toPublicUser);
}
