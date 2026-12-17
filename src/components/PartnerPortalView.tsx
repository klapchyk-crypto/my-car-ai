import React, {useState} from 'react';
import {Building2, CheckCircle2, Send} from 'lucide-react';
import {useApp} from '../context/AppContext';

export const PartnerPortalView: React.FC = () => {
  const {
    t,
    dispatchRequests,
    vehicles,
    addQuote,
    updateDispatchRequest,
    submitPartnerApplication,
    partnerApplications,
    addNotification,
    setView,
  } = useApp();

  const [tab, setTab] = useState<'requests' | 'register'>('requests');

  // Partner registration state
  const [shopName, setShopName] = useState('');
  const [city, setCity] = useState('Київ');
  const [address, setAddress] = useState('');
  const [phone, setPhone] = useState('');
  const [email, setEmail] = useState('');
  const [specs, setSpecs] = useState('Підвіска, Гальмівна система, Діагностика');
  const [brands, setBrands] = useState('Mercedes-Benz, BMW, Audi, Lexus');
  const [regSubmitted, setRegSubmitted] = useState(false);

  // Quote submission state
  const [activeReqId, setActiveReqId] = useState(dispatchRequests[0]?.id || '');
  const selectedReqId =
    activeReqId && dispatchRequests.some((r) => r.id === activeReqId)
      ? activeReqId
      : dispatchRequests[0]?.id || '';
  const [partnerSenderName, setPartnerSenderName] = useState('Kyiv Precision Partner Garage');
  const [diagCost, setDiagCost] = useState(1000);
  const [partsCost, setPartsCost] = useState(12500);
  const [laborCost, setLaborCost] = useState(4500);
  const [etaDays, setEtaDays] = useState('1 робочий день');
  const [warranty, setWarranty] = useState('12 міс. / 20 000 км');
  const [conditions, setConditions] = useState('Фотозвіт кожного етапу, погодження будь-яких допробіт.');
  const [quoteSent, setQuoteSent] = useState(false);

  const handleRegister = (e: React.FormEvent) => {
    e.preventDefault();
    if (!shopName.trim() || !address.trim()) return;
    submitPartnerApplication({
      name: shopName.trim(),
      city,
      address: address.trim(),
      phone: phone.trim(),
      email: email.trim(),
      specializations: specs.split(',').map((s) => s.trim()).filter(Boolean),
      brands: brands.split(',').map((b) => b.trim()).filter(Boolean),
    });
    setRegSubmitted(true);
    setShopName('');
    setAddress('');
  };

  const handleSubmitQuote = (e: React.FormEvent) => {
    e.preventDefault();
    if (!selectedReqId) return;
    addQuote({
      requestId: selectedReqId,
      serviceCenterId: 'partner-live',
      serviceName: partnerSenderName.trim() || 'Partner Garage',
      address: `${city} · Partner Portal`,
      contactPhone: phone || '+380 (Partner Verified)',
      specialization: specs,
      diagnosticsCost: Number(diagCost) || 0,
      partsCost: Number(partsCost) || 0,
      laborCost: Number(laborCost) || 0,
      estimatedRepairCost: (Number(partsCost) || 0) + (Number(laborCost) || 0),
      currency: 'UAH',
      etaDays,
      warranty,
      partsType: 'Specified in partner estimate',
      conditions,
      source: 'Garage Partner Portal',
      receivedAt: new Date().toISOString().slice(0, 16).replace('T', ' '),
      isDemo: false,
    });
    updateDispatchRequest(selectedReqId, {currentStep: 'quotes'});
    addNotification({
      type: 'quote',
      title: `New Partner Quote: ${partnerSenderName}`,
      body: `Total estimate ${((Number(partsCost) || 0) + (Number(laborCost) || 0)).toLocaleString('uk-UA')} UAH ready for comparison.`,
      targetView: 'compare',
    });
    setQuoteSent(true);
    setTimeout(() => setQuoteSent(false), 4000);
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4 border-b border-white/[0.07] pb-6">
        <div className="space-y-1">
          <p className="text-xs font-mono text-sky-400">Business Portal · Admin Verification Required</p>
          <h2 className="text-2xl sm:text-3xl font-display font-semibold text-white">
            {t.nav.partner}
          </h2>
          <p className="text-sm text-slate-400">
            Receive structured owner briefs, submit transparent repair estimates, and update repair progress.
          </p>
        </div>

        <div className="flex gap-1 p-1 rounded-xl bg-white/[0.04] border border-white/[0.08] self-start">
          <button
            type="button"
            onClick={() => setTab('requests')}
            className={`px-4 py-2 rounded-lg text-xs font-medium cursor-pointer ${
              tab === 'requests' ? 'bg-white/15 text-white' : 'text-slate-400'
            }`}
          >
            Incoming Requests ({dispatchRequests.length})
          </button>
          <button
            type="button"
            onClick={() => setTab('register')}
            className={`px-4 py-2 rounded-lg text-xs font-medium cursor-pointer ${
              tab === 'register' ? 'bg-white/15 text-white' : 'text-slate-400'
            }`}
          >
            Partner Onboarding
          </button>
        </div>
      </div>

      {tab === 'requests' ? (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
          {/* Request List */}
          <div className="lg:col-span-5 space-y-3">
            {dispatchRequests.length === 0 ? (
              <div className="surface-obsidian rounded-2xl p-6 space-y-3 text-xs text-slate-400">
                <p className="text-sm font-semibold text-white">No incoming repair requests yet</p>
                <p>Create a structured request in Repair Dispatcher first, then submit partner quotes here.</p>
                <button
                  type="button"
                  onClick={() => setView('dispatcher')}
                  className="liquid-btn-primary px-4 py-2 rounded-xl text-xs font-semibold cursor-pointer"
                >
                  Open Repair Dispatcher
                </button>
              </div>
            ) : (
              dispatchRequests.map((req) => {
                const car = vehicles.find((v) => v.id === req.vehicleId);
                const active = selectedReqId === req.id;
              return (
                <button
                  key={req.id}
                  type="button"
                  onClick={() => setActiveReqId(req.id)}
                  className={`w-full text-left rounded-2xl p-5 border transition-colors cursor-pointer ${
                    active ? 'liquid-glass border-sky-400/50' : 'surface-obsidian hover:border-white/20'
                  }`}
                >
                  <div className="flex items-center justify-between text-xs font-mono text-slate-400">
                    <span className="text-sky-300">
                      {req.isDemo ? 'DEMO · ' : ''}{req.locationCity}
                    </span>
                    <span>{req.createdAt}</span>
                  </div>
                  <div className="mt-1.5 text-sm font-semibold text-white">
                    {car ? `${car.year} ${car.make} ${car.model}` : 'Vehicle Brief'}
                  </div>
                  <p className="mt-1.5 text-xs text-slate-400 line-clamp-2">{req.symptom}</p>
                  {req.bookingApprovedByOwner && (
                    <div className="mt-3 pt-2 border-t border-white/[0.08] flex items-center justify-between text-xs">
                      <span className="text-emerald-300 font-mono">Owner Booked</span>
                      <select
                        value={req.repairStage || 'scheduled'}
                        onClick={(e) => e.stopPropagation()}
                        onChange={(e) =>
                          updateDispatchRequest(req.id, {
                            repairStage: e.target.value as typeof req.repairStage,
                          })
                        }
                        className="rounded-lg bg-[#060910] border border-white/15 px-2 py-1 text-white"
                      >
                        <option value="scheduled">Scheduled</option>
                        <option value="diagnostics">Diagnostics</option>
                        <option value="in_progress">In Progress</option>
                        <option value="ready">Ready for Pickup</option>
                      </select>
                    </div>
                  )}
                </button>
              );
              })
            )}
          </div>

          {/* Submit Structured Quote Form */}
          <form
            onSubmit={handleSubmitQuote}
            className="lg:col-span-7 surface-obsidian rounded-3xl p-6 space-y-5 text-xs"
          >
            <div className="flex items-center justify-between border-b border-white/[0.08] pb-4">
              <h3 className="text-base font-display font-semibold text-white">
                Build & Send Structured Quote to Owner
              </h3>
              <Building2 className="w-4 h-4 text-sky-400" />
            </div>

            {quoteSent && (
              <div className="rounded-xl bg-emerald-950/50 border border-emerald-500/35 p-3 text-emerald-200 flex items-center gap-2">
                <CheckCircle2 className="w-4 h-4 shrink-0" />
                <span>Quote submitted! It is now visible in the Owner’s Compare Quotes matrix.</span>
              </div>
            )}

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div className="sm:col-span-2">
                <label className="text-slate-400">Garage Name</label>
                <input
                  required
                  value={partnerSenderName}
                  onChange={(e) => setPartnerSenderName(e.target.value)}
                  className="mt-1 w-full rounded-xl bg-[#060910] border border-white/12 px-3.5 py-2.5 text-sm text-white"
                />
              </div>
              <div>
                <label className="text-slate-400">Diagnostics Fee (UAH)</label>
                <input
                  type="number"
                  min={0}
                  value={diagCost}
                  onChange={(e) => setDiagCost(Number(e.target.value))}
                  className="mt-1 w-full rounded-xl bg-[#060910] border border-white/12 px-3.5 py-2.5 font-mono text-sm text-white"
                />
              </div>
              <div>
                <label className="text-slate-400">Parts Estimate (UAH)</label>
                <input
                  type="number"
                  min={0}
                  value={partsCost}
                  onChange={(e) => setPartsCost(Number(e.target.value))}
                  className="mt-1 w-full rounded-xl bg-[#060910] border border-white/12 px-3.5 py-2.5 font-mono text-sm text-white"
                />
              </div>
              <div>
                <label className="text-slate-400">Labor Estimate (UAH)</label>
                <input
                  type="number"
                  min={0}
                  value={laborCost}
                  onChange={(e) => setLaborCost(Number(e.target.value))}
                  className="mt-1 w-full rounded-xl bg-[#060910] border border-white/12 px-3.5 py-2.5 font-mono text-sm text-white"
                />
              </div>
              <div>
                <label className="text-slate-400">Turnaround ETA</label>
                <input
                  required
                  value={etaDays}
                  onChange={(e) => setEtaDays(e.target.value)}
                  className="mt-1 w-full rounded-xl bg-[#060910] border border-white/12 px-3.5 py-2.5 text-sm text-white"
                />
              </div>
              <div className="sm:col-span-2">
                <label className="text-slate-400">Warranty Terms</label>
                <input
                  required
                  value={warranty}
                  onChange={(e) => setWarranty(e.target.value)}
                  className="mt-1 w-full rounded-xl bg-[#060910] border border-white/12 px-3.5 py-2.5 text-sm text-white"
                />
              </div>
              <div className="sm:col-span-2">
                <label className="text-slate-400">Conditions & Notes</label>
                <textarea
                  rows={2}
                  value={conditions}
                  onChange={(e) => setConditions(e.target.value)}
                  className="mt-1 w-full rounded-xl bg-[#060910] border border-white/12 p-3 text-sm text-white"
                />
              </div>
            </div>

            <button
              type="submit"
              disabled={!selectedReqId}
              className="liquid-btn-primary inline-flex items-center gap-2 px-6 py-3 rounded-xl text-xs font-semibold cursor-pointer disabled:opacity-40"
            >
              <Send className="w-3.5 h-3.5" />
              <span>Publish Quote to Owner</span>
            </button>
          </form>
        </div>
      ) : (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
          <form
            onSubmit={handleRegister}
            className="lg:col-span-7 surface-obsidian rounded-3xl p-6 space-y-4 text-xs"
          >
            <h3 className="text-base font-display font-semibold text-white">
              Apply as a Verified Garage Partner
            </h3>
            <p className="text-slate-400">
              All partner applications require administrator verification before receiving verified partner status.
            </p>
            {regSubmitted && (
              <div className="rounded-xl bg-sky-950/50 border border-sky-400/35 p-3 text-sky-100">
                Application submitted to the Admin Approval Queue.
              </div>
            )}
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <input
                required
                value={shopName}
                onChange={(e) => setShopName(e.target.value)}
                placeholder="Service Center Name *"
                className="rounded-xl bg-[#060910] border border-white/12 px-3.5 py-2.5 text-white"
              />
              <input
                required
                value={city}
                onChange={(e) => setCity(e.target.value)}
                placeholder="City *"
                className="rounded-xl bg-[#060910] border border-white/12 px-3.5 py-2.5 text-white"
              />
              <input
                required
                value={address}
                onChange={(e) => setAddress(e.target.value)}
                placeholder="Street Address *"
                className="sm:col-span-2 rounded-xl bg-[#060910] border border-white/12 px-3.5 py-2.5 text-white"
              />
              <input
                required
                value={phone}
                onChange={(e) => setPhone(e.target.value)}
                placeholder="Contact Phone *"
                className="rounded-xl bg-[#060910] border border-white/12 px-3.5 py-2.5 text-white"
              />
              <input
                required
                type="email"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                placeholder="Business Email *"
                className="rounded-xl bg-[#060910] border border-white/12 px-3.5 py-2.5 text-white"
              />
              <input
                value={specs}
                onChange={(e) => setSpecs(e.target.value)}
                placeholder="Specializations (comma separated)"
                className="sm:col-span-2 rounded-xl bg-[#060910] border border-white/12 px-3.5 py-2.5 text-white"
              />
              <input
                value={brands}
                onChange={(e) => setBrands(e.target.value)}
                placeholder="Supported Car Brands (comma separated)"
                className="sm:col-span-2 rounded-xl bg-[#060910] border border-white/12 px-3.5 py-2.5 text-white"
              />
            </div>
            <button
              type="submit"
              className="liquid-btn-primary px-6 py-3 rounded-xl font-semibold cursor-pointer"
            >
              Submit Partner Application
            </button>
          </form>

          <div className="lg:col-span-5 surface-obsidian rounded-3xl p-6 space-y-4">
            <h3 className="text-sm font-semibold text-white">Submitted Applications</h3>
            <div className="divide-y divide-white/[0.07] text-xs">
              {partnerApplications.map((app) => (
                <div key={app.id} className="py-3 space-y-1">
                  <div className="flex items-center justify-between">
                    <span className="font-semibold text-white">{app.name}</span>
                    <span className="font-mono text-sky-300">{app.status}</span>
                  </div>
                  <div className="text-slate-400">
                    {app.city} · {app.brands.join(', ')}
                  </div>
                </div>
              ))}
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
