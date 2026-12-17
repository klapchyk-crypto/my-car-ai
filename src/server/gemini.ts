import {GoogleGenAI} from '@google/genai';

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

function getGeminiClient(): GoogleGenAI {
  const apiKey = process.env.GEMINI_API_KEY;
  if (!apiKey || apiKey === 'MY_GEMINI_API_KEY' || apiKey.trim().length < 10) {
    const err = new Error('GEMINI_API_KEY is not configured on the server.');
    (err as Error & {code?: string}).code = 'MISSING_API_KEY';
    throw err;
  }
  return new GoogleGenAI({
    apiKey,
    httpOptions: {headers: {'User-Agent': 'aistudio-build'}},
  });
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

export async function runCarAssistantChat(params: {
  message: string;
  language: SupportedLang;
  vehicle?: VehicleContext | null;
  history?: ChatTurn[];
  attachments?: ChatAttachment[];
}): Promise<{reply: string; model: string}> {
  const ai = getGeminiClient();
  const model = 'gemini-4-hydrogen';

  const systemInstruction = [
    `You are My Car AI — a personal automotive manager and repair dispatcher acting EXCLUSIVELY in the vehicle owner's interest (never on behalf of any service center).`,
    `Always respond in ${LANG_LABEL[params.language] || LANG_LABEL.en}.`,
    `Active vehicle context: ${formatVehicleSummary(params.vehicle)}`,
    `Core rules:`,
    `1. SAFETY FIRST: If the user mentions dangerous symptoms (brake failure/spongy pedal, steering loss, smoke/fire smell, overheating, fuel leak, sudden power loss, flashing red oil/brake/engine warning), lead IMMEDIATELY with concrete safety advice (pull over safely, do not drive, call roadside assistance/tow truck).`,
    `2. HONEST DIAGNOSTICS: Never claim a preliminary symptom analysis is a confirmed mechanical diagnosis. Clearly explain likely causes, severity, and what a technician should inspect physically.`,
    `3. OWNER ADVOCACY: When reviewing estimates or quotes, flag suspicious line items, duplicate labor, unclear parts pricing, or missing warranty terms. Give exact questions the owner should ask.`,
    `4. NO FABRICATION: Never claim you already called a service center, booked an appointment, or received live quotes unless the user explicitly confirmed an action through a connected channel. Remind the owner that bookings, payments, and extra repairs always require their explicit confirmation.`,
    `5. Keep responses crisp, structured, executive, and actionable (concise paragraphs or short bullet points, no filler).`,
  ].join('\n');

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

  const input =
    priorTurns.length > 0
      ? [...priorTurns, {type: 'user_input' as const, content: currentContent}]
      : currentContent;

  const interaction = await ai.interactions.create({
    model,
    input,
    system_instruction: systemInstruction,
    generation_config: {thinking_level: 'low'},
    store: false,
  });

  return {
    reply: interaction.output_text?.trim() || '',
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

export async function analyzeDispatchRequest(params: {
  symptom: string;
  locationCity: string;
  preferredTime: string;
  language: SupportedLang;
  vehicle: VehicleContext;
}): Promise<DispatchAnalysisResult> {
  const ai = getGeminiClient();
  const model = 'gemini-4-hydrogen';

  const prompt = [
    `Analyze this vehicle repair dispatch request in ${LANG_LABEL[params.language]}.`,
    `Vehicle: ${formatVehicleSummary(params.vehicle)}`,
    `Location: ${params.locationCity}`,
    `Preferred appointment window: ${params.preferredTime}`,
    `Owner's symptom description: ${params.symptom}`,
    `Return a structured JSON dispatch brief for Step 1 of My Car AI Repair Dispatcher.`,
    `Make sure outreachMessageDraft is a concise, polite, professional inquiry that My Car AI would send to service centers on the owner's behalf asking for diagnostic fee, preliminary repair estimate, parts availability, timeline, and warranty terms — without inventing any confirmed diagnosis.`,
  ].join('\n');

  const interaction = await ai.interactions.create({
    model,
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
  return JSON.parse(raw) as DispatchAnalysisResult;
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
  const model = 'gemini-4-hydrogen';

  const prompt = [
    `Compare these automotive repair quotes objectively in ${LANG_LABEL[params.language]} for the owner.`,
    `Vehicle: ${formatVehicleSummary(params.vehicle)}`,
    `Issue: ${params.symptom}`,
    `Quotes JSON: ${JSON.stringify(params.quotes)}`,
    `Explain which offer is most cost-effective, which has stronger warranty coverage, which is fastest, what conditions differ, and what the owner should clarify before approving. NEVER make the final choice on behalf of the owner.`,
  ].join('\n');

  const interaction = await ai.interactions.create({
    model,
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
  return JSON.parse(raw) as QuoteComparisonAnalysis;
}
