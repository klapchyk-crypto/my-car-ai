import React, {useState} from 'react';
import {AlertTriangle, CheckCircle2, Sparkles} from 'lucide-react';
import {useApp} from '../context/AppContext';
import {safeParseJson} from '../lib/safeFetch';

interface AIComparisonResult {
  summary: string;
  bestValueOption: string;
  bestWarrantyOption: string;
  fastestOption: string;
  keyDifferences: string[];
  questionsToClarify: string[];
  ownerReminder: string;
}

export const CompareQuotesView: React.FC = () => {
  const {
    t,
    language,
    dispatchRequests,
    quotes,
    vehicles,
    updateDispatchRequest,
    authToken,
    setView,
  } = useApp();

  const [selectedReqId, setSelectedReqId] = useState(dispatchRequests[0]?.id || '');
  const [aiAnalysis, setAiAnalysis] = useState<AIComparisonResult | null>(null);
  const [loadingAi, setLoadingAi] = useState(false);
  const [aiError, setAiError] = useState<string | null>(null);

  const activeReq = dispatchRequests.find((r) => r.id === selectedReqId) || dispatchRequests[0];
  const reqQuotes = quotes.filter((q) => activeReq && q.requestId === activeReq.id);
  const car = vehicles.find((v) => activeReq && v.id === activeReq.vehicleId);

  const runAiComparison = async () => {
    if (!activeReq || !car || reqQuotes.length < 2) return;
    setLoadingAi(true);
    setAiError(null);
    try {
      const res = await fetch('/api/ai/compare-quotes', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          ...(authToken ? {Authorization: `Bearer ${authToken}`} : {}),
        },
        body: JSON.stringify({
          language,
          vehicle: car,
          symptom: activeReq.symptom,
          quotes: reqQuotes,
        }),
      });
      const parsed = await safeParseJson<{comparison?: AIComparisonResult; error?: string}>(res);
      if (!res.ok || !parsed.data?.comparison) {
        throw new Error(parsed.errorMessage || 'AI comparison failed.');
      }
      setAiAnalysis(parsed.data.comparison);
    } catch (err) {
      setAiError((err as Error).message);
    } finally {
      setLoadingAi(false);
    }
  };

  const lowestCost = reqQuotes.length > 0 ? Math.min(...reqQuotes.map((q) => q.estimatedRepairCost)) : 0;

  return (
    <div className="space-y-8">
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4 border-b border-white/[0.07] pb-6">
        <div className="space-y-1">
          <p className="text-xs font-mono text-sky-400">Owner-Side Quote Intelligence</p>
          <h2 className="text-2xl sm:text-3xl font-display font-semibold text-white">
            {t.nav.compare}
          </h2>
          <p className="text-sm text-slate-400">
            Transparent side-by-side comparison. My Car AI explains differences — you always make the final decision.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-3">
          {dispatchRequests.length > 1 && (
            <select
              value={activeReq?.id || ''}
              onChange={(e) => {
                setSelectedReqId(e.target.value);
                setAiAnalysis(null);
              }}
              className="rounded-xl bg-[#090C12] border border-white/12 px-3.5 py-2.5 text-xs text-white"
            >
              {dispatchRequests.map((r) => (
                <option key={r.id} value={r.id}>
                  {r.isDemo ? 'DEMO · ' : ''}{r.locationCity} ({r.createdAt})
                </option>
              ))}
            </select>
          )}
          <button
            type="button"
            disabled={loadingAi || reqQuotes.length < 2}
            onClick={() => void runAiComparison()}
            className="liquid-btn-primary inline-flex items-center gap-2 px-5 py-2.5 rounded-xl text-xs font-semibold cursor-pointer disabled:opacity-50"
          >
            <Sparkles className="w-4 h-4" />
            <span>{loadingAi ? t.common.loading : 'Run Gemini Quote Analysis'}</span>
          </button>
        </div>
      </div>

      {/* Gemini Quote Analysis Panel */}
      {aiError && (
        <div className="rounded-2xl bg-rose-950/60 border border-rose-500/40 p-4 text-xs text-rose-200 flex items-start gap-2.5">
          <AlertTriangle className="w-4 h-4 text-rose-400 shrink-0 mt-0.5" />
          <span>{aiError}</span>
        </div>
      )}

      {aiAnalysis && (
        <div className="liquid-glass rounded-3xl p-6 sm:p-7 space-y-5">
          <div className="flex items-center justify-between border-b border-white/[0.08] pb-3">
            <span className="text-sm font-semibold text-white">Gemini Independent Quote Analysis</span>
            <span className="text-xs font-mono text-sky-300">Decision remains with owner</span>
          </div>
          <p className="text-sm text-slate-200 leading-relaxed">{aiAnalysis.summary}</p>
          <div className="grid grid-cols-1 md:grid-cols-3 gap-4 text-xs border-y border-white/[0.08] py-4">
            <div>
              <div className="text-slate-400">Best Overall Value</div>
              <div className="mt-1 text-white font-medium">{aiAnalysis.bestValueOption}</div>
            </div>
            <div>
              <div className="text-slate-400">Strongest Warranty</div>
              <div className="mt-1 text-white font-medium">{aiAnalysis.bestWarrantyOption}</div>
            </div>
            <div>
              <div className="text-slate-400">Fastest Turnaround</div>
              <div className="mt-1 text-white font-medium">{aiAnalysis.fastestOption}</div>
            </div>
          </div>
          <div className="grid grid-cols-1 md:grid-cols-2 gap-6 text-xs">
            <div className="space-y-1.5">
              <div className="font-semibold text-white">Key Condition Differences</div>
              {aiAnalysis.keyDifferences.map((d) => (
                <div key={d} className="text-slate-300">— {d}</div>
              ))}
            </div>
            <div className="space-y-1.5">
              <div className="font-semibold text-white">Clarify Before Approving</div>
              {aiAnalysis.questionsToClarify.map((q) => (
                <div key={q} className="text-slate-300">— {q}</div>
              ))}
            </div>
          </div>
          <p className="text-xs font-mono text-sky-300">{aiAnalysis.ownerReminder}</p>
        </div>
      )}

      {/* Side-by-Side Tabular Matrix */}
      {reqQuotes.length === 0 ? (
        <div className="surface-obsidian rounded-3xl p-10 text-center space-y-3">
          <p className="text-sm text-slate-400">No quotes available for this request yet.</p>
          <button
            type="button"
            onClick={() => setView('dispatcher')}
            className="liquid-btn-glass px-5 py-2.5 rounded-xl text-xs font-medium cursor-pointer"
          >
            Back to AI Repair Dispatcher
          </button>
        </div>
      ) : (
        <div className="surface-obsidian rounded-3xl overflow-hidden">
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse min-w-[760px]">
              <thead>
                <tr className="border-b border-white/[0.08] bg-white/[0.02] text-xs text-slate-400">
                  <th className="p-4 font-medium w-44">Criteria</th>
                  {reqQuotes.map((q) => (
                    <th key={q.id} className="p-4 font-semibold text-white">
                      <div className="text-[11px] font-mono text-amber-300">
                        {q.isDemo ? t.common.demoTag : 'PARTNER'}
                      </div>
                      <div className="mt-1 text-sm">{q.serviceName}</div>
                      <div className="mt-0.5 text-xs font-normal text-slate-400">{q.address}</div>
                    </th>
                  ))}
                </tr>
              </thead>
              <tbody className="divide-y divide-white/[0.06] text-sm">
                <tr>
                  <td className="p-4 text-xs text-slate-400">Specialization</td>
                  {reqQuotes.map((q) => (
                    <td key={q.id} className="p-4 text-slate-200">{q.specialization}</td>
                  ))}
                </tr>
                <tr>
                  <td className="p-4 text-xs text-slate-400">Diagnostics Fee</td>
                  {reqQuotes.map((q) => (
                    <td key={q.id} className="p-4 font-mono tabular-nums text-slate-200">
                      {q.diagnosticsCost.toLocaleString('uk-UA')} {q.currency}
                    </td>
                  ))}
                </tr>
                <tr>
                  <td className="p-4 text-xs text-slate-400">Parts Cost</td>
                  {reqQuotes.map((q) => (
                    <td key={q.id} className="p-4 font-mono tabular-nums text-slate-200">
                      {q.partsCost.toLocaleString('uk-UA')} {q.currency}
                    </td>
                  ))}
                </tr>
                <tr>
                  <td className="p-4 text-xs text-slate-400">Labor Cost</td>
                  {reqQuotes.map((q) => (
                    <td key={q.id} className="p-4 font-mono tabular-nums text-slate-200">
                      {q.laborCost.toLocaleString('uk-UA')} {q.currency}
                    </td>
                  ))}
                </tr>
                <tr className="bg-white/[0.02]">
                  <td className="p-4 text-xs font-semibold text-white">Est. Total Repair</td>
                  {reqQuotes.map((q) => (
                    <td key={q.id} className="p-4 font-mono font-semibold tabular-nums text-white">
                      {q.estimatedRepairCost.toLocaleString('uk-UA')} {q.currency}
                      {q.estimatedRepairCost === lowestCost && (
                        <span className="block text-[11px] font-normal text-sky-300 mt-0.5">
                          Lowest Preliminary Estimate
                        </span>
                      )}
                    </td>
                  ))}
                </tr>
                <tr>
                  <td className="p-4 text-xs text-slate-400">Turnaround Time</td>
                  {reqQuotes.map((q) => (
                    <td key={q.id} className="p-4 text-slate-200">{q.etaDays}</td>
                  ))}
                </tr>
                <tr>
                  <td className="p-4 text-xs text-slate-400">Warranty</td>
                  {reqQuotes.map((q) => (
                    <td key={q.id} className="p-4 text-slate-200">{q.warranty}</td>
                  ))}
                </tr>
                <tr>
                  <td className="p-4 text-xs text-slate-400">Parts & Conditions</td>
                  {reqQuotes.map((q) => (
                    <td key={q.id} className="p-4 text-xs text-slate-300 leading-relaxed">
                      <div>{q.partsType}</div>
                      <div className="mt-1 text-slate-400">{q.conditions}</div>
                    </td>
                  ))}
                </tr>
                <tr>
                  <td className="p-4 text-xs text-slate-400">Source & Received</td>
                  {reqQuotes.map((q) => (
                    <td key={q.id} className="p-4 text-xs font-mono text-slate-400">
                      <div>{q.source}</div>
                      <div className="mt-0.5">{q.receivedAt}</div>
                    </td>
                  ))}
                </tr>
                <tr>
                  <td className="p-4 text-xs text-slate-400">Owner Decision</td>
                  {reqQuotes.map((q) => {
                    const isSelected = activeReq?.selectedQuoteId === q.id;
                    return (
                      <td key={q.id} className="p-4">
                        <button
                          type="button"
                          onClick={() => {
                            if (!activeReq) return;
                            updateDispatchRequest(activeReq.id, {
                              selectedQuoteId: q.id,
                              currentStep: 'approval',
                            });
                            setView('dispatcher');
                          }}
                          className={`w-full py-2.5 px-4 rounded-xl text-xs font-medium cursor-pointer inline-flex items-center justify-center gap-1.5 ${
                            isSelected ? 'liquid-btn-primary' : 'liquid-btn-glass'
                          }`}
                        >
                          {isSelected && <CheckCircle2 className="w-3.5 h-3.5" />}
                          <span>{isSelected ? 'Selected' : 'Select & Approve'}</span>
                        </button>
                      </td>
                    );
                  })}
                </tr>
              </tbody>
            </table>
          </div>
        </div>
      )}
    </div>
  );
};
