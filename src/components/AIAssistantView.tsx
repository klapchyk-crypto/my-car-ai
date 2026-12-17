import React, {useEffect, useRef, useState} from 'react';
import {
  AlertTriangle,
  ExternalLink,
  Mic,
  MicOff,
  Paperclip,
  Plus,
  Send,
  Volume2,
  VolumeX,
  X,
} from 'lucide-react';
import {useApp} from '../context/AppContext';
import {safeParseJson} from '../lib/safeFetch';
import {createUuid} from '../lib/supabaseData';
import type {ChatMessage} from '../types';
import {AICoreOrb, type AICoreState} from './AICoreOrb';

interface PendingAttachment {
  fileName: string;
  mimeType: string;
  base64Data: string;
}

interface SpeechRecognitionLike {
  lang: string;
  interimResults: boolean;
  onresult: ((ev: {results: ArrayLike<ArrayLike<{transcript: string}>>}) => void) | null;
  onend: (() => void) | null;
  onerror: (() => void) | null;
  start: () => void;
  stop: () => void;
}

export const AIAssistantView: React.FC = () => {
  const {
    t,
    language,
    user,
    vehicles,
    primaryVehicle,
    expenses,
    conversations,
    setConversations,
    authToken,
    pendingAiPrompt,
    setPendingAiPrompt,
    setView,
  } = useApp();

  const [selectedVehicleId, setSelectedVehicleId] = useState(primaryVehicle?.id || '');
  const [activeConvId, setActiveConvId] = useState(conversations[0]?.id || '');
  const [input, setInput] = useState('');
  const [coreState, setCoreState] = useState<AICoreState>('idle');
  const [voiceOutput, setVoiceOutput] = useState(false);
  const [attachments, setAttachments] = useState<PendingAttachment[]>([]);
  const [voiceNote, setVoiceNote] = useState<string | null>(null);
  const recognitionRef = useRef<SpeechRecognitionLike | null>(null);
  const endRef = useRef<HTMLDivElement | null>(null);

  const activeVehicle =
    vehicles.find((v) => v.id === selectedVehicleId) || primaryVehicle || null;
  const activeConversation =
    conversations.find((c) => c.id === activeConvId) || conversations[0];

  useEffect(() => {
    endRef.current?.scrollIntoView({behavior: 'smooth'});
  }, [activeConversation?.messages.length, coreState]);

  useEffect(() => {
    if (pendingAiPrompt) {
      const promptToSend = pendingAiPrompt;
      setPendingAiPrompt(null);
      void sendMessage(promptToSend);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [pendingAiPrompt]);

  const createNewConversation = () => {
    const newId = createUuid();
    setConversations((prev) => [
      {
        id: newId,
        vehicleId: activeVehicle?.id || '',
        title: t.ai.newChat,
        updatedAt: 'Now',
        messages: [
          {
            id: `msg-${Date.now()}`,
            role: 'assistant',
            text: activeVehicle
              ? `${t.ai.title} · ${activeVehicle.make} ${activeVehicle.model} (${activeVehicle.mileageKm.toLocaleString('uk-UA')} ${t.common.km}). ${t.common.safetyDisclaimer}`
              : t.common.safetyDisclaimer,
            timestamp: new Date().toTimeString().slice(0, 5),
          },
        ],
      },
      ...prev,
    ]);
    setActiveConvId(newId);
  };

  const handleFileChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const files = Array.from(e.target.files || []).slice(0, 3);
    for (const file of files) {
      const reader = new FileReader();
      reader.onload = () => {
        if (typeof reader.result === 'string') {
          const commaIdx = reader.result.indexOf(',');
          const base64Data = commaIdx >= 0 ? reader.result.slice(commaIdx + 1) : reader.result;
          setAttachments((prev) => [
            ...prev.slice(0, 2),
            {
              fileName: file.name,
              mimeType: file.type || 'application/octet-stream',
              base64Data,
            },
          ]);
        }
      };
      reader.readAsDataURL(file);
    }
    e.target.value = '';
  };

  const toggleVoiceInput = () => {
    setVoiceNote(null);
    if (coreState === 'listening' && recognitionRef.current) {
      recognitionRef.current.stop();
      setCoreState('idle');
      return;
    }

    const w = window as unknown as {
      SpeechRecognition?: new () => SpeechRecognitionLike;
      webkitSpeechRecognition?: new () => SpeechRecognitionLike;
    };
    const SR = w.SpeechRecognition || w.webkitSpeechRecognition;
    if (!SR) {
      setVoiceNote('Browser voice recognition is unavailable in this browser. Type your question instead.');
      return;
    }

    const rec = new SR();
    rec.lang =
      language === 'uk' ? 'uk-UA' : language === 'ru' ? 'ru-RU' : language === 'de' ? 'de-DE' : 'en-US';
    rec.interimResults = false;
    rec.onresult = (event) => {
      const transcript = event.results[0]?.[0]?.transcript || '';
      if (transcript) {
        setInput((prev) => (prev ? `${prev} ${transcript}` : transcript));
      }
    };
    rec.onerror = () => {
      setCoreState('idle');
      setVoiceNote('Microphone access was blocked or unavailable.');
    };
    rec.onend = () => {
      setCoreState('idle');
    };
    recognitionRef.current = rec;
    setCoreState('listening');
    rec.start();
  };

  const speakText = (text: string) => {
    if (!voiceOutput || typeof window === 'undefined' || !('speechSynthesis' in window)) return;
    window.speechSynthesis.cancel();
    const utter = new SpeechSynthesisUtterance(text.slice(0, 600));
    utter.lang =
      language === 'uk' ? 'uk-UA' : language === 'ru' ? 'ru-RU' : language === 'de' ? 'de-DE' : 'en-US';
    utter.onstart = () => setCoreState('responding');
    utter.onend = () => setCoreState('idle');
    window.speechSynthesis.speak(utter);
  };

  const sendMessage = async (overrideText?: string) => {
    const text = (overrideText ?? input).trim();
    if (!text && attachments.length === 0) return;

    const targetConvId = activeConversation?.id || createUuid();
    const nowTime = new Date().toTimeString().slice(0, 5);
    const userMsg: ChatMessage = {
      id: `msg-u-${Date.now()}`,
      role: 'user',
      text: text || `Attached: ${attachments.map((a) => a.fileName).join(', ')}`,
      timestamp: nowTime,
      attachments: attachments.map((a) => ({name: a.fileName, type: a.mimeType})),
    };

    const currentHistory = (activeConversation?.messages || []).map((m) => ({
      role: m.role,
      text: m.text,
    }));

    setConversations((prev) => {
      const exists = prev.some((c) => c.id === targetConvId);
      if (!exists) {
        return [
          {
            id: targetConvId,
            vehicleId: activeVehicle?.id || '',
            title: text.slice(0, 48) || t.ai.newChat,
            updatedAt: nowTime,
            messages: [userMsg],
          },
          ...prev,
        ];
      }
      return prev.map((c) =>
        c.id === targetConvId
          ? {
              ...c,
              title: c.messages.length <= 1 ? text.slice(0, 48) || c.title : c.title,
              updatedAt: nowTime,
              messages: [...c.messages, userMsg],
            }
          : c
      );
    });
    setActiveConvId(targetConvId);
    setInput('');
    const outgoingAttachments = [...attachments];
    setAttachments([]);
    setCoreState('processing');

    try {
      const recentHistory = expenses
        .filter((e) => activeVehicle && e.vehicleId === activeVehicle.id)
        .slice(0, 5)
        .map((e) => `${e.date}: ${e.workType} (${e.costUah} UAH)`);

      const res = await fetch('/api/ai/chat', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          ...(authToken ? {Authorization: `Bearer ${authToken}`} : {}),
        },
        body: JSON.stringify({
          message: userMsg.text,
          language,
          userCity: user?.city,
          vehicle: activeVehicle
            ? {
                make: activeVehicle.make,
                model: activeVehicle.model,
                year: activeVehicle.year,
                trim: activeVehicle.trim,
                engineType: activeVehicle.engineType,
                engineVolume: activeVehicle.engineVolume,
                powerHp: activeVehicle.powerHp,
                fuelType: activeVehicle.fuelType,
                transmission: activeVehicle.transmission,
                mileageKm: activeVehicle.mileageKm,
                vin: activeVehicle.vin,
                recentHistory,
              }
            : null,
          history: currentHistory,
          attachments: outgoingAttachments,
        }),
      });

      const parsed = await safeParseJson<{
        reply?: string;
        sources?: Array<{title?: string; url: string}>;
        toolsUsed?: string[];
        error?: string;
      }>(res);
      if (!res.ok || !parsed.data) {
        throw new Error(parsed.errorMessage || 'Gemini AI service returned an error.');
      }
      const data = parsed.data;

      const aiMsg: ChatMessage = {
        id: `msg-a-${Date.now()}`,
        role: 'assistant',
        text: data.reply || 'No response received.',
        timestamp: new Date().toTimeString().slice(0, 5),
        sources: Array.isArray(data.sources) ? data.sources : undefined,
        toolsUsed: Array.isArray(data.toolsUsed) ? data.toolsUsed : undefined,
      };

      setConversations((prev) =>
        prev.map((c) =>
          c.id === targetConvId
            ? {...c, updatedAt: aiMsg.timestamp, messages: [...c.messages, aiMsg]}
            : c
        )
      );
      if (voiceOutput) {
        speakText(aiMsg.text);
      } else {
        setCoreState('idle');
      }
    } catch (err) {
      const errMsg: ChatMessage = {
        id: `msg-err-${Date.now()}`,
        role: 'assistant',
        text: (err as Error).message,
        timestamp: new Date().toTimeString().slice(0, 5),
        error: true,
      };
      setConversations((prev) =>
        prev.map((c) =>
          c.id === targetConvId
            ? {...c, messages: [...c.messages, errMsg]}
            : c
        )
      );
      setCoreState('idle');
    }
  };

  const stateLabel =
    coreState === 'listening'
      ? t.ai.listening
      : coreState === 'processing'
        ? t.ai.processing
        : coreState === 'responding'
          ? t.ai.responding
          : t.ai.ready;

  return (
    <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
      {/* Left Column: AI Core Spatial Panel + Conversation History */}
      <div className="lg:col-span-4 space-y-5">
        <div className="liquid-glass rounded-3xl p-6 space-y-6">
          <div className="flex items-center justify-between gap-2">
            <div>
              <h2 className="text-base font-display font-semibold text-white">{t.ai.title}</h2>
              <p className="text-xs text-slate-400">Gemini Server Core</p>
            </div>
            <button
              type="button"
              onClick={() => setVoiceOutput((v) => !v)}
              className="liquid-btn-glass p-2.5 rounded-xl cursor-pointer"
              aria-label={t.ai.speakToggle}
              title={t.ai.speakToggle}
            >
              {voiceOutput ? (
                <Volume2 className="w-4 h-4 text-sky-300" />
              ) : (
                <VolumeX className="w-4 h-4 text-slate-400" />
              )}
            </button>
          </div>

          <div className="py-2">
            <AICoreOrb state={coreState} size="lg" label={stateLabel} />
          </div>

          <div className="space-y-2 border-t border-white/[0.08] pt-4">
            <label className="text-xs text-slate-400">Active Vehicle Context</label>
            <select
              value={activeVehicle?.id || ''}
              onChange={(e) => setSelectedVehicleId(e.target.value)}
              className="w-full rounded-xl bg-[#070B12] border border-white/12 px-3 py-2.5 text-xs text-white focus:border-sky-400 focus:outline-none"
            >
              {vehicles.map((v) => (
                <option key={v.id} value={v.id}>
                  {v.make} {v.model} ({v.year}) · {v.mileageKm.toLocaleString('uk-UA')} km
                </option>
              ))}
            </select>
            <p className="text-[11px] text-slate-500 leading-relaxed pt-1">
              {t.common.safetyDisclaimer}
            </p>
          </div>
        </div>

        {/* Conversation History */}
        <div className="surface-obsidian rounded-3xl p-5 space-y-3">
          <div className="flex items-center justify-between">
            <span className="text-xs font-semibold text-slate-300">{t.ai.historyTitle}</span>
            <button
              type="button"
              onClick={createNewConversation}
              className="inline-flex items-center gap-1 text-xs text-sky-300 hover:text-white cursor-pointer"
            >
              <Plus className="w-3.5 h-3.5" />
              <span>{t.ai.newChat}</span>
            </button>
          </div>
          <div className="space-y-1.5 max-h-56 overflow-y-auto">
            {conversations.map((c) => (
              <button
                key={c.id}
                type="button"
                onClick={() => setActiveConvId(c.id)}
                className={`w-full text-left px-3 py-2.5 rounded-xl text-xs transition-colors cursor-pointer ${
                  activeConversation?.id === c.id
                    ? 'bg-white/10 text-white'
                    : 'text-slate-400 hover:bg-white/[0.04] hover:text-slate-200'
                }`}
              >
                <div className="font-medium truncate">{c.title}</div>
                <div className="mt-0.5 text-[11px] text-slate-500 font-mono">{c.updatedAt}</div>
              </button>
            ))}
          </div>
        </div>
      </div>

      {/* Right Column: Conversational Intelligence Feed + Multimodal Composer */}
      <div className="lg:col-span-8 surface-obsidian rounded-3xl flex flex-col min-h-[620px] max-h-[78vh]">
        {/* Top Context Strip */}
        <div className="px-6 py-4 border-b border-white/[0.08] flex flex-wrap items-center justify-between gap-3">
          <div className="text-xs text-slate-300">
            {activeVehicle
              ? `${activeVehicle.make} ${activeVehicle.model} · ${activeVehicle.mileageKm.toLocaleString('uk-UA')} ${t.common.km}`
              : 'General Automotive Mode'}
          </div>
          <button
            type="button"
            onClick={() => setView('dispatcher')}
            className="text-xs font-medium text-sky-300 hover:text-white cursor-pointer"
          >
            Escalate to AI Repair Dispatcher →
          </button>
        </div>

        {/* Messages Area */}
        <div className="flex-1 overflow-y-auto p-5 sm:p-6 space-y-5">
          {(activeConversation?.messages || []).map((msg) => (
            <div
              key={msg.id}
              className={`flex ${msg.role === 'user' ? 'justify-end' : 'justify-start'}`}
            >
              <div
                className={`max-w-[88%] rounded-2xl px-4 py-3.5 text-sm leading-relaxed whitespace-pre-wrap ${
                  msg.error
                    ? 'bg-rose-950/60 border border-rose-500/40 text-rose-100'
                    : msg.role === 'user'
                      ? 'bg-sky-500/20 border border-sky-400/35 text-white'
                      : 'bg-[#0F1521] border border-white/[0.08] text-slate-200'
                }`}
              >
                {msg.error && (
                  <div className="flex items-center gap-2 text-xs font-semibold text-rose-300 mb-1.5">
                    <AlertTriangle className="w-3.5 h-3.5" />
                    <span>Gemini API Status</span>
                  </div>
                )}
                {msg.attachments && msg.attachments.length > 0 && (
                  <div className="mb-2 text-xs font-mono text-sky-300">
                    Attachments: {msg.attachments.map((a) => a.name).join(' · ')}
                  </div>
                )}
                <div>{msg.text}</div>
                {msg.toolsUsed && msg.toolsUsed.length > 0 && (
                  <div className="mt-3 pt-2.5 border-t border-white/[0.08] text-[11px] font-mono text-sky-300">
                    Live sources queried: {msg.toolsUsed.join(' · ')}
                  </div>
                )}
                {msg.sources && msg.sources.length > 0 && (
                  <div className="mt-2 space-y-1">
                    {msg.sources.slice(0, 6).map((src) => (
                      <a
                        key={src.url}
                        href={src.url}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="flex items-center gap-1.5 text-[11px] text-sky-300 hover:text-white truncate"
                      >
                        <ExternalLink className="w-3 h-3 shrink-0" />
                        <span className="truncate">{src.title || src.url}</span>
                      </a>
                    ))}
                  </div>
                )}
                <div className="mt-2 text-[10px] font-mono text-slate-500 text-right">
                  {msg.timestamp}
                </div>
              </div>
            </div>
          ))}

          {coreState === 'processing' && (
            <div className="flex justify-start">
              <div className="rounded-2xl px-4 py-3 bg-[#0F1521] border border-sky-400/25 text-xs text-sky-200 font-mono">
                {t.ai.processing}
              </div>
            </div>
          )}
          <div ref={endRef} />
        </div>

        {/* Suggested Prompts */}
        <div className="px-5 pt-2 pb-1 flex flex-wrap gap-x-4 gap-y-1.5 border-t border-white/[0.06]">
          {t.ai.prompts.map((prompt) => (
            <button
              key={prompt}
              type="button"
              onClick={() => void sendMessage(prompt)}
              className="text-xs text-slate-400 hover:text-sky-300 transition-colors cursor-pointer text-left py-1"
            >
              {prompt}
            </button>
          ))}
        </div>

        {/* Composer */}
        <div className="p-4 sm:p-5 border-t border-white/[0.08] space-y-3">
          {voiceNote && <p className="text-xs text-amber-300">{voiceNote}</p>}

          {attachments.length > 0 && (
            <div className="flex flex-wrap gap-2">
              {attachments.map((att, idx) => (
                <div
                  key={`${att.fileName}-${idx}`}
                  className="inline-flex items-center gap-2 rounded-lg bg-white/[0.06] px-2.5 py-1 text-xs text-slate-200"
                >
                  <span className="truncate max-w-[180px]">{att.fileName}</span>
                  <button
                    type="button"
                    onClick={() => setAttachments((prev) => prev.filter((_, i) => i !== idx))}
                    className="text-slate-400 hover:text-white cursor-pointer"
                  >
                    <X className="w-3 h-3" />
                  </button>
                </div>
              ))}
            </div>
          )}

          <form
            onSubmit={(e) => {
              e.preventDefault();
              void sendMessage();
            }}
            className="flex items-center gap-2 rounded-2xl bg-[#05080F] border border-white/12 p-2 focus-within:border-sky-400/50"
          >
            <label
              className="min-h-[40px] min-w-[40px] flex items-center justify-center rounded-xl text-slate-400 hover:text-white hover:bg-white/[0.06] cursor-pointer"
              title={t.ai.attachFile}
            >
              <Paperclip className="w-4 h-4" />
              <input
                type="file"
                accept="image/*,application/pdf"
                multiple
                onChange={handleFileChange}
                className="hidden"
              />
            </label>

            <button
              type="button"
              onClick={toggleVoiceInput}
              className={`min-h-[40px] min-w-[40px] flex items-center justify-center rounded-xl transition-colors cursor-pointer ${
                coreState === 'listening'
                  ? 'bg-sky-500/30 text-sky-200'
                  : 'text-slate-400 hover:text-white hover:bg-white/[0.06]'
              }`}
              aria-label={coreState === 'listening' ? t.ai.voiceStop : t.ai.voiceStart}
            >
              {coreState === 'listening' ? (
                <MicOff className="w-4 h-4" />
              ) : (
                <Mic className="w-4 h-4" />
              )}
            </button>

            <input
              type="text"
              value={input}
              onChange={(e) => setInput(e.target.value)}
              placeholder={t.ai.placeholder}
              className="flex-1 bg-transparent px-2 py-2 text-sm text-white placeholder:text-slate-500 focus:outline-none min-w-0"
            />

            <button
              type="submit"
              disabled={coreState === 'processing'}
              className="liquid-btn-primary px-4 py-2.5 rounded-xl text-xs font-semibold inline-flex items-center gap-1.5 cursor-pointer disabled:opacity-50"
            >
              <Send className="w-3.5 h-3.5" />
              <span className="hidden sm:inline">{t.ai.send}</span>
            </button>
          </form>
        </div>
      </div>
    </div>
  );
};
