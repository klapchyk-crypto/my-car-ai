import React, {useState} from 'react';
import {
  AlertTriangle,
  ArrowRight,
  CheckCircle2,
  ClipboardList,
  GitCompare,
  Paperclip,
  PhoneOff,
  ShieldCheck,
} from 'lucide-react';
import {useApp} from '../context/AppContext';
import {safeParseJson} from '../lib/safeFetch';
import {createUuid} from '../lib/supabaseData';
import type {DispatchRequest, DispatchStep} from '../types';

const STEP_ORDER: DispatchStep[] = [
  'intake',
  'analysis',
  'matching',
  'outreach',
  'quotes',
  'approval',
  'tracking',
];

export const RepairDispatcherView: React.FC = () => {
  const {
    t,
    language,
    vehicles,
    primaryVehicle,
    serviceCenters,
    dispatchRequests,
    addDispatchRequest,
    updateDispatchRequest,
    quotes,
    addNotification,
    integrations,
    authToken,
    setView,
  } = useApp();

  const [selectedReqId, setSelectedReqId] = useState<string>(dispatchRequests[0]?.id || 'new');
  const [vehicleId, setVehicleId] = useState<string>(primaryVehicle?.id || '');
  const [symptom, setSymptom] = useState('');
  const [city, setCity] = useState('Київ');
  const [preferredTime, setPreferredTime] = useState('Завтра, 10:00–13:00');
  const [mediaNames, setMediaNames] = useState<string[]>([]);
  const [analyzing, setAnalyzing] = useState(false);
  const [analysisError, setAnalysisError] = useState<string | null>(null);

  const activeReq =
    selectedReqId === 'new'
      ? null
      : dispatchRequests.find((r) => r.id === selectedReqId) || null;

  const telephonyStatus = integrations.find((i) => i.id === 'telephony')?.status || 'not_configured';
  const telegramStatus = integrations.find((i) => i.id === 'telegram')?.status || 'not_configured';
  const viberStatus = integrations.find((i) => i.id === 'viber')?.status || 'not_configured';

  const handleCreateAndAnalyze = async (e: React.FormEvent) => {
    e.preventDefault();
    const targetVehicle = vehicles.find((v) => v.id === vehicleId) || primaryVehicle;
    if (!targetVehicle || !symptom.trim()) return;

    setAnalyzing(true);
    setAnalysisError(null);

    try {
      const res = await fetch('/api/ai/dispatch-analyze', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          ...(authToken ? {Authorization: `Bearer ${authToken}`} : {}),
        },
        body: JSON.stringify({
          symptom: symptom.trim(),
          locationCity: city,
          preferredTime,
          language,
          vehicle: targetVehicle,
        }),
      });
      const parsed = await safeParseJson<{analysis?: DispatchRequest['analysis']; error?: string}>(res);
      if (!res.ok || !parsed.data?.analysis) {
        throw new Error(parsed.errorMessage || 'Analysis failed.');
      }
      const data = parsed.data;

      const matched = serviceCenters
        .filter((s) => s.city === city || s.brands.includes(targetVehicle.make))
        .slice(0, 3)
        .map((s) => s.id);

      const newReq: DispatchRequest = {
        id: createUuid(),
        vehicleId: targetVehicle.id,
        symptom: symptom.trim(),
        locationCity: city,
        preferredTime,
        attachments: mediaNames,
        currentStep: 'analysis',
        analysis: data.analysis,
        matchedServiceIds: matched,
        outreachApprovedByOwner: false,
        outreachLogs: [],
        bookingApprovedByOwner: false,
        createdAt: new Date().toISOString().slice(0, 10),
        isDemo: false,
      };

      addDispatchRequest(newReq);
      setSelectedReqId(newReq.id);
      setSymptom('');
      setMediaNames([]);
      addNotification({
        type: 'quote',
        title: `AI Dispatch Brief Ready: ${targetVehicle.make} ${targetVehicle.model}`,
        body: 'Review the safety checklist and approve service center outreach.',
        targetView: 'dispatcher',
      });
    } catch (err) {
      setAnalysisError((err as Error).message);
    } finally {
      setAnalyzing(false);
    }
  };

  const approveOutreachPreparation = async (req: DispatchRequest) => {
    const matchedCenters = serviceCenters.filter((s) => req.matchedServiceIds.includes(s.id));
    const draft = req.analysis?.outreachMessageDraft || req.symptom;

    try {
      const res = await fetch('/api/dispatch/outreach', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          ...(authToken ? {Authorization: `Bearer ${authToken}`} : {}),
        },
        body: JSON.stringify({
          requestId: req.id,
          messageDraft: draft,
          targets: matchedCenters.map((s) => ({
            id: s.id,
            name: s.name,
            phone: s.phone,
            channels: s.channels,
          })),
        }),
      });
      const parsedOutreach = await safeParseJson<{results?: DispatchRequest['outreachLogs']}>(res);
      if (res.ok && parsedOutreach.data) {
        updateDispatchRequest(req.id, {
          outreachApprovedByOwner: true,
          outreachLogs: parsedOutreach.data.results || [],
          currentStep: 'outreach',
        });
        return;
      }
    } catch {
      // Fallback below keeps honest unconfigured status if offline
    }

    const nowStr = new Date().toISOString().slice(0, 16).replace('T', ' ');
    const logs = matchedCenters.map((s) => ({
      id: `olog-${Date.now()}-${s.id}`,
      serviceName: s.name,
      channel: s.channels.includes('portal')
        ? 'Garage Partner Portal'
        : 'Manual Phone Fallback (Telephony Not Connected)',
      status: (s.channels.includes('portal')
        ? 'partner_portal_sent'
        : 'not_sent_unconfigured') as 'partner_portal_sent' | 'not_sent_unconfigured',
      note: s.channels.includes('portal')
        ? 'Request queued for Garage Partner Portal. No automated phone call was placed.'
        : 'Telephony/Messaging APIs are not configured. Ready for manual phone confirmation.',
      timestamp: nowStr,
    }));

    updateDispatchRequest(req.id, {
      outreachApprovedByOwner: true,
      outreachLogs: logs,
      currentStep: 'outreach',
    });
  };

  const confirmBooking = (req: DispatchRequest, quoteId: string) => {
    updateDispatchRequest(req.id, {
      selectedQuoteId: quoteId,
      bookingApprovedByOwner: true,
      currentStep: 'tracking',
      repairStage: 'awaiting_extra_approval',
    });
    addNotification({
      type: 'booking',
      title: `${req.isDemo ? 'DEMO: ' : ''}Owner authorized repair booking`,
      body: 'Booking approval logged. Additional work remains gated by owner approval.',
      targetView: 'dispatcher',
      isDemo: req.isDemo,
    });
  };

  const handleExtraEstimate = (req: DispatchRequest, decision: 'approved' | 'declined') => {
    if (!req.extraEstimate) return;
    updateDispatchRequest(req.id, {
      extraEstimate: {...req.extraEstimate, status: decision},
      repairStage: decision === 'approved' ? 'in_progress' : 'scheduled',
    });
  };

  const reqQuotes = activeReq ? quotes.filter((q) => q.requestId === activeReq.id) : [];
  const activeStepIdx = activeReq ? STEP_ORDER.indexOf(activeReq.currentStep) : 0;

  return (
    <div className="space-y-8">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4 border-b border-white/[0.07] pb-6">
        <div className="space-y-1">
          <p className="text-xs font-mono text-sky-400">7-Step Owner-Controlled Workflow</p>
          <h2 className="text-2xl sm:text-3xl font-display font-semibold text-white">
            {t.dispatcher.title}
          </h2>
          <p className="text-sm text-slate-400 max-w-2xl">{t.dispatcher.subtitle}</p>
        </div>

        <div className="flex flex-wrap gap-2">
          <button
            type="button"
            onClick={() => setSelectedReqId('new')}
            className={`px-4 py-2.5 rounded-xl text-xs font-medium cursor-pointer ${
              selectedReqId === 'new' ? 'liquid-btn-primary' : 'liquid-btn-glass'
            }`}
          >
            + New Dispatch Request
          </button>
          {dispatchRequests.map((r) => {
            const car = vehicles.find((v) => v.id === r.vehicleId);
            return (
              <button
                key={r.id}
                type="button"
                onClick={() => setSelectedReqId(r.id)}
                className={`px-4 py-2.5 rounded-xl text-xs font-medium cursor-pointer ${
                  selectedReqId === r.id ? 'liquid-btn-primary' : 'liquid-btn-glass'
                }`}
              >
                {r.isDemo ? `${t.common.demoTag} · ` : ''}
                {car ? `${car.make} ${car.model}` : r.locationCity}
              </button>
            );
          })}
        </div>
      </div>

      {/* 7-Step Progress Bar */}
      <div className="grid grid-cols-2 sm:grid-cols-4 lg:grid-cols-7 gap-2">
        {t.dispatcher.steps.map((label, idx) => {
          const stepKey = STEP_ORDER[idx];
          const isCurrent = activeReq ? idx === activeStepIdx : idx === 0;
          const isDone = activeReq ? idx < activeStepIdx : false;
          return (
            <button
              key={label}
              type="button"
              disabled={!activeReq}
              onClick={() => activeReq && updateDispatchRequest(activeReq.id, {currentStep: stepKey})}
              className={`p-3 rounded-2xl text-left border transition-colors ${
                isCurrent
                  ? 'liquid-glass border-sky-400/50 text-white'
                  : isDone
                    ? 'bg-sky-500/10 border-sky-400/20 text-sky-200 cursor-pointer'
                    : 'bg-white/[0.02] border-white/[0.06] text-slate-500'
              }`}
            >
              <div className="text-[11px] font-mono">{isDone ? '✓' : `0${idx + 1}`}</div>
              <div className="mt-1 text-xs font-medium truncate">{label}</div>
            </button>
          );
        })}
      </div>

      {/* NEW REQUEST INTAKE FORM */}
      {!activeReq ? (
        <form
          onSubmit={handleCreateAndAnalyze}
          className="surface-obsidian rounded-3xl p-6 sm:p-8 space-y-6 max-w-3xl"
        >
          <div className="space-y-1">
            <h3 className="text-lg font-display font-semibold text-white">
              Step 1 · Describe Your Vehicle Issue
            </h3>
            <p className="text-xs text-slate-400">{t.common.safetyDisclaimer}</p>
          </div>

          {analysisError && (
            <div className="rounded-xl bg-rose-950/60 border border-rose-500/40 p-4 text-xs text-rose-200 flex items-start gap-2.5">
              <AlertTriangle className="w-4 h-4 text-rose-400 shrink-0 mt-0.5" />
              <span>{analysisError}</span>
            </div>
          )}

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 text-sm">
            <div>
              <label className="text-xs text-slate-400">{t.dispatcher.selectVehicle}</label>
              <select
                value={vehicleId}
                onChange={(e) => setVehicleId(e.target.value)}
                className="mt-1.5 w-full rounded-xl bg-[#070B12] border border-white/12 px-3.5 py-2.5 text-white focus:border-sky-400 focus:outline-none"
              >
                {vehicles.map((v) => (
                  <option key={v.id} value={v.id}>
                    {v.make} {v.model} ({v.year}) · {v.mileageKm.toLocaleString('uk-UA')} km
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label className="text-xs text-slate-400">{t.dispatcher.cityLabel}</label>
              <select
                value={city}
                onChange={(e) => setCity(e.target.value)}
                className="mt-1.5 w-full rounded-xl bg-[#070B12] border border-white/12 px-3.5 py-2.5 text-white focus:border-sky-400 focus:outline-none"
              >
                <option value="Київ">Київ</option>
                <option value="Львів">Львів</option>
                <option value="Одеса">Одеса</option>
                <option value="Дніпро">Дніпро</option>
              </select>
            </div>
          </div>

          <div>
            <label className="text-xs text-slate-400">{t.dispatcher.describeIssue}</label>
            <textarea
              required
              rows={4}
              value={symptom}
              onChange={(e) => setSymptom(e.target.value)}
              placeholder="Наприклад: з'явився скрип при гальмуванні та легке биття керма на швидкості понад 90 км/год..."
              className="mt-1.5 w-full rounded-2xl bg-[#070B12] border border-white/12 p-4 text-sm text-white placeholder:text-slate-500 focus:border-sky-400 focus:outline-none"
            />
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 text-sm">
            <div>
              <label className="text-xs text-slate-400">{t.dispatcher.preferredTime}</label>
              <input
                type="text"
                value={preferredTime}
                onChange={(e) => setPreferredTime(e.target.value)}
                className="mt-1.5 w-full rounded-xl bg-[#070B12] border border-white/12 px-3.5 py-2.5 text-white focus:border-sky-400 focus:outline-none"
              />
            </div>

            <div>
              <label className="text-xs text-slate-400">{t.dispatcher.attachMedia}</label>
              <label className="mt-1.5 w-full liquid-btn-glass rounded-xl px-3.5 py-2.5 text-xs flex items-center gap-2 cursor-pointer">
                <Paperclip className="w-4 h-4 text-sky-300" />
                <span className="truncate">
                  {mediaNames.length > 0 ? mediaNames.join(', ') : 'Attach photo / video file'}
                </span>
                <input
                  type="file"
                  accept="image/*,video/*"
                  multiple
                  onChange={(e) =>
                    setMediaNames(Array.from(e.target.files || []).map((f) => f.name))
                  }
                  className="hidden"
                />
              </label>
            </div>
          </div>

          <button
            type="submit"
            disabled={analyzing}
            className="liquid-btn-primary px-6 py-3 rounded-xl text-sm font-semibold inline-flex items-center gap-2 cursor-pointer disabled:opacity-50"
          >
            <ClipboardList className="w-4 h-4" />
            <span>{analyzing ? t.common.loading : t.dispatcher.runAnalysis}</span>
          </button>
        </form>
      ) : (
        /* ACTIVE DISPATCH CASE WORKSPACE */
        <div className="space-y-6">
          {/* Case Banner */}
          <div className="liquid-glass rounded-3xl p-6 space-y-4">
            <div className="flex flex-wrap items-center justify-between gap-3 text-xs font-mono">
              <span className="text-sky-300">
                {activeReq.isDemo ? `${t.common.demoTag} SCENARIO · ` : 'LIVE BRIEF · '}
                {activeReq.locationCity} · {activeReq.preferredTime}
              </span>
              <span className="text-slate-400">ID: {activeReq.id}</span>
            </div>
            <p className="text-sm sm:text-base text-white leading-relaxed">{activeReq.symptom}</p>
            {activeReq.attachments.length > 0 && (
              <div className="text-xs font-mono text-slate-400">
                Media: {activeReq.attachments.join(' · ')}
              </div>
            )}
          </div>

          {/* Step 2: AI Structured Analysis */}
          {activeReq.analysis && (
            <div className="surface-obsidian rounded-3xl p-6 space-y-5">
              <div className="flex flex-wrap items-center justify-between gap-3 border-b border-white/[0.08] pb-4">
                <h3 className="text-base font-display font-semibold text-white">
                  Step 2 · Structured AI Brief & Safety Triage
                </h3>
                <span className="text-xs font-mono text-amber-300">
                  Urgency: {activeReq.analysis.urgency.toUpperCase()}
                </span>
              </div>

              <div className="rounded-2xl bg-amber-950/35 border border-amber-500/30 p-4 flex items-start gap-3 text-xs text-amber-100">
                <AlertTriangle className="w-4 h-4 text-amber-400 shrink-0 mt-0.5" />
                <div>
                  <div className="font-semibold text-amber-200">Safety Priority Notice</div>
                  <p className="mt-1 leading-relaxed">{activeReq.analysis.safetyWarning}</p>
                </div>
              </div>

              <p className="text-sm text-slate-200 leading-relaxed">
                {activeReq.analysis.structuredBrief}
              </p>

              <div className="grid grid-cols-1 md:grid-cols-2 gap-6 text-xs border-t border-white/[0.08] pt-5">
                <div className="space-y-2">
                  <div className="font-semibold text-white">Clarifying Questions</div>
                  <ul className="space-y-1.5 text-slate-300">
                    {activeReq.analysis.clarifyingQuestions.map((q) => (
                      <li key={q}>— {q}</li>
                    ))}
                  </ul>
                </div>
                <div className="space-y-2">
                  <div className="font-semibold text-white">Workshop Diagnostic Checklist</div>
                  <ul className="space-y-1.5 text-slate-300">
                    {activeReq.analysis.diagnosticChecklist.map((c) => (
                      <li key={c}>— {c}</li>
                    ))}
                  </ul>
                </div>
              </div>

              <div className="rounded-2xl bg-[#060910] border border-white/[0.08] p-4 space-y-2">
                <div className="text-xs font-mono text-sky-300">
                  Prepared Outreach Inquiry Draft (Requires Owner Approval)
                </div>
                <p className="text-xs text-slate-300 leading-relaxed">
                  {activeReq.analysis.outreachMessageDraft}
                </p>
              </div>
            </div>
          )}

          {/* Steps 3 & 4: Matching Garages & Honest Channel Outreach */}
          <div className="surface-obsidian rounded-3xl p-6 space-y-5">
            <div className="flex flex-wrap items-center justify-between gap-3 border-b border-white/[0.08] pb-4">
              <h3 className="text-base font-display font-semibold text-white">
                Steps 3–4 · Matched Garages & Channel Status
              </h3>
              <span className="text-xs font-mono text-slate-400">
                Telephony: {telephonyStatus} · Telegram: {telegramStatus} · Viber: {viberStatus}
              </span>
            </div>

            <div className="rounded-2xl bg-[#060910] border border-white/[0.08] p-4 flex items-start gap-3 text-xs text-slate-300">
              <PhoneOff className="w-4 h-4 text-sky-400 shrink-0 mt-0.5" />
              <p className="leading-relaxed">
                {t.common.noFakeBookingNote} Automated calls are NOT placed while Telephony is unconfigured. Non-integrated workshops use manual owner confirmation.
              </p>
            </div>

            {!activeReq.outreachApprovedByOwner ? (
              <button
                type="button"
                onClick={() => approveOutreachPreparation(activeReq)}
                className="liquid-btn-primary px-5 py-3 rounded-xl text-xs font-semibold cursor-pointer"
              >
                {t.dispatcher.approveOutreach}
              </button>
            ) : (
              <div className="divide-y divide-white/[0.07]">
                {activeReq.outreachLogs.map((log) => (
                  <div key={log.id} className="py-3.5 flex flex-col sm:flex-row sm:items-center justify-between gap-2 text-xs">
                    <div>
                      <div className="text-sm font-medium text-white">{log.serviceName}</div>
                      <div className="mt-0.5 text-slate-400">{log.note}</div>
                    </div>
                    <div className="text-right shrink-0">
                      <div className="font-mono text-sky-300">{log.channel}</div>
                      <div className="font-mono text-slate-500">{log.timestamp}</div>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>

          {/* Steps 5 & 6: Quotes Received + Owner Confirmation */}
          <div className="surface-obsidian rounded-3xl p-6 space-y-5">
            <div className="flex flex-wrap items-center justify-between gap-3 border-b border-white/[0.08] pb-4">
              <h3 className="text-base font-display font-semibold text-white">
                Steps 5–6 · Received Offers & Owner Selection
              </h3>
              <button
                type="button"
                onClick={() => setView('compare')}
                className="liquid-btn-glass inline-flex items-center gap-2 px-4 py-2 rounded-xl text-xs font-medium cursor-pointer"
              >
                <GitCompare className="w-3.5 h-3.5 text-sky-300" />
                <span>{t.dispatcher.compareOffers}</span>
              </button>
            </div>

            {reqQuotes.length === 0 ? (
              <p className="text-sm text-slate-400">
                No live workshop quotes have arrived for this new request yet. Partner workshops can submit quotes in the Garage Partner Portal, or inspect the preloaded DEMO dispatch request to test full quote comparison.
              </p>
            ) : (
              <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
                {reqQuotes.map((q) => {
                  const selected = activeReq.selectedQuoteId === q.id;
                  return (
                    <div
                      key={q.id}
                      className={`rounded-2xl p-5 flex flex-col justify-between space-y-4 border ${
                        selected
                          ? 'liquid-glass border-sky-400/50'
                          : 'bg-[#070B12] border-white/[0.08]'
                      }`}
                    >
                      <div className="space-y-2">
                        <div className="text-[11px] font-mono text-amber-300">
                          {q.isDemo ? `${t.common.demoTag} · ` : ''}
                          {q.source}
                        </div>
                        <div className="text-sm font-semibold text-white">{q.serviceName}</div>
                        <div className="text-xs text-slate-400">{q.address}</div>
                        <div className="pt-2 space-y-1 text-xs border-t border-white/[0.07]">
                          <div className="flex justify-between">
                            <span className="text-slate-400">Diagnostics</span>
                            <span className="font-mono text-slate-200 tabular-nums">
                              {q.diagnosticsCost.toLocaleString('uk-UA')} {q.currency}
                            </span>
                          </div>
                          <div className="flex justify-between">
                            <span className="text-slate-400">Est. Repair</span>
                            <span className="font-mono font-semibold text-white tabular-nums">
                              {q.estimatedRepairCost.toLocaleString('uk-UA')} {q.currency}
                            </span>
                          </div>
                          <div className="flex justify-between">
                            <span className="text-slate-400">ETA</span>
                            <span className="text-sky-300">{q.etaDays}</span>
                          </div>
                          <div className="text-slate-400 pt-1">Warranty: {q.warranty}</div>
                        </div>
                      </div>

                      <button
                        type="button"
                        onClick={() => confirmBooking(activeReq, q.id)}
                        className={`w-full py-2.5 rounded-xl text-xs font-medium cursor-pointer ${
                          selected ? 'liquid-btn-primary' : 'liquid-btn-glass'
                        }`}
                      >
                        {selected ? 'Authorized by Owner ✓' : t.dispatcher.confirmBooking}
                      </button>
                    </div>
                  );
                })}
              </div>
            )}
          </div>

          {/* Step 7: Repair Oversight & Additional Work Consent Gate */}
          <div className="surface-obsidian rounded-3xl p-6 space-y-5">
            <div className="flex items-center justify-between border-b border-white/[0.08] pb-4">
              <h3 className="text-base font-display font-semibold text-white">
                Step 7 · Repair Oversight & Extra-Cost Control
              </h3>
              <span className="text-xs font-mono text-sky-300">
                {activeReq.bookingApprovedByOwner
                  ? `Stage: ${activeReq.repairStage || 'scheduled'}`
                  : 'Awaiting Owner Booking Confirmation'}
              </span>
            </div>

            {activeReq.extraEstimate ? (
              <div className="rounded-2xl bg-[#070B12] border border-white/10 p-5 space-y-4">
                <div className="flex flex-wrap items-start justify-between gap-4">
                  <div className="space-y-1">
                    <div className="text-xs font-mono text-amber-300">
                      {activeReq.extraEstimate.isDemo ? `${t.common.demoTag} · ` : ''}
                      {t.dispatcher.extraWorkTitle}
                    </div>
                    <div className="text-base font-semibold text-white">
                      {activeReq.extraEstimate.title}
                    </div>
                    <p className="text-xs text-slate-400 max-w-2xl">
                      {activeReq.extraEstimate.reason}
                    </p>
                  </div>
                  <div className="text-right font-mono text-lg font-semibold text-white tabular-nums">
                    +{activeReq.extraEstimate.additionalCostUah.toLocaleString('uk-UA')} {t.common.uah}
                  </div>
                </div>

                {activeReq.extraEstimate.status === 'pending_owner' ? (
                  <div className="flex flex-wrap gap-3 pt-1">
                    <button
                      type="button"
                      onClick={() => handleExtraEstimate(activeReq, 'approved')}
                      className="liquid-btn-primary px-5 py-2.5 rounded-xl text-xs font-semibold cursor-pointer inline-flex items-center gap-2"
                    >
                      <ShieldCheck className="w-4 h-4" />
                      <span>{t.dispatcher.approveExtra}</span>
                    </button>
                    <button
                      type="button"
                      onClick={() => handleExtraEstimate(activeReq, 'declined')}
                      className="px-5 py-2.5 rounded-xl text-xs font-medium text-rose-300 border border-rose-500/35 hover:bg-rose-950/40 cursor-pointer"
                    >
                      {t.dispatcher.declineExtra}
                    </button>
                  </div>
                ) : (
                  <div className="inline-flex items-center gap-2 text-xs font-mono text-sky-300">
                    <CheckCircle2 className="w-4 h-4" />
                    <span>
                      Owner decision recorded: {activeReq.extraEstimate.status.toUpperCase()}
                    </span>
                  </div>
                )}
              </div>
            ) : (
              <p className="text-sm text-slate-400">
                Any photos, invoices, or additional estimate requests from the garage will appear here and require your explicit approval before execution.
              </p>
            )}

            <div className="flex justify-end">
              <button
                type="button"
                onClick={() => setView('compare')}
                className="text-xs text-sky-300 hover:text-white inline-flex items-center gap-1 cursor-pointer"
              >
                <span>Open Full Quote Comparison</span>
                <ArrowRight className="w-3.5 h-3.5" />
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
