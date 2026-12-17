export interface OutreachTarget {
  id: string;
  name: string;
  phone?: string;
  email?: string;
  telegramChatId?: string;
  viberReceiverId?: string;
  channels: string[];
}

export interface OutreachResultItem {
  id: string;
  serviceName: string;
  channel: string;
  status: 'not_sent_unconfigured' | 'manual_ready' | 'partner_portal_sent';
  note: string;
  timestamp: string;
  externalMessageId?: string;
}

function envStr(name: string): string {
  const val = process.env[name]?.trim() || '';
  if (!val || val.startsWith('MY_') || val.startsWith('your_')) return '';
  return val;
}

function escapeXml(text: string): string {
  return text
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&apos;');
}

function sanitizePhone(phone?: string): string {
  if (!phone) return '';
  const cleaned = phone.replace(/[^\d+]/g, '');
  return cleaned.startsWith('+') && cleaned.length >= 10 ? cleaned : '';
}

/**
 * Executes REAL server-side dispatch outreach ONLY for configured integrations.
 * Never fabricates calls, messages, or bookings when provider credentials are missing.
 */
export async function executeDispatchOutreach(params: {
  requestId: string;
  messageDraft: string;
  targets: OutreachTarget[];
  preferredChannels?: string[];
  ownerEmail?: string;
}): Promise<{
  results: OutreachResultItem[];
  providerSummary: Record<string, 'connected' | 'not_configured'>;
}> {
  const nowStr = new Date().toISOString().slice(0, 16).replace('T', ' ');
  const telegramToken = envStr('TELEGRAM_BOT_TOKEN');
  const telegramDefaultChat = envStr('TELEGRAM_DISPATCH_CHAT_ID');
  const whatsappToken = envStr('WHATSAPP_BUSINESS_TOKEN');
  const whatsappPhoneId = envStr('WHATSAPP_PHONE_NUMBER_ID');
  const viberToken = envStr('VIBER_BOT_TOKEN');
  const resendKey = envStr('RESEND_API_KEY');
  const resendFrom = envStr('RESEND_FROM_EMAIL') || 'My Car AI <dispatch@mycar.ai>';
  const twilioSid = envStr('TWILIO_ACCOUNT_SID');
  const twilioAuth = envStr('TWILIO_AUTH_TOKEN');
  const twilioFrom = envStr('TWILIO_FROM_NUMBER');

  const providerSummary: Record<string, 'connected' | 'not_configured'> = {
    telephony: twilioSid && twilioAuth && twilioFrom ? 'connected' : 'not_configured',
    telegram: telegramToken ? 'connected' : 'not_configured',
    whatsapp: whatsappToken && whatsappPhoneId ? 'connected' : 'not_configured',
    viber: viberToken ? 'connected' : 'not_configured',
    email: resendKey ? 'connected' : 'not_configured',
  };

  const safeDraft = params.messageDraft.trim().slice(0, 1500);
  const results: OutreachResultItem[] = [];

  for (const target of params.targets.slice(0, 8)) {
    const requested = params.preferredChannels?.length ? params.preferredChannels : target.channels;

    // 1. Garage Partner Portal (internal queue — always truthful)
    if (target.channels.includes('portal')) {
      results.push({
        id: `olog-${Date.now()}-${target.id}-portal`,
        serviceName: target.name,
        channel: 'Garage Partner Portal',
        status: 'partner_portal_sent',
        note: 'Structured owner-approved brief queued in Garage Partner Portal. No automated phone call was placed.',
        timestamp: nowStr,
      });
    }

    // 2. Telegram Bot API
    if (requested.includes('telegram')) {
      const chatId = target.telegramChatId || telegramDefaultChat;
      if (telegramToken && chatId) {
        try {
          const resp = await fetch(`https://api.telegram.org/bot${telegramToken}/sendMessage`, {
            method: 'POST',
            headers: {'Content-Type': 'application/json'},
            body: JSON.stringify({
              chat_id: chatId,
              text: `[My Car AI Dispatch #${params.requestId.slice(0, 8)}]\nTo: ${target.name}\n\n${safeDraft}`,
            }),
          });
          const data = (await resp.json()) as {ok?: boolean; result?: {message_id?: number}; description?: string};
          if (resp.ok && data.ok) {
            results.push({
              id: `olog-${Date.now()}-${target.id}-tg`,
              serviceName: target.name,
              channel: 'Telegram Bot API (LIVE)',
              status: 'partner_portal_sent',
              note: `Dispatched via Telegram Bot API (message #${data.result?.message_id ?? 'sent'}).`,
              timestamp: nowStr,
              externalMessageId: String(data.result?.message_id || ''),
            });
          } else {
            results.push({
              id: `olog-${Date.now()}-${target.id}-tg`,
              serviceName: target.name,
              channel: 'Telegram Bot API',
              status: 'not_sent_unconfigured',
              note: `Telegram API rejected message: ${data.description || resp.statusText}`,
              timestamp: nowStr,
            });
          }
        } catch (err) {
          results.push({
            id: `olog-${Date.now()}-${target.id}-tg`,
            serviceName: target.name,
            channel: 'Telegram Bot API',
            status: 'not_sent_unconfigured',
            note: `Telegram dispatch failed: ${(err as Error).message}`,
            timestamp: nowStr,
          });
        }
      } else {
        results.push({
          id: `olog-${Date.now()}-${target.id}-tg`,
          serviceName: target.name,
          channel: 'Telegram Bot API (Not Configured)',
          status: 'not_sent_unconfigured',
          note: 'TELEGRAM_BOT_TOKEN / chat ID not configured. Message was NOT sent.',
          timestamp: nowStr,
        });
      }
    }

    // 3. WhatsApp Business Cloud API
    if (requested.includes('whatsapp')) {
      const toPhone = sanitizePhone(target.phone).replace('+', '');
      if (whatsappToken && whatsappPhoneId && toPhone) {
        try {
          const resp = await fetch(`https://graph.facebook.com/v21.0/${whatsappPhoneId}/messages`, {
            method: 'POST',
            headers: {
              Authorization: `Bearer ${whatsappToken}`,
              'Content-Type': 'application/json',
            },
            body: JSON.stringify({
              messaging_product: 'whatsapp',
              to: toPhone,
              type: 'text',
              text: {body: `[My Car AI] ${safeDraft}`},
            }),
          });
          const data = (await resp.json()) as {messages?: Array<{id: string}>; error?: {message?: string}};
          if (resp.ok && data.messages?.[0]?.id) {
            results.push({
              id: `olog-${Date.now()}-${target.id}-wa`,
              serviceName: target.name,
              channel: 'WhatsApp Business API (LIVE)',
              status: 'partner_portal_sent',
              note: `Sent via WhatsApp Cloud API (${data.messages[0].id}).`,
              timestamp: nowStr,
              externalMessageId: data.messages[0].id,
            });
          } else {
            results.push({
              id: `olog-${Date.now()}-${target.id}-wa`,
              serviceName: target.name,
              channel: 'WhatsApp Business API',
              status: 'not_sent_unconfigured',
              note: `WhatsApp API error: ${data.error?.message || resp.statusText}`,
              timestamp: nowStr,
            });
          }
        } catch (err) {
          results.push({
            id: `olog-${Date.now()}-${target.id}-wa`,
            serviceName: target.name,
            channel: 'WhatsApp Business API',
            status: 'not_sent_unconfigured',
            note: `WhatsApp dispatch failed: ${(err as Error).message}`,
            timestamp: nowStr,
          });
        }
      } else {
        results.push({
          id: `olog-${Date.now()}-${target.id}-wa`,
          serviceName: target.name,
          channel: 'WhatsApp Business (Not Configured)',
          status: 'not_sent_unconfigured',
          note: 'WHATSAPP_BUSINESS_TOKEN / WHATSAPP_PHONE_NUMBER_ID not configured. Message was NOT sent.',
          timestamp: nowStr,
        });
      }
    }

    // 4. Viber Business API
    if (requested.includes('viber')) {
      if (viberToken && target.viberReceiverId) {
        try {
          const resp = await fetch('https://chatapi.viber.com/pa/send_message', {
            method: 'POST',
            headers: {
              'X-Viber-Auth-Token': viberToken,
              'Content-Type': 'application/json',
            },
            body: JSON.stringify({
              receiver: target.viberReceiverId,
              type: 'text',
              sender: {name: 'My Car AI'},
              text: safeDraft,
            }),
          });
          const data = (await resp.json()) as {status?: number; status_message?: string; message_token?: number};
          if (resp.ok && data.status === 0) {
            results.push({
              id: `olog-${Date.now()}-${target.id}-viber`,
              serviceName: target.name,
              channel: 'Viber Business API (LIVE)',
              status: 'partner_portal_sent',
              note: `Dispatched via Viber API (token ${data.message_token ?? 'ok'}).`,
              timestamp: nowStr,
              externalMessageId: String(data.message_token || ''),
            });
          } else {
            results.push({
              id: `olog-${Date.now()}-${target.id}-viber`,
              serviceName: target.name,
              channel: 'Viber Business API',
              status: 'not_sent_unconfigured',
              note: `Viber API rejected: ${data.status_message || resp.statusText}`,
              timestamp: nowStr,
            });
          }
        } catch (err) {
          results.push({
            id: `olog-${Date.now()}-${target.id}-viber`,
            serviceName: target.name,
            channel: 'Viber Business API',
            status: 'not_sent_unconfigured',
            note: `Viber dispatch failed: ${(err as Error).message}`,
            timestamp: nowStr,
          });
        }
      } else {
        results.push({
          id: `olog-${Date.now()}-${target.id}-viber`,
          serviceName: target.name,
          channel: 'Viber Business (Not Configured)',
          status: 'not_sent_unconfigured',
          note: 'VIBER_BOT_TOKEN or partner receiver ID is not configured. Message was NOT sent.',
          timestamp: nowStr,
        });
      }
    }

    // 5. Email (Resend)
    if (requested.includes('email')) {
      if (resendKey && target.email) {
        try {
          const resp = await fetch('https://api.resend.com/emails', {
            method: 'POST',
            headers: {
              Authorization: `Bearer ${resendKey}`,
              'Content-Type': 'application/json',
            },
            body: JSON.stringify({
              from: resendFrom,
              to: [target.email],
              subject: `My Car AI Repair Quote Request #${params.requestId.slice(0, 8)}`,
              text: safeDraft,
            }),
          });
          const data = (await resp.json()) as {id?: string; message?: string};
          if (resp.ok && data.id) {
            results.push({
              id: `olog-${Date.now()}-${target.id}-email`,
              serviceName: target.name,
              channel: 'Transactional Email (LIVE)',
              status: 'partner_portal_sent',
              note: `Email delivered via Resend (${data.id}).`,
              timestamp: nowStr,
              externalMessageId: data.id,
            });
          } else {
            results.push({
              id: `olog-${Date.now()}-${target.id}-email`,
              serviceName: target.name,
              channel: 'Transactional Email',
              status: 'not_sent_unconfigured',
              note: `Email delivery error: ${data.message || resp.statusText}`,
              timestamp: nowStr,
            });
          }
        } catch (err) {
          results.push({
            id: `olog-${Date.now()}-${target.id}-email`,
            serviceName: target.name,
            channel: 'Transactional Email',
            status: 'not_sent_unconfigured',
            note: `Email dispatch failed: ${(err as Error).message}`,
            timestamp: nowStr,
          });
        }
      } else {
        results.push({
          id: `olog-${Date.now()}-${target.id}-email`,
          serviceName: target.name,
          channel: 'Transactional Email (Not Configured)',
          status: 'not_sent_unconfigured',
          note: 'RESEND_API_KEY or workshop email is missing. Email was NOT sent.',
          timestamp: nowStr,
        });
      }
    }

    // 6. Voice AI Telephony (Twilio with mandatory automated-agent disclosure)
    if (requested.includes('telephony') || requested.includes('manual_phone')) {
      const toPhone = sanitizePhone(target.phone);
      if (twilioSid && twilioAuth && twilioFrom && toPhone && requested.includes('telephony')) {
        try {
          const twiml = `<Response><Say voice="alice">Hello. This is an automated AI assistant calling from My Car AI on behalf of a vehicle owner requesting a repair estimate. ${escapeXml(
            safeDraft.slice(0, 450)
          )} Please submit your structured quote via the My Car AI Partner Portal. Thank you.</Say></Response>`;

          const form = new URLSearchParams({
            To: toPhone,
            From: twilioFrom,
            Twiml: twiml,
          });
          const authHeader = Buffer.from(`${twilioSid}:${twilioAuth}`).toString('base64');
          const resp = await fetch(
            `https://api.twilio.com/2010-04-01/Accounts/${encodeURIComponent(twilioSid)}/Calls.json`,
            {
              method: 'POST',
              headers: {
                Authorization: `Basic ${authHeader}`,
                'Content-Type': 'application/x-www-form-urlencoded',
              },
              body: form.toString(),
            }
          );
          const data = (await resp.json()) as {sid?: string; message?: string};
          if (resp.ok && data.sid) {
            results.push({
              id: `olog-${Date.now()}-${target.id}-voice`,
              serviceName: target.name,
              channel: 'Twilio Voice AI Agent (LIVE)',
              status: 'partner_portal_sent',
              note: `Outbound voice inquiry initiated with automated-agent disclosure (Call SID: ${data.sid}).`,
              timestamp: nowStr,
              externalMessageId: data.sid,
            });
          } else {
            results.push({
              id: `olog-${Date.now()}-${target.id}-voice`,
              serviceName: target.name,
              channel: 'Twilio Voice AI Agent',
              status: 'not_sent_unconfigured',
              note: `Twilio rejected call: ${data.message || resp.statusText}`,
              timestamp: nowStr,
            });
          }
        } catch (err) {
          results.push({
            id: `olog-${Date.now()}-${target.id}-voice`,
            serviceName: target.name,
            channel: 'Twilio Voice AI Agent',
            status: 'not_sent_unconfigured',
            note: `Twilio call failed: ${(err as Error).message}`,
            timestamp: nowStr,
          });
        }
      } else if (!target.channels.includes('portal')) {
        results.push({
          id: `olog-${Date.now()}-${target.id}-manual`,
          serviceName: target.name,
          channel: 'Manual Phone Fallback (Telephony Not Connected)',
          status: 'manual_ready',
          note: 'TWILIO_ACCOUNT_SID / TWILIO_AUTH_TOKEN / TWILIO_FROM_NUMBER not configured. No automated call placed; ready for manual confirmation.',
          timestamp: nowStr,
        });
      }
    }
  }

  return {results, providerSummary};
}

export interface LiveServicePlace {
  id: string;
  name: string;
  address: string;
  city?: string;
  phone: string;
  website?: string;
  openingHours?: string;
  rating: number | null;
  ratingCount: number;
  lat: number | null;
  lng: number | null;
  mapsUrl?: string;
  provider: 'google_places' | 'openstreetmap_live';
}

const UKRAINE_CITY_COORDS: Record<string, {lat: number; lng: number; uaName: string}> = {
  київ: {lat: 50.4501, lng: 30.5234, uaName: 'Київ'},
  киев: {lat: 50.4501, lng: 30.5234, uaName: 'Київ'},
  kyiv: {lat: 50.4501, lng: 30.5234, uaName: 'Київ'},
  львів: {lat: 49.8397, lng: 24.0297, uaName: 'Львів'},
  львов: {lat: 49.8397, lng: 24.0297, uaName: 'Львів'},
  lviv: {lat: 49.8397, lng: 24.0297, uaName: 'Львів'},
  одеса: {lat: 46.4825, lng: 30.7233, uaName: 'Одеса'},
  одесса: {lat: 46.4825, lng: 30.7233, uaName: 'Одеса'},
  odesa: {lat: 46.4825, lng: 30.7233, uaName: 'Одеса'},
  дніпро: {lat: 48.4647, lng: 35.0462, uaName: 'Дніпро'},
  днепр: {lat: 48.4647, lng: 35.0462, uaName: 'Дніпро'},
  dnipro: {lat: 48.4647, lng: 35.0462, uaName: 'Дніпро'},
  харків: {lat: 49.9935, lng: 36.2304, uaName: 'Харків'},
  харьков: {lat: 49.9935, lng: 36.2304, uaName: 'Харків'},
  kharkiv: {lat: 49.9935, lng: 36.2304, uaName: 'Харків'},
  запоріжжя: {lat: 47.8388, lng: 35.1396, uaName: 'Запоріжжя'},
  вінниця: {lat: 49.2331, lng: 28.4682, uaName: 'Вінниця'},
  полтава: {lat: 49.5883, lng: 34.5514, uaName: 'Полтава'},
  чернівці: {lat: 48.2921, lng: 25.9358, uaName: 'Чернівці'},
  ужгород: {lat: 48.6208, lng: 22.2879, uaName: 'Ужгород'},
};

/**
 * Server-side live search for real auto service centers in Ukraine.
 * Uses Google Places API v1 when GOOGLE_MAPS_API_KEY is configured, and falls back
 * to live OpenStreetMap Nominatim Ukraine data (honestly labeled, never fabricated).
 */
export async function searchNearbyServiceCenters(params: {
  city?: string;
  query?: string;
  lat?: number;
  lng?: number;
}) {
  const apiKey = envStr('GOOGLE_MAPS_API_KEY');
  const cityRaw = (params.city || '').trim();
  const cityLookup = UKRAINE_CITY_COORDS[cityRaw.toLowerCase()];
  const normalizedCity = cityLookup?.uaName || (cityRaw && cityRaw !== 'All' ? cityRaw : 'Київ');
  const userQuery = (params.query || '').trim();

  if (apiKey) {
    const textQuery = `${userQuery || 'автосервіс СТО car repair'} ${normalizedCity} Ukraine`;
    const body: Record<string, unknown> = {
      textQuery,
      maxResultCount: 10,
    };
    const biasLat = typeof params.lat === 'number' && !Number.isNaN(params.lat) ? params.lat : cityLookup?.lat;
    const biasLng = typeof params.lng === 'number' && !Number.isNaN(params.lng) ? params.lng : cityLookup?.lng;
    if (typeof biasLat === 'number' && typeof biasLng === 'number') {
      body.locationBias = {
        circle: {
          center: {latitude: biasLat, longitude: biasLng},
          radius: 18000,
        },
      };
    }

    const resp = await fetch('https://places.googleapis.com/v1/places:searchText', {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'X-Goog-Api-Key': apiKey,
        'X-Goog-FieldMask':
          'places.id,places.displayName,places.formattedAddress,places.nationalPhoneNumber,places.rating,places.userRatingCount,places.location,places.googleMapsUri,places.websiteUri',
      },
      body: JSON.stringify(body),
    });

    if (!resp.ok) {
      const errText = await resp.text();
      throw new Error(`Google Places API error (${resp.status}): ${errText.slice(0, 180)}`);
    }

    const data = (await resp.json()) as {
      places?: Array<{
        id?: string;
        displayName?: {text?: string};
        formattedAddress?: string;
        nationalPhoneNumber?: string;
        rating?: number;
        userRatingCount?: number;
        location?: {latitude?: number; longitude?: number};
        googleMapsUri?: string;
        websiteUri?: string;
      }>;
    };

    const places: LiveServicePlace[] = (data.places || []).map((p) => ({
      id: p.id || `gmap-${Math.random().toString(36).slice(2, 8)}`,
      name: p.displayName?.text || 'Service Center',
      address: p.formattedAddress || '',
      city: normalizedCity,
      phone: p.nationalPhoneNumber || 'Not listed',
      website: p.websiteUri,
      rating: typeof p.rating === 'number' ? p.rating : null,
      ratingCount: typeof p.userRatingCount === 'number' ? p.userRatingCount : 0,
      lat: p.location?.latitude ?? null,
      lng: p.location?.longitude ?? null,
      mapsUrl: p.googleMapsUri,
      provider: 'google_places',
    }));

    return {
      status: 'connected' as const,
      provider: 'google_places' as const,
      requiredEnv: ['GOOGLE_MAPS_API_KEY'],
      message: `Google Places Live: found ${places.length} service centers in ${normalizedCity}.`,
      places,
    };
  }

  // Real live open-data fallback: OpenStreetMap Nominatim scoped strictly to Ukraine (countrycodes=ua)
  try {
    const searchTerm = userQuery
      ? /сто|сервіс|сервис|bosch|auto|авто|шино|ремонт/i.test(userQuery)
        ? `${userQuery} ${normalizedCity}`
        : `СТО ${userQuery} ${normalizedCity}`
      : `СТО автосервіс ${normalizedCity}`;

    const url = new URL('https://nominatim.openstreetmap.org/search');
    url.searchParams.set('q', searchTerm);
    url.searchParams.set('countrycodes', 'ua');
    url.searchParams.set('format', 'jsonv2');
    url.searchParams.set('addressdetails', '1');
    url.searchParams.set('extratags', '1');
    url.searchParams.set('limit', '12');

    const centerLat = typeof params.lat === 'number' && !Number.isNaN(params.lat) ? params.lat : cityLookup?.lat;
    const centerLng = typeof params.lng === 'number' && !Number.isNaN(params.lng) ? params.lng : cityLookup?.lng;
    if (typeof centerLat === 'number' && typeof centerLng === 'number') {
      const delta = 0.25;
      url.searchParams.set(
        'viewbox',
        `${(centerLng - delta).toFixed(4)},${(centerLat + delta).toFixed(4)},${(centerLng + delta).toFixed(4)},${(centerLat - delta).toFixed(4)}`
      );
    }

    const resp = await fetch(url.toString(), {
      headers: {
        'User-Agent': 'MyCarAI/1.0 (https://my-car-ai-g2be.vercel.app)',
        'Accept-Language': 'uk,ru,en',
      },
      signal: AbortSignal.timeout(4500),
    });

    if (resp.ok) {
      const rows = (await resp.json()) as Array<{
        place_id: number;
        osm_type?: string;
        osm_id?: number;
        lat: string;
        lon: string;
        name?: string;
        display_name?: string;
        address?: Record<string, string>;
        extratags?: Record<string, string>;
      }>;

      const places: LiveServicePlace[] = rows
        .filter((r) => Boolean(r.display_name || r.name))
        .map((r) => {
          const latNum = Number(r.lat);
          const lngNum = Number(r.lon);
          const road = r.address?.road || '';
          const house = r.address?.house_number || '';
          const addrCity = r.address?.city || r.address?.town || r.address?.village || normalizedCity;
          const shortAddress =
            road ? `${road}${house ? `, ${house}` : ''}, ${addrCity}` : r.display_name || addrCity;
          const phone =
            r.extratags?.phone ||
            r.extratags?.['contact:phone'] ||
            r.extratags?.mobile ||
            'Not listed in OpenStreetMap';
          const website = r.extratags?.website || r.extratags?.['contact:website'];
          const openingHours = r.extratags?.opening_hours;
          const mapsUrl =
            !Number.isNaN(latNum) && !Number.isNaN(lngNum)
              ? `https://www.google.com/maps/search/?api=1&query=${latNum},${lngNum}`
              : undefined;

          return {
            id: `osm-${r.place_id}`,
            name: r.name?.trim() || r.display_name?.split(',')[0]?.trim() || 'СТО (OpenStreetMap)',
            address: shortAddress,
            city: addrCity,
            phone,
            website,
            openingHours,
            rating: null,
            ratingCount: 0,
            lat: Number.isNaN(latNum) ? null : latNum,
            lng: Number.isNaN(lngNum) ? null : lngNum,
            mapsUrl,
            provider: 'openstreetmap_live' as const,
          };
        });

      return {
        status: 'connected_open_data' as const,
        provider: 'openstreetmap_live' as const,
        requiredEnv: ['GOOGLE_MAPS_API_KEY'],
        message:
          places.length > 0
            ? `OpenStreetMap Live (Ukraine): found ${places.length} real locations for "${searchTerm}". Connect GOOGLE_MAPS_API_KEY for Google ratings and phone numbers.`
            : `OpenStreetMap Live (Ukraine): no exact matches for "${searchTerm}". Try searching by city name or use AI Maps Search.`,
        places,
      };
    }
  } catch {
    // Fall through to honest not_configured message if OpenStreetMap times out
  }

  return {
    status: 'not_configured' as const,
    provider: 'none' as const,
    requiredEnv: ['GOOGLE_MAPS_API_KEY'],
    message:
      'GOOGLE_MAPS_API_KEY is not configured and OpenStreetMap did not respond. Showing verified partner/demo directory.',
    places: [] as LiveServicePlace[],
  };
}

export interface NhtsaRecallItem {
  campaignNumber: string;
  component: string;
  summary: string;
  consequence?: string;
  remedy?: string;
  reportDate?: string;
  parkIt?: boolean;
}

/**
 * Live NHTSA Safety Recalls API (free official US DOT database, useful for US-import & global models).
 */
export async function fetchNhtsaRecalls(params: {
  make?: string;
  model?: string;
  year?: number | string;
}): Promise<NhtsaRecallItem[]> {
  const make = (params.make || '').trim();
  const model = (params.model || '').trim();
  const year = String(params.year || '').trim();
  if (!make || !model || !/^\d{4}$/.test(year)) return [];

  try {
    const url = `https://api.nhtsa.gov/recalls/recallsByVehicle?make=${encodeURIComponent(
      make
    )}&model=${encodeURIComponent(model)}&modelYear=${encodeURIComponent(year)}`;
    const resp = await fetch(url, {signal: AbortSignal.timeout(4500)});
    if (!resp.ok) return [];
    const json = (await resp.json()) as {
      results?: Array<{
        NHTSACampaignNumber?: string;
        Component?: string;
        Summary?: string;
        Consequence?: string;
        Remedy?: string;
        ReportReceivedDate?: string;
        parkIt?: boolean;
      }>;
    };
    return (json.results || []).slice(0, 8).map((r) => ({
      campaignNumber: r.NHTSACampaignNumber || '',
      component: r.Component || '',
      summary: (r.Summary || '').slice(0, 320),
      consequence: r.Consequence?.slice(0, 200),
      remedy: r.Remedy?.slice(0, 240),
      reportDate: r.ReportReceivedDate,
      parkIt: Boolean(r.parkIt),
    }));
  } catch {
    return [];
  }
}

/**
 * Server-side VIN structural decode (NHTSA vPIC) + Live Recalls + Licensed Parts Catalog adapter.
 */
export async function lookupPartsAndVin(params: {
  vin?: string;
  query?: string;
  make?: string;
  model?: string;
  year?: number | string;
}) {
  const cleanVin = (params.vin || '').trim().toUpperCase().replace(/[^A-HJ-NPR-Z0-9]/g, '');
  const catalogKey = envStr('PARTS_CATALOG_API_KEY');
  const catalogUrl = envStr('PARTS_CATALOG_API_URL');

  const vinPromise = (async (): Promise<Record<string, string> | null> => {
    if (cleanVin.length !== 17) return null;
    try {
      const resp = await fetch(
        `https://vpic.nhtsa.dot.gov/api/vehicles/DecodeVinValuesExtended/${encodeURIComponent(cleanVin)}?format=json`,
        {signal: AbortSignal.timeout(4500)}
      );
      if (!resp.ok) return null;
      const json = (await resp.json()) as {Results?: Array<Record<string, string>>};
      const row = json.Results?.[0];
      if (row && (row.Make || row.Model || row.Manufacturer)) {
        return {
          vin: cleanVin,
          make: row.Make || '',
          model: row.Model || '',
          year: row.ModelYear || '',
          trim: row.Trim || row.Series || '',
          bodyClass: row.BodyClass || row.VehicleType || '',
          driveType: row.DriveType || '',
          transmission: row.TransmissionStyle || '',
          engineModel: row.EngineModel || '',
          engineCylinders: row.EngineCylinders || '',
          displacementL: row.DisplacementL || '',
          engineHp: row.EngineHP || '',
          fuelType: row.FuelTypePrimary || '',
          manufacturer: row.Manufacturer || '',
          plantCountry: row.PlantCountry || '',
          plantCity: row.PlantCity || '',
          errorCode: row.ErrorCode || '',
          source: 'NHTSA vPIC Structural VIN Decode (Live US DOT API — Not an OEM parts fitment guarantee)',
        };
      }
    } catch {
      // Non-fatal if NHTSA is unreachable
    }
    return null;
  })();

  const earlyRecallsPromise =
    params.make && params.model && params.year
      ? fetchNhtsaRecalls({make: params.make, model: params.model, year: params.year})
      : Promise.resolve([] as NhtsaRecallItem[]);

  const [vinDecode, earlyRecalls] = await Promise.all([vinPromise, earlyRecallsPromise]);

  let recalls = earlyRecalls;
  if (recalls.length === 0 && vinDecode?.make && vinDecode?.model && vinDecode?.year) {
    recalls = await fetchNhtsaRecalls({
      make: vinDecode.make,
      model: vinDecode.model,
      year: vinDecode.year,
    });
  }

  if (catalogKey && catalogUrl) {
    try {
      const url = new URL(catalogUrl);
      if (cleanVin) url.searchParams.set('vin', cleanVin);
      if (params.query) url.searchParams.set('q', params.query.trim().slice(0, 120));
      const resp = await fetch(url.toString(), {
        headers: {Authorization: `Bearer ${catalogKey}`},
        signal: AbortSignal.timeout(6000),
      });
      if (resp.ok) {
        const catalogData = await resp.json();
        return {
          catalogStatus: 'connected' as const,
          vinDecode,
          recalls,
          catalogResults: Array.isArray(catalogData)
            ? catalogData
            : Array.isArray((catalogData as {items?: unknown[]})?.items)
              ? (catalogData as {items: unknown[]}).items
              : [catalogData],
          note: 'Live licensed TecDoc/OEM parts catalog response.',
        };
      }
    } catch (err) {
      return {
        catalogStatus: 'error' as const,
        vinDecode,
        recalls,
        catalogResults: [],
        note: `Parts catalog request failed: ${(err as Error).message}`,
      };
    }
  }

  return {
    catalogStatus: 'not_configured' as const,
    requiredEnv: ['PARTS_CATALOG_API_KEY', 'PARTS_CATALOG_API_URL'],
    vinDecode,
    recalls,
    catalogResults: [],
    note: 'Licensed TecDoc/OEM parts catalog API is not configured. Exact OEM fitment and real-time supplier stock cannot be guaranteed without a licensed TecDoc/OEM catalog key.',
  };
}

/**
 * Server-side Stripe Checkout Session creation (Subscription Billing).
 */
export async function createSubscriptionCheckout(params: {
  plan: 'premium' | 'business';
  customerEmail?: string;
  origin: string;
}) {
  const stripeKey = envStr('STRIPE_SECRET_KEY');
  const priceId =
    params.plan === 'business' ? envStr('STRIPE_PRICE_BUSINESS') : envStr('STRIPE_PRICE_PREMIUM');

  if (!stripeKey || !priceId) {
    return {
      status: 'not_configured' as const,
      requiredEnv: ['STRIPE_SECRET_KEY', 'STRIPE_PRICE_PREMIUM', 'STRIPE_PRICE_BUSINESS'],
      message: 'Live billing is disabled until STRIPE_SECRET_KEY and Stripe Price IDs are configured on the server.',
    };
  }

  const form = new URLSearchParams({
    mode: 'subscription',
    'line_items[0][price]': priceId,
    'line_items[0][quantity]': '1',
    success_url: `${params.origin}/?billing=success`,
    cancel_url: `${params.origin}/?billing=cancelled`,
  });
  if (params.customerEmail) {
    form.set('customer_email', params.customerEmail);
  }

  const resp = await fetch('https://api.stripe.com/v1/checkout/sessions', {
    method: 'POST',
    headers: {
      Authorization: `Bearer ${stripeKey}`,
      'Content-Type': 'application/x-www-form-urlencoded',
    },
    body: form.toString(),
  });
  const data = (await resp.json()) as {id?: string; url?: string; error?: {message?: string}};
  if (!resp.ok || !data.url) {
    throw new Error(data.error?.message || 'Stripe checkout session creation failed.');
  }

  return {
    status: 'connected' as const,
    sessionId: data.id,
    checkoutUrl: data.url,
  };
}

/**
 * Server-side email/Telegram notification dispatch for owners.
 */
export async function sendTransactionalNotification(params: {
  toEmail?: string;
  subject: string;
  body: string;
}) {
  const resendKey = envStr('RESEND_API_KEY');
  const resendFrom = envStr('RESEND_FROM_EMAIL') || 'My Car AI <alerts@mycar.ai>';

  if (!resendKey || !params.toEmail) {
    return {
      status: 'not_configured' as const,
      requiredEnv: ['RESEND_API_KEY'],
      message: 'RESEND_API_KEY is not configured; notification stored in-app only.',
    };
  }

  const resp = await fetch('https://api.resend.com/emails', {
    method: 'POST',
    headers: {
      Authorization: `Bearer ${resendKey}`,
      'Content-Type': 'application/json',
    },
    body: JSON.stringify({
      from: resendFrom,
      to: [params.toEmail],
      subject: params.subject.slice(0, 140),
      text: params.body.slice(0, 4000),
    }),
  });
  const data = (await resp.json()) as {id?: string; message?: string};
  if (!resp.ok) {
    throw new Error(data.message || 'Resend email failed.');
  }
  return {status: 'connected' as const, id: data.id};
}
