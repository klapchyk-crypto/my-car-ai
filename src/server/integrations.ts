export interface IntegrationAdapterStatus {
  id: string;
  name: string;
  category: 'ai' | 'database' | 'voice' | 'messaging' | 'maps' | 'payments' | 'parts';
  status: 'connected' | 'not_configured' | 'browser_only';
  requiredEnv: string[];
  description: string;
  setupHint: string;
  lastCheckedAt: string;
}

function isSet(name: string): boolean {
  const val = process.env[name];
  if (!val) return false;
  const trimmed = val.trim();
  return trimmed.length > 0 && !trimmed.startsWith('MY_') && !trimmed.startsWith('your_');
}

export function getIntegrationsStatus(): IntegrationAdapterStatus[] {
  const now = new Date().toISOString();
  const geminiReady = isSet('GEMINI_API_KEY');
  const supabaseReady = isSet('VITE_SUPABASE_URL') && isSet('VITE_SUPABASE_ANON_KEY');
  const twilioReady = isSet('TWILIO_ACCOUNT_SID') && isSet('TWILIO_AUTH_TOKEN');
  const telegramReady = isSet('TELEGRAM_BOT_TOKEN');
  const whatsappReady = isSet('WHATSAPP_BUSINESS_TOKEN');
  const viberReady = isSet('VIBER_BOT_TOKEN');
  const emailReady = isSet('RESEND_API_KEY');
  const mapsReady = isSet('GOOGLE_MAPS_API_KEY');
  const paymentsReady = isSet('STRIPE_SECRET_KEY');
  const partsReady = isSet('PARTS_CATALOG_API_KEY');

  return [
    {
      id: 'gemini_ai',
      name: 'Gemini AI Core',
      category: 'ai',
      status: geminiReady ? 'connected' : 'not_configured',
      requiredEnv: ['GEMINI_API_KEY'],
      description: 'Server-side diagnostics, symptom analysis, estimate review, and quote comparison.',
      setupHint: geminiReady
        ? 'Active via secure server proxy (/api/ai/*).'
        : 'Configure GEMINI_API_KEY in Settings > Secrets.',
      lastCheckedAt: now,
    },
    {
      id: 'supabase',
      name: 'Supabase (PostgreSQL + Auth + Storage)',
      category: 'database',
      status: supabaseReady ? 'connected' : 'not_configured',
      requiredEnv: ['VITE_SUPABASE_URL', 'VITE_SUPABASE_ANON_KEY', 'SUPABASE_SERVICE_ROLE_KEY'],
      description: 'Primary PostgreSQL database with RLS policies, Auth, and private document buckets.',
      setupHint: supabaseReady
        ? 'Supabase credentials detected. Run supabase/schema.sql in SQL Editor.'
        : 'Add VITE_SUPABASE_URL & VITE_SUPABASE_ANON_KEY and apply supabase/schema.sql.',
      lastCheckedAt: now,
    },
    {
      id: 'voice_ai',
      name: 'Voice AI Interface',
      category: 'voice',
      status: 'browser_only',
      requiredEnv: ['GEMINI_API_KEY'],
      description: 'Browser Web Speech recognition & synthesis connected to server-side Gemini Core.',
      setupHint: 'Interactive voice capture runs in supported browsers; telephony voice calls require Twilio.',
      lastCheckedAt: now,
    },
    {
      id: 'telephony',
      name: 'Automated Telephony (Calls to Garages)',
      category: 'voice',
      status: twilioReady ? 'connected' : 'not_configured',
      requiredEnv: ['TWILIO_ACCOUNT_SID', 'TWILIO_AUTH_TOKEN'],
      description: 'Outbound AI calls to service centers with automated-agent disclosure & recording compliance.',
      setupHint: twilioReady
        ? 'Twilio credentials present.'
        : 'Not connected. Dispatcher runs in transparent manual/DEMO preview mode — no real calls are placed.',
      lastCheckedAt: now,
    },
    {
      id: 'telegram',
      name: 'Telegram Bot API',
      category: 'messaging',
      status: telegramReady ? 'connected' : 'not_configured',
      requiredEnv: ['TELEGRAM_BOT_TOKEN'],
      description: 'Dispatch inquiries to partner garages and owner repair alerts via Telegram.',
      setupHint: telegramReady ? 'Bot token configured.' : 'Add TELEGRAM_BOT_TOKEN to enable live dispatch messages.',
      lastCheckedAt: now,
    },
    {
      id: 'whatsapp',
      name: 'WhatsApp Business API',
      category: 'messaging',
      status: whatsappReady ? 'connected' : 'not_configured',
      requiredEnv: ['WHATSAPP_BUSINESS_TOKEN'],
      description: 'Verified business messaging channel for quotes, photos, and repair approvals.',
      setupHint: whatsappReady ? 'WhatsApp Business token configured.' : 'Add WHATSAPP_BUSINESS_TOKEN to enable.',
      lastCheckedAt: now,
    },
    {
      id: 'viber',
      name: 'Viber Business',
      category: 'messaging',
      status: viberReady ? 'connected' : 'not_configured',
      requiredEnv: ['VIBER_BOT_TOKEN'],
      description: 'Regional messaging channel widely used by Ukrainian automotive service centers.',
      setupHint: viberReady ? 'Viber token configured.' : 'Add VIBER_BOT_TOKEN to activate Ukrainian garage outreach.',
      lastCheckedAt: now,
    },
    {
      id: 'email',
      name: 'Transactional Email',
      category: 'messaging',
      status: emailReady ? 'connected' : 'not_configured',
      requiredEnv: ['RESEND_API_KEY'],
      description: 'Account verification, password reset links, estimate approvals, and maintenance alerts.',
      setupHint: emailReady ? 'Email provider configured.' : 'Add RESEND_API_KEY for live email delivery.',
      lastCheckedAt: now,
    },
    {
      id: 'maps',
      name: 'Maps & Geolocation Provider',
      category: 'maps',
      status: mapsReady ? 'connected' : 'not_configured',
      requiredEnv: ['GOOGLE_MAPS_API_KEY'],
      description: 'Interactive maps, live garage geocoding, distance matrix, and verified place details.',
      setupHint: mapsReady ? 'Maps API key configured.' : 'Add GOOGLE_MAPS_API_KEY to switch from demo city map to live map tiles.',
      lastCheckedAt: now,
    },
    {
      id: 'payments',
      name: 'Subscription Billing',
      category: 'payments',
      status: paymentsReady ? 'connected' : 'not_configured',
      requiredEnv: ['STRIPE_SECRET_KEY'],
      description: 'Free, Premium, and Business subscription billing lifecycle.',
      setupHint: paymentsReady ? 'Billing adapter configured.' : 'Demo plans active — real charges are disabled until billing is configured.',
      lastCheckedAt: now,
    },
    {
      id: 'parts_catalog',
      name: 'Licensed Parts Catalogs (TecDoc / OEM)',
      category: 'parts',
      status: partsReady ? 'connected' : 'not_configured',
      requiredEnv: ['PARTS_CATALOG_API_KEY'],
      description: 'VIN-verified OEM part cross-referencing and real-time supplier stock feeds.',
      setupHint: partsReady ? 'Parts catalog key configured.' : 'Connect a licensed TecDoc/OEM catalog key before confirming exact fitment.',
      lastCheckedAt: now,
    },
  ];
}
