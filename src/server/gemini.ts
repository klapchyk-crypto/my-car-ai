import {GoogleGenAI} from '@google/genai';
import {
  fetchNhtsaRecalls,
  lookupPartsAndVin,
  searchNearbyServiceCenters,
} from './externalAdapters.ts';

export type SupportedLang = 'uk' | 'ru' | 'de' | 'en';

export interface VehicleContext {
  make: string;
  model: string;
  year: number;
  trim?: string;
  engineType: string;
  engineVolume?: string;
  powerHp?: number;
  fuelType: string;
  transmission: string;
  mileageKm: number;
  vin?: string;
  recentHistory?: string[];
}

export interface ChatAttachment {
  mimeType: string;
  base64Data: string;
  fileName: string;
}

export interface ChatTurn {
  role: 'user' | 'assistant';
  text: string;
}

export interface GroundedSource {
  title?: string;
  url: string;
}

export interface GroundedMapPlace {
  name: string;
  url: string;
  reviewSnippets?: string[];
}

function getGeminiClient(): GoogleGenAI {
  const apiKey = process.env.GEMINI_API_KEY;
  if (!apiKey || apiKey === 'MY_GEMINI_API_KEY' || apiKey.trim().length < 10) {
    const err = new Error('GEMINI_API_KEY is not configured on the server.');
    (err as Error & {code?: string}).code = 'MISSING_API_KEY';
    throw err;
  }
  return new GoogleGenAI({
    apiKey,
    httpOptions: {
      headers: {'User-Agent': 'aistudio-build'},
      timeout: 20_000,
    },
  });
}

function isQuotaOrOverloadError(err: unknown): boolean {
  const e = err as Error & {status?: number};
  const msg = e?.message || '';
  return (
    e?.status === 429 ||
    e?.status === 503 ||
    msg.includes('429') ||
    msg.includes('RESOURCE_EXHAUSTED') ||
    msg.includes('Rate limit') ||
    msg.includes('503') ||
    msg.includes('UNAVAILABLE')
  );
}

function isToolArgumentError(err: unknown): boolean {
  const e = err as Error & {status?: number};
  const msg = e?.message || '';
  return e?.status === 400 || msg.includes('INVALID_ARGUMENT');
}

type InteractionCreateParams = Parameters<GoogleGenAI['interactions']['create']>[0];
type NonStreamingInteraction = Exclude<
  Awaited<ReturnType<GoogleGenAI['interactions']['create']>>,
  AsyncIterable<unknown>
>;

interface FastInteractionParams {
  input: unknown;
  system_instruction?: string;
  tools?: unknown[];
  generation_config?: Record<string, unknown>;
  response_format?: Record<string, unknown>;
  store?: boolean;
  preferredModel?: string;
}

/**
 * Calls ai.interactions.create with {maxRetries: 0} so Vercel serverless never hangs 30-45s on SDK backoff.
 * Automatically falls back from gemini-4-hydrogen to gemini-3.5-flash-lite on 429/503.
 */
async function createInteractionFast(
  ai: GoogleGenAI,
  params: FastInteractionParams
): Promise<{interaction: NonStreamingInteraction; model: string}> {
  const {preferredModel, ...rest} = params;
  const primaryModel = preferredModel || 'gemini-4-hydrogen';
  const reqOpts = {maxRetries: 0};

  try {
    const interaction = (await ai.interactions.create(
      {
        ...rest,
        model: primaryModel,
      } as InteractionCreateParams,
      reqOpts
    )) as NonStreamingInteraction;
    return {interaction, model: primaryModel};
  } catch (primaryErr) {
    // If primary model is rate-limited or overloaded, try gemini-3.5-flash-lite (separate quota pool)
    if (isQuotaOrOverloadError(primaryErr) && primaryModel !== 'gemini-3.5-flash-lite') {
      const fallbackModel = 'gemini-3.5-flash-lite';
      const fallbackParams = {
        ...rest,
        model: fallbackModel,
        generation_config: {thinking_level: 'minimal' as const},
      } as InteractionCreateParams;
      const interaction = (await ai.interactions.create(
        fallbackParams,
        reqOpts
      )) as NonStreamingInteraction;
      return {interaction, model: fallbackModel};
    }

    // If combined google_search + custom function tools trigger a 400 on a specific tier, retry with function tools only
    if (
      isToolArgumentError(primaryErr) &&
      Array.isArray(rest.tools) &&
      rest.tools.some((t) => (t as {type?: string}).type === 'google_search') &&
      rest.tools.some((t) => (t as {type?: string}).type === 'function')
    ) {
      const fnOnlyTools = rest.tools.filter((t) => (t as {type?: string}).type === 'function');
      const interaction = (await ai.interactions.create(
        {
          ...rest,
          model: primaryModel,
          tools: fnOnlyTools,
        } as InteractionCreateParams,
        reqOpts
      )) as NonStreamingInteraction;
      return {interaction, model: primaryModel};
    }

    throw primaryErr;
  }
}

const LANG_LABEL: Record<SupportedLang, string> = {
  uk: 'Ukrainian (Українська)',
  ru: 'Russian (Русский)',
  de: 'German (Deutsch)',
  en: 'English',
};

function formatVehicleSummary(vehicle?: VehicleContext | null): string {
  if (!vehicle) return 'No specific vehicle selected yet.';
  const parts = [
    `${vehicle.year} ${vehicle.make} ${vehicle.model}`,
    vehicle.trim ? `Trim: ${vehicle.trim}` : null,
    `Engine: ${vehicle.engineType}${vehicle.engineVolume ? ` ${vehicle.engineVolume}` : ''}${vehicle.powerHp ? ` (${vehicle.powerHp} hp)` : ''}`,
    `Fuel: ${vehicle.fuelType}`,
    `Transmission: ${vehicle.transmission}`,
    `Mileage: ${vehicle.mileageKm.toLocaleString('en-US')} km`,
    vehicle.vin ? `VIN: ${vehicle.vin}` : null,
  ].filter(Boolean);
  const history =
    vehicle.recentHistory && vehicle.recentHistory.length > 0
      ? `\nRecent service log:\n- ${vehicle.recentHistory.slice(0, 6).join('\n- ')}`
      : '';
  return parts.join(' | ') + history;
}

function extractUrlCitations(steps: unknown[] | undefined): GroundedSource[] {
  const byUrl = new Map<string, GroundedSource>();
  for (const rawStep of steps ?? []) {
    const step = rawStep as {
      type?: string;
      content?: Array<{
        type?: string;
        annotations?: Array<{type?: string; url?: string; title?: string; name?: string}>;
      }>;
    };
    if (step?.type === 'model_output') {
      for (const block of step.content ?? []) {
        if (block?.type === 'text') {
          for (const ann of block.annotations ?? []) {
            if ((ann?.type === 'url_citation' || ann?.type === 'place_citation') && ann.url) {
              if (!byUrl.has(ann.url)) {
                byUrl.set(ann.url, {
                  url: ann.url,
                  title: ann.title || ann.name || undefined,
                });
              }
            }
          }
        }
      }
    }
  }
  return Array.from(byUrl.values()).slice(0, 10);
}

function extractMapsPlaces(steps: unknown[] | undefined): GroundedMapPlace[] {
  const byUrl = new Map<string, GroundedMapPlace>();
  for (const rawStep of steps ?? []) {
    const step = rawStep as {
      type?: string;
      result?: Array<{
        places?: Array<{name?: string; url?: string; review_snippets?: unknown[]}>;
      }>;
      content?: Array<{
        type?: string;
        annotations?: Array<{
          type?: string;
          url?: string;
          title?: string;
          name?: string;
          review_snippets?: unknown[];
        }>;
      }>;
    };

    if (step?.type === 'google_maps_result') {
      for (const res of step.result ?? []) {
        for (const place of res.places ?? []) {
          if (place?.url && !byUrl.has(place.url)) {
            const snippets = Array.isArray(place.review_snippets)
              ? place.review_snippets
                  .map((s) =>
                    typeof s === 'string'
                      ? s
                      : typeof (s as {text?: string})?.text === 'string'
                        ? (s as {text: string}).text
                        : ''
                  )
                  .filter(Boolean)
                  .slice(0, 2)
              : undefined;
            byUrl.set(place.url, {
              name: place.name || 'Google Maps Place',
              url: place.url,
              reviewSnippets: snippets && snippets.length > 0 ? snippets : undefined,
            });
          }
        }
      }
    } else if (step?.type === 'model_output') {
      for (const block of step.content ?? []) {
        if (block?.type === 'text') {
          for (const ann of block.annotations ?? []) {
            if (ann?.type === 'place_citation' && ann.url && !byUrl.has(ann.url)) {
              byUrl.set(ann.url, {
                name: ann.name || ann.title || 'Google Maps Place',
                url: ann.url,
              });
            } else if (ann?.type === 'url_citation' && ann.url && !byUrl.has(ann.url)) {
              byUrl.set(ann.url, {
                name: ann.title || 'Source',
                url: ann.url,
              });
            }
          }
        }
      }
    }
  }
  return Array.from(byUrl.values()).slice(0, 12);
}

const ASSISTANT_TOOLS = [
  {type: 'google_search' as const},
  {
    type: 'function' as const,
    name: 'decode_vin_and_check_recalls',
    description:
      'Decode a 17-character VIN using the live NHTSA vPIC database and check official NHTSA safety recalls by VIN or Make/Model/Year.',
    parameters: {
      type: 'object',
      properties: {
        vin: {
          type: 'string',
          description: '17-character Vehicle Identification Number (VIN), if provided.',
        },
        make: {type: 'string', description: 'Vehicle manufacturer make (e.g. BMW, Toyota, Volkswagen).'},
        model: {type: 'string', description: 'Vehicle model name (e.g. 328i, Camry, Passat).'},
        year: {type: 'integer', description: '4-digit model year (e.g. 2019).'},
      },
    },
  },
  {
    type: 'function' as const,
    name: 'search_parts_catalog',
    description:
      'Query the server VIN/OEM/TecDoc parts catalog adapter for a vehicle VIN and part query. Returns live licensed catalog data if configured, or honestly reports if TecDoc B2B API is not yet configured.',
    parameters: {
      type: 'object',
      properties: {
        vin: {type: 'string', description: '17-character VIN if available.'},
        query: {
          type: 'string',
          description: 'Part name, OEM part number, or SKU (e.g. front brake pads, 04465-33471).',
        },
      },
      required: ['query'],
    },
  },
  {
    type: 'function' as const,
    name: 'search_ukraine_service_centers',
    description:
      'Search real automotive repair service centers (СТО) in a Ukrainian city using Google Places (when configured) or live OpenStreetMap Ukraine data.',
    parameters: {
      type: 'object',
      properties: {
        city: {
          type: 'string',
          description: 'Ukrainian city name (e.g. Київ, Львів, Одеса, Дніпро, Харків).',
        },
        query: {
          type: 'string',
          description: 'Brand, specialization, or service keyword (e.g. BMW, Bosch, ходова, коробка передач).',
        },
      },
      required: ['city'],
    },
  },
];

async function executeAssistantFunctionCall(
  name: string,
  args: Record<string, unknown>,
  activeVehicle?: VehicleContext | null,
  defaultCity?: string
): Promise<{label: string; payload: unknown}> {
  if (name === 'decode_vin_and_check_recalls') {
    const vin = typeof args.vin === 'string' && args.vin.trim() ? args.vin.trim() : activeVehicle?.vin;
    const make = typeof args.make === 'string' && args.make.trim() ? args.make.trim() : activeVehicle?.make;
    const model =
      typeof args.model === 'string' && args.model.trim() ? args.model.trim() : activeVehicle?.model;
    const year =
      typeof args.year === 'number' || typeof args.year === 'string'
        ? args.year
        : activeVehicle?.year;

    const result = await lookupPartsAndVin({vin, make, model, year});
    const recalls =
      result.recalls.length > 0
        ? result.recalls
        : await fetchNhtsaRecalls({make, model, year});
    return {
      label: 'NHTSA vPIC & Recalls API',
      payload: {
        vinDecode: result.vinDecode,
        recallsCount: recalls.length,
        recalls: recalls.slice(0, 5),
        note: result.vinDecode
          ? 'Live NHTSA vPIC structural decode succeeded.'
          : 'No 17-char VIN match returned by NHTSA vPIC (common for EU-only VINs; use Google Search for European specs).',
      },
    };
  }

  if (name === 'search_parts_catalog') {
    const vin = typeof args.vin === 'string' && args.vin.trim() ? args.vin.trim() : activeVehicle?.vin;
    const query = typeof args.query === 'string' ? args.query : '';
    const result = await lookupPartsAndVin({
      vin,
      query,
      make: activeVehicle?.make,
      model: activeVehicle?.model,
      year: activeVehicle?.year,
    });
    return {
      label:
        result.catalogStatus === 'connected'
          ? 'Licensed TecDoc/OEM Catalog'
          : 'Parts Catalog Check (TecDoc Not Connected)',
      payload: {
        catalogStatus: result.catalogStatus,
        vinDecode: result.vinDecode,
        catalogResults: Array.isArray(result.catalogResults)
          ? result.catalogResults.slice(0, 10)
          : [],
        note: result.note,
        guidance:
          result.catalogStatus !== 'connected'
            ? 'Licensed TecDoc API is NOT connected. Use google_search to find real OEM part numbers, reputable aftermarket equivalents, and indicative Ukrainian prices (Exist.ua, Dok.ua, Avto.pro, Autodoc), and explicitly warn the user to verify exact fitment by 17-char VIN before ordering.'
            : undefined,
      },
    };
  }

  if (name === 'search_ukraine_service_centers') {
    const city =
      typeof args.city === 'string' && args.city.trim() ? args.city.trim() : defaultCity || 'Київ';
    const query = typeof args.query === 'string' ? args.query : '';
    const result = await searchNearbyServiceCenters({city, query});
    return {
      label:
        result.provider === 'google_places'
          ? 'Google Places Live (Ukraine)'
          : 'OpenStreetMap Live (Ukraine)',
      payload: {
        provider: result.provider,
        status: result.status,
        message: result.message,
        places: result.places.slice(0, 8),
      },
    };
  }

  return {
    label: name,
    payload: {error: `Unknown tool: ${name}`},
  };
}

export async function runCarAssistantChat(params: {
  message: string;
  language: SupportedLang;
  vehicle?: VehicleContext | null;
  userCity?: string;
  history?: ChatTurn[];
  attachments?: ChatAttachment[];
}): Promise<{reply: string; model: string; sources: GroundedSource[]; toolsUsed: string[]}> {
  const ai = getGeminiClient();
  const startedAt = Date.now();

  const systemInstruction = [
    `You are My Car AI — a real personal automotive manager and repair dispatcher in Ukraine acting EXCLUSIVELY in the vehicle owner's interest.`,
    `Always respond in ${LANG_LABEL[params.language] || LANG_LABEL.en}.`,
    `Active vehicle context: ${formatVehicleSummary(params.vehicle)}`,
    params.userCity ? `Owner city: ${params.userCity}` : null,
    `LIVE EXTERNAL TOOLS & SEARCH RULES (CRITICAL):`,
    `- You have LIVE Google Search (google_search) AND live server function tools:`,
    `  1. decode_vin_and_check_recalls — real NHTSA vPIC VIN decoder & official NHTSA Safety Recalls API.`,
    `  2. search_parts_catalog — checks licensed TecDoc/OEM catalog adapter (or reports honestly if TecDoc B2B API is not connected).`,
    `  3. search_ukraine_service_centers — searches real auto service centers (СТО) in Ukraine (Google Places / OpenStreetMap Live).`,
    `- ALWAYS invoke the relevant live tool(s) and/or google_search when the owner asks about: VIN/specs, OEM parts/equivalents/TecDoc, Ukrainian СТО/garages, OBD-II fault codes/TSBs/recalls, or repair & parts prices in Ukraine.`,
    `- When licensed TecDoc API is not connected, explicitly state that licensed TecDoc B2B API is not yet connected, then provide real indicative OEM numbers, reputable aftermarket equivalents (Bosch, ATE, Brembo, Sachs, Lemförder, Mann, Mahle, etc.), and indicative UAH prices found via live Google Search (e.g. Exist.ua, Dok.ua, Avto.pro, Autodoc) with a clear note to confirm exact fitment by 17-char VIN before buying.`,
    `- NEVER invent fake СТО names, fake addresses, fake phone numbers, fake ratings, or fake prices. Only present real data returned by tools or Google Search.`,
    `CORE SAFETY & ADVOCACY RULES:`,
    `1. SAFETY FIRST: If the user mentions dangerous symptoms (brake failure/spongy pedal, steering loss, smoke/fire smell, overheating, fuel leak, sudden power loss, flashing red oil/brake/engine warning), lead IMMEDIATELY with concrete safety advice (pull over safely, do not drive, call roadside assistance/tow truck).`,
    `2. HONEST DIAGNOSTICS: Never claim preliminary analysis or OBD-II lookup is a confirmed mechanical diagnosis. State likely causes, severity, clarifying questions, and exact checks a technician should perform.`,
    `3. OWNER ADVOCACY: Flag suspicious line items, duplicate labor, unclear parts pricing, or missing warranty terms when reviewing estimates.`,
    `4. NO FABRICATED OUTREACH: Never claim you already called a service center, booked an appointment, or sent Telegram/Viber/SMS messages unless actually sent via connected channels. Bookings, payments, and extra repairs always require explicit owner confirmation.`,
    `5. Keep responses crisp, structured, executive, and actionable.`,
  ]
    .filter(Boolean)
    .join('\n');

  const priorTurns = (params.history ?? []).slice(-10).map((turn) =>
    turn.role === 'user'
      ? {type: 'user_input' as const, content: [{type: 'text' as const, text: turn.text}]}
      : {type: 'model_output' as const, content: [{type: 'text' as const, text: turn.text}]}
  );

  const currentContent: Array<
    | {type: 'text'; text: string}
    | {type: 'image'; mime_type: string; data: string}
    | {type: 'document'; mime_type: string; data: string}
  > = [];

  for (const att of (params.attachments ?? []).slice(0, 3)) {
    if (att.mimeType.startsWith('image/')) {
      currentContent.push({
        type: 'image',
        mime_type: att.mimeType,
        data: att.base64Data,
      });
    } else if (att.mimeType === 'application/pdf') {
      currentContent.push({
        type: 'document',
        mime_type: att.mimeType,
        data: att.base64Data,
      });
    }
  }

  currentContent.push({type: 'text', text: params.message});

  const baseInputSteps = [
    ...priorTurns,
    {type: 'user_input' as const, content: currentContent},
  ];

  const toolsUsedSet = new Set<string>();
  const allSources = new Map<string, GroundedSource>();

  const collectMeta = (steps: unknown[] | undefined) => {
    for (const s of extractUrlCitations(steps)) {
      allSources.set(s.url, s);
    }
    for (const rawStep of steps ?? []) {
      const stepType = (rawStep as {type?: string})?.type || '';
      if (stepType.includes('google_search')) {
        toolsUsedSet.add('Google Search Live');
      }
    }
  };

  let conversationSteps: unknown[] = [...baseInputSteps];
  const firstTurn = await createInteractionFast(ai, {
    input: conversationSteps as InteractionCreateParams['input'],
    system_instruction: systemInstruction,
    tools: ASSISTANT_TOOLS,
    generation_config: {thinking_level: 'low'},
    store: false,
  });

  let activeModel = firstTurn.model;
  let lastInteraction = firstTurn.interaction;
  collectMeta(lastInteraction.steps as unknown[] | undefined);

  // Execute function calls in parallel (bounded to stay well within Vercel serverless timeout)
  const steps = (lastInteraction.steps ?? []) as Array<{
    type?: string;
    id?: string;
    name?: string;
    arguments?: Record<string, unknown>;
  }>;
  const functionCalls = steps.filter(
    (s): s is {type: 'function_call'; id: string; name: string; arguments?: Record<string, unknown>} =>
      s.type === 'function_call' && Boolean(s.id) && Boolean(s.name)
  );

  if (functionCalls.length > 0 && Date.now() - startedAt < 18_000) {
    const resultSteps = await Promise.all(
      functionCalls.slice(0, 4).map(async (call) => {
        try {
          const outcome = await executeAssistantFunctionCall(
            call.name,
            call.arguments || {},
            params.vehicle,
            params.userCity
          );
          toolsUsedSet.add(outcome.label);
          return {
            type: 'function_result' as const,
            call_id: call.id,
            name: call.name,
            result: JSON.stringify(outcome.payload),
          };
        } catch (err) {
          return {
            type: 'function_result' as const,
            call_id: call.id,
            name: call.name,
            result: JSON.stringify({error: (err as Error).message}),
          };
        }
      })
    );

    conversationSteps = [...conversationSteps, ...(lastInteraction.steps ?? []), ...resultSteps];
    const secondTurn = await createInteractionFast(ai, {
      preferredModel: activeModel,
      input: conversationSteps as InteractionCreateParams['input'],
      system_instruction: systemInstruction,
      tools: ASSISTANT_TOOLS,
      generation_config:
        activeModel === 'gemini-3.5-flash-lite'
          ? {thinking_level: 'minimal'}
          : {thinking_level: 'low'},
      store: false,
    });
    activeModel = secondTurn.model;
    lastInteraction = secondTurn.interaction;
    collectMeta(lastInteraction.steps as unknown[] | undefined);
  }

  if (allSources.size > 0) {
    toolsUsedSet.add('Google Search Live');
  }

  return {
    reply: lastInteraction.output_text?.trim() || '',
    model: activeModel,
    sources: Array.from(allSources.values()),
    toolsUsed: Array.from(toolsUsedSet),
  };
}

/**
 * Live Web Reference Search for OEM part numbers, equivalents & Ukrainian UAH prices
 * using Gemini Google Search grounding. Explicitly labeled as Live Web Search (not licensed TecDoc).
 */
export async function searchPartsViaWebGrounding(params: {
  vin?: string;
  vehicleSummary?: string;
  query: string;
  language: SupportedLang;
}): Promise<{summary: string; sources: GroundedSource[]; model: string}> {
  const ai = getGeminiClient();

  const prompt = [
    `Find real OEM part numbers, reputable aftermarket equivalents (Bosch, ATE, Brembo, Sachs, Lemförder, Mann, Mahle, KYB, TRW, etc.), and indicative current UAH prices in Ukraine (Exist.ua, Dok.ua, Avto.pro, Autodoc.ua, Inter Cars) for this request.`,
    `Respond in ${LANG_LABEL[params.language] || LANG_LABEL.uk}.`,
    params.vehicleSummary ? `Vehicle: ${params.vehicleSummary}` : null,
    params.vin ? `VIN: ${params.vin}` : null,
    `Part / OEM query: ${params.query}`,
    `Rules:`,
    `- Only cite real OEM numbers, brands, and price ranges found in live web search results.`,
    `- Clearly note that this is a Live Web Reference Search (NOT a licensed TecDoc B2B API) and exact fitment must be verified by 17-char VIN before purchasing.`,
    `- Present a clean, concise structured summary (OEM candidates, quality aftermarket equivalents, indicative UAH price range, compatibility notes).`,
  ]
    .filter(Boolean)
    .join('\n');

  const {interaction, model} = await createInteractionFast(ai, {
    input: prompt,
    system_instruction:
      'You are an automotive parts researcher for Ukrainian car owners. Use Google Search to locate real OEM references and indicative UAH prices. Never guarantee exact VIN fitment without a licensed TecDoc/OEM catalog.',
    tools: [{type: 'google_search'}],
    generation_config: {thinking_level: 'low'},
    store: false,
  });

  return {
    summary: interaction.output_text?.trim() || '',
    sources: extractUrlCitations(interaction.steps as unknown[] | undefined),
    model,
  };
}

/**
 * Live Google Maps Grounding search for real Ukrainian service centers (СТО).
 * Uses ONLY { type: 'google_maps' } (never combined with google_search or JSON response_format).
 */
export async function searchUkraineServicesViaMapsGrounding(params: {
  city: string;
  query?: string;
  lat?: number;
  lng?: number;
  language: SupportedLang;
}): Promise<{summary: string; places: GroundedMapPlace[]; model: string}> {
  const ai = getGeminiClient();

  const mapsTool: {type: 'google_maps'; latitude?: number; longitude?: number} = {
    type: 'google_maps',
  };
  if (
    typeof params.lat === 'number' &&
    typeof params.lng === 'number' &&
    !Number.isNaN(params.lat) &&
    !Number.isNaN(params.lng)
  ) {
    mapsTool.latitude = params.lat;
    mapsTool.longitude = params.lng;
  }

  const prompt = [
    `Find real automotive repair workshops / service centers (СТО) in ${params.city}, Ukraine.`,
    params.query ? `Focus / specialization / brand: ${params.query}` : null,
    `Respond concisely in ${LANG_LABEL[params.language] || LANG_LABEL.uk}.`,
    `List real service centers with their real street addresses, specializations, and what drivers note in reviews. Do not invent any phone numbers or ratings that are not in Google Maps.`,
  ]
    .filter(Boolean)
    .join('\n');

  const {interaction, model} = await createInteractionFast(ai, {
    input: prompt,
    system_instruction:
      'You are My Car AI Service Finder. Use Google Maps grounding to find real, currently operating automotive repair centers in Ukraine. Never fabricate addresses, phone numbers, or ratings.',
    tools: [mapsTool],
    generation_config: {thinking_level: 'low'},
    store: false,
  });

  return {
    summary: interaction.output_text?.trim() || '',
    places: extractMapsPlaces(interaction.steps as unknown[] | undefined),
    model,
  };
}

export interface DispatchAnalysisResult {
  structuredBrief: string;
  urgency: 'low' | 'medium' | 'high' | 'critical';
  safetyWarning: string;
  suspectedSystems: string[];
  clarifyingQuestions: string[];
  recommendedSpecializations: string[];
  outreachMessageDraft: string;
  diagnosticChecklist: string[];
}

function safeParseStructuredJson<T>(raw: string): T {
  const cleaned = raw
    .trim()
    .replace(/^```(?:json)?\s*/i, '')
    .replace(/\s*```$/i, '')
    .trim();
  return JSON.parse(cleaned || '{}') as T;
}

export async function analyzeDispatchRequest(params: {
  symptom: string;
  locationCity: string;
  preferredTime: string;
  language: SupportedLang;
  vehicle: VehicleContext;
}): Promise<DispatchAnalysisResult> {
  const ai = getGeminiClient();

  const prompt = [
    `Analyze this vehicle repair dispatch request in ${LANG_LABEL[params.language]}.`,
    `Vehicle: ${formatVehicleSummary(params.vehicle)}`,
    `Location: ${params.locationCity}`,
    `Preferred appointment window: ${params.preferredTime}`,
    `Owner's symptom description: ${params.symptom}`,
    `Return a structured JSON dispatch brief for Step 1 of My Car AI Repair Dispatcher.`,
    `Make sure outreachMessageDraft is a concise, polite, professional inquiry that My Car AI would send to service centers on the owner's behalf asking for diagnostic fee, preliminary repair estimate, parts availability, timeline, and warranty terms — without inventing any confirmed diagnosis.`,
  ].join('\n');

  const {interaction} = await createInteractionFast(ai, {
    input: prompt,
    system_instruction:
      'You are My Car AI Repair Dispatcher. Represent only the vehicle owner. Never present preliminary analysis as a confirmed diagnosis. Always check for safety hazards first.',
    generation_config: {thinking_level: 'low'},
    store: false,
    response_format: {
      type: 'text',
      mime_type: 'application/json',
      schema: {
        type: 'object',
        properties: {
          structuredBrief: {type: 'string'},
          urgency: {type: 'string', enum: ['low', 'medium', 'high', 'critical']},
          safetyWarning: {type: 'string'},
          suspectedSystems: {type: 'array', items: {type: 'string'}},
          clarifyingQuestions: {type: 'array', items: {type: 'string'}},
          recommendedSpecializations: {type: 'array', items: {type: 'string'}},
          outreachMessageDraft: {type: 'string'},
          diagnosticChecklist: {type: 'array', items: {type: 'string'}},
        },
        required: [
          'structuredBrief',
          'urgency',
          'safetyWarning',
          'suspectedSystems',
          'clarifyingQuestions',
          'recommendedSpecializations',
          'outreachMessageDraft',
          'diagnosticChecklist',
        ],
      },
    },
  });

  const raw = interaction.output_text?.trim() || '{}';
  return safeParseStructuredJson<DispatchAnalysisResult>(raw);
}

export interface QuoteComparisonAnalysis {
  summary: string;
  bestValueOption: string;
  bestWarrantyOption: string;
  fastestOption: string;
  keyDifferences: string[];
  questionsToClarify: string[];
  ownerReminder: string;
}

export async function compareRepairQuotes(params: {
  language: SupportedLang;
  vehicle: VehicleContext;
  symptom: string;
  quotes: Array<{
    serviceName: string;
    address: string;
    diagnosticsCost: number;
    estimatedRepairCost: number;
    partsCost: number;
    laborCost: number;
    currency: string;
    etaDays: string;
    warranty: string;
    partsType: string;
    source: string;
  }>;
}): Promise<QuoteComparisonAnalysis> {
  const ai = getGeminiClient();

  const prompt = [
    `Compare these automotive repair quotes objectively in ${LANG_LABEL[params.language]} for the owner.`,
    `Vehicle: ${formatVehicleSummary(params.vehicle)}`,
    `Issue: ${params.symptom}`,
    `Quotes JSON: ${JSON.stringify(params.quotes)}`,
    `Explain which offer is most cost-effective, which has stronger warranty coverage, which is fastest, what conditions differ, and what the owner should clarify before approving. NEVER make the final choice on behalf of the owner.`,
  ].join('\n');

  const {interaction} = await createInteractionFast(ai, {
    input: prompt,
    system_instruction:
      'You are an independent automotive cost analyst acting solely for the car owner. Compare offers transparently and remind the owner that the final decision is theirs.',
    generation_config: {thinking_level: 'low'},
    store: false,
    response_format: {
      type: 'text',
      mime_type: 'application/json',
      schema: {
        type: 'object',
        properties: {
          summary: {type: 'string'},
          bestValueOption: {type: 'string'},
          bestWarrantyOption: {type: 'string'},
          fastestOption: {type: 'string'},
          keyDifferences: {type: 'array', items: {type: 'string'}},
          questionsToClarify: {type: 'array', items: {type: 'string'}},
          ownerReminder: {type: 'string'},
        },
        required: [
          'summary',
          'bestValueOption',
          'bestWarrantyOption',
          'fastestOption',
          'keyDifferences',
          'questionsToClarify',
          'ownerReminder',
        ],
      },
    },
  });

  const raw = interaction.output_text?.trim() || '{}';
  return safeParseStructuredJson<QuoteComparisonAnalysis>(raw);
}
