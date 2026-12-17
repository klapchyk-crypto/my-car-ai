import React, {useState} from 'react';
import {AlertTriangle, Bell, Check, Download, ExternalLink, FileText, Package, Plus, Search, Trash2, Upload} from 'lucide-react';
import {useApp} from '../context/AppContext';
import {safeParseJson} from '../lib/safeFetch';
import type {VehicleDocument} from '../types';

export const PartsFinderView: React.FC = () => {
  const {t, language, authToken, vehicles, primaryVehicle, parts, integrations} = useApp();
  const [selectedVehId, setSelectedVehId] = useState(primaryVehicle?.id || '');
  const [query, setQuery] = useState('');
  const [vinInput, setVinInput] = useState(primaryVehicle?.vin || '');
  const [lookupLoading, setLookupLoading] = useState(false);
  const [lookupResult, setLookupResult] = useState<{
    catalogStatus: string;
    note: string;
    vinDecode: Record<string, string> | null;
    recalls: Array<{campaignNumber: string; component: string; summary: string; remedy?: string}>;
    catalogResults: unknown[];
    webSearch: {summary: string; sources: Array<{title?: string; url: string}>} | null;
  } | null>(null);

  const catalogStatus = integrations.find((i) => i.id === 'parts_catalog')?.status || 'not_configured';
  const selectedVeh = vehicles.find((v) => v.id === selectedVehId) || primaryVehicle;

  const filtered = parts.filter((p) => {
    if (!query.trim()) return true;
    return `${p.name} ${p.manufacturer} ${p.sku} ${p.category}`
      .toLowerCase()
      .includes(query.trim().toLowerCase());
  });

  const handleVinCatalogLookup = async () => {
    setLookupLoading(true);
    try {
      const vehicleSummary = selectedVeh
        ? `${selectedVeh.year} ${selectedVeh.make} ${selectedVeh.model} ${selectedVeh.engineType} ${selectedVeh.engineVolume} (${selectedVeh.fuelType}, ${selectedVeh.transmission})`
        : undefined;
      const res = await fetch('/api/parts/lookup', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          ...(authToken ? {Authorization: `Bearer ${authToken}`} : {}),
        },
        body: JSON.stringify({
          vin: vinInput,
          query,
          make: selectedVeh?.make,
          model: selectedVeh?.model,
          year: selectedVeh?.year,
          vehicleSummary,
          includeWebSearch: query.trim().length > 1,
          language,
        }),
      });
      const parsed = await safeParseJson<{
        catalogStatus?: string;
        note?: string;
        vinDecode?: Record<string, string> | null;
        recalls?: Array<{campaignNumber: string; component: string; summary: string; remedy?: string}>;
        catalogResults?: unknown[];
        webSearch?: {summary: string; sources: Array<{title?: string; url: string}>} | null;
      }>(res);
      if (!res.ok || !parsed.data) {
        setLookupResult({
          catalogStatus: 'error',
          note: parsed.errorMessage || 'Server lookup unavailable.',
          vinDecode: null,
          recalls: [],
          catalogResults: [],
          webSearch: null,
        });
        return;
      }
      const data = parsed.data;
      setLookupResult({
        catalogStatus: data.catalogStatus || 'not_configured',
        note: data.note || 'Catalog check completed.',
        vinDecode: data.vinDecode || null,
        recalls: Array.isArray(data.recalls) ? data.recalls : [],
        catalogResults: Array.isArray(data.catalogResults) ? data.catalogResults : [],
        webSearch: data.webSearch || null,
      });
    } catch {
      setLookupResult({
        catalogStatus: 'error',
        note: 'Server lookup unavailable.',
        vinDecode: null,
        recalls: [],
        catalogResults: [],
        webSearch: null,
      });
    } finally {
      setLookupLoading(false);
    }
  };

  return (
    <div className="space-y-6">
      <div className="border-b border-white/[0.07] pb-6 space-y-1">
        <p className="text-xs font-mono text-sky-400">
          Parts Catalog Adapter: {catalogStatus === 'connected' ? 'Licensed TecDoc/OEM Connected' : 'TecDoc Not Configured (Live NHTSA VIN + Web Reference Active)'}
        </p>
        <h2 className="text-2xl sm:text-3xl font-display font-semibold text-white">{t.nav.parts}</h2>
      </div>

      {/* Mandatory Compatibility Honesty Banner */}
      <div className="rounded-2xl bg-amber-950/35 border border-amber-500/30 p-4 flex items-start gap-3 text-xs text-amber-100">
        <AlertTriangle className="w-4 h-4 text-amber-400 shrink-0 mt-0.5" />
        <p className="leading-relaxed">
          Exact OEM fitment is <strong>never</strong> guaranteed without a connected licensed TecDoc/OEM catalog and verified 17-character VIN decode. Use <strong>VIN / Live Lookup</strong> below for real NHTSA VIN decoding, safety recalls, and live web OEM/price references.
        </p>
      </div>

      <div className="surface-obsidian rounded-2xl p-4 grid grid-cols-1 sm:grid-cols-4 gap-3 text-xs">
        <select
          value={selectedVeh?.id || ''}
          onChange={(e) => {
            setSelectedVehId(e.target.value);
            const v = vehicles.find((item) => item.id === e.target.value);
            setVinInput(v?.vin || '');
          }}
          className="rounded-xl bg-[#060910] border border-white/10 px-3 py-2.5 text-white"
        >
          {vehicles.map((v) => (
            <option key={v.id} value={v.id}>
              {v.make} {v.model} ({v.year} · {v.engineVolume})
            </option>
          ))}
        </select>

        <input
          value={vinInput}
          onChange={(e) => setVinInput(e.target.value)}
          placeholder="17-char VIN for verification"
          className="rounded-xl bg-[#060910] border border-white/10 px-3 py-2.5 font-mono text-white"
        />

        <input
          value={query}
          onChange={(e) => setQuery(e.target.value)}
          onKeyDown={(e) => {
            if (e.key === 'Enter') void handleVinCatalogLookup();
          }}
          placeholder="Search part name, OEM #, manufacturer..."
          className="rounded-xl bg-[#060910] border border-white/10 px-3 py-2.5 text-white"
        />

        <button
          type="button"
          onClick={() => void handleVinCatalogLookup()}
          disabled={lookupLoading}
          className="liquid-btn-primary inline-flex items-center justify-center gap-1.5 rounded-xl px-3.5 py-2.5 font-semibold cursor-pointer disabled:opacity-50"
        >
          <Search className="w-3.5 h-3.5" />
          <span>{lookupLoading ? t.common.loading : 'VIN / Live Lookup'}</span>
        </button>
      </div>

      {lookupResult && (
        <div className="liquid-glass rounded-2xl p-5 space-y-4 text-xs">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div className="font-mono text-sky-300">
              Licensed TecDoc/OEM Adapter: {lookupResult.catalogStatus}
            </div>
          </div>
          <p className="text-slate-300">{lookupResult.note}</p>

          {lookupResult.vinDecode && (
            <div className="grid grid-cols-2 sm:grid-cols-4 gap-2.5 pt-3 border-t border-white/[0.08] font-mono text-slate-200">
              <div>Make: {lookupResult.vinDecode.make || '—'}</div>
              <div>Model: {lookupResult.vinDecode.model || '—'}</div>
              <div>Year: {lookupResult.vinDecode.year || '—'}</div>
              <div>Trim: {lookupResult.vinDecode.trim || '—'}</div>
              <div>Engine: {lookupResult.vinDecode.displacementL ? `${lookupResult.vinDecode.displacementL}L` : lookupResult.vinDecode.engineModel || '—'}</div>
              <div>HP: {lookupResult.vinDecode.engineHp || '—'}</div>
              <div>Drive: {lookupResult.vinDecode.driveType || '—'}</div>
              <div>Fuel: {lookupResult.vinDecode.fuelType || '—'}</div>
              <div className="col-span-2 sm:col-span-4 text-amber-300">{lookupResult.vinDecode.source}</div>
            </div>
          )}

          {lookupResult.recalls.length > 0 && (
            <div className="pt-3 border-t border-white/[0.08] space-y-2">
              <div className="font-mono text-amber-300">
                NHTSA Safety Recalls Live ({lookupResult.recalls.length})
              </div>
              <div className="space-y-2">
                {lookupResult.recalls.slice(0, 4).map((r) => (
                  <div key={r.campaignNumber} className="rounded-xl bg-[#070B12] border border-amber-500/25 p-3 space-y-1">
                    <div className="font-mono text-white">
                      {r.campaignNumber} · {r.component}
                    </div>
                    <p className="text-slate-300 leading-relaxed">{r.summary}</p>
                  </div>
                ))}
              </div>
            </div>
          )}

          {lookupResult.catalogResults.length > 0 && (
            <div className="pt-3 border-t border-white/[0.08] space-y-2">
              <div className="font-mono text-emerald-300">
                Licensed Parts Catalog Results ({lookupResult.catalogResults.length})
              </div>
              <pre className="rounded-xl bg-[#060910] border border-white/10 p-3 text-[11px] text-slate-200 overflow-x-auto max-h-48">
                {JSON.stringify(lookupResult.catalogResults.slice(0, 6), null, 2)}
              </pre>
            </div>
          )}

          {lookupResult.webSearch && lookupResult.webSearch.summary && (
            <div className="pt-3 border-t border-white/[0.08] space-y-2.5">
              <div className="font-mono text-sky-300">
                Live Web Reference Search (Google Search Grounding · Verify Fitment by VIN)
              </div>
              <div className="text-slate-200 leading-relaxed whitespace-pre-wrap">
                {lookupResult.webSearch.summary}
              </div>
              {lookupResult.webSearch.sources.length > 0 && (
                <div className="space-y-1 pt-1">
                  {lookupResult.webSearch.sources.slice(0, 6).map((src) => (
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
            </div>
          )}
        </div>
      )}

      <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
        {filtered.map((p) => (
          <div key={p.id} className="surface-obsidian rounded-2xl p-5 space-y-3">
            <div className="flex items-start justify-between gap-3">
              <div>
                <div className="text-xs font-mono text-amber-300">
                  {t.common.demoTag} · {p.category} · SKU {p.sku}
                </div>
                <h3 className="mt-1 text-base font-semibold text-white">{p.name}</h3>
              </div>
              <Package className="w-4 h-4 text-slate-500 shrink-0" />
            </div>

            <div className="grid grid-cols-2 gap-2 text-xs text-slate-400 border-t border-white/[0.07] pt-3">
              <div>Manufacturer: <span className="text-slate-200">{p.manufacturer}</span></div>
              <div>Reference Price: <span className="font-mono text-white tabular-nums">{p.priceUah.toLocaleString('uk-UA')} {t.common.uah}</span></div>
              <div className="col-span-2">Supplier: <span className="text-slate-300">{p.supplier}</span></div>
              <div className="col-span-2 text-amber-200/90">
                Compatibility: Pending verified VIN catalog lookup ({p.targetVehicle})
              </div>
            </div>
          </div>
        ))}
      </div>
    </div>
  );
};

export const DocumentsView: React.FC = () => {
  const {
    t,
    vehicles,
    primaryVehicle,
    documents,
    addDocument,
    deleteDocument,
    uploadDocumentFile,
    openDocumentFile,
    isLiveSupabase,
    supabaseConfigured,
  } = useApp();
  const [categoryFilter, setCategoryFilter] = useState('all');
  const [title, setTitle] = useState('');
  const [category, setCategory] = useState<VehicleDocument['category']>('invoice');
  const [vehicleId, setVehicleId] = useState(primaryVehicle?.id || '');
  const [expiresAt, setExpiresAt] = useState('');
  const [selectedFile, setSelectedFile] = useState<File | null>(null);
  const [fileName, setFileName] = useState('');
  const [fileSize, setFileSize] = useState('');
  const [uploading, setUploading] = useState(false);
  const [uploadError, setUploadError] = useState<string | null>(null);

  const filtered = documents.filter(
    (d) => categoryFilter === 'all' || d.category === categoryFilter
  );

  const handleUpload = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!title.trim() || !fileName) return;
    setUploading(true);
    setUploadError(null);
    try {
      let filePath: string | undefined;
      let storageProvider: 'supabase_storage' | 'local_preview' = isLiveSupabase
        ? 'supabase_storage'
        : 'local_preview';

      if (selectedFile) {
        const uploaded = await uploadDocumentFile(selectedFile);
        filePath = uploaded.filePath;
        storageProvider = uploaded.storageProvider;
      }

      addDocument({
        vehicleId: vehicleId || primaryVehicle?.id || '',
        category,
        title: title.trim(),
        fileName,
        filePath,
        uploadedAt: new Date().toISOString().slice(0, 10),
        expiresAt: expiresAt || undefined,
        sizeLabel: fileSize || '250 KB',
        storageProvider,
        isDemo: false,
      });
      setTitle('');
      setExpiresAt('');
      setSelectedFile(null);
      setFileName('');
      setFileSize('');
    } catch (err) {
      setUploadError((err as Error).message);
    } finally {
      setUploading(false);
    }
  };

  const handleDownload = async (doc: VehicleDocument) => {
    const signedUrl = await openDocumentFile(doc);
    if (!signedUrl) return;
    const link = document.createElement('a');
    link.href = signedUrl;
    link.download = doc.fileName;
    link.rel = 'noopener noreferrer';
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
  };

  return (
    <div className="space-y-6">
      <div className="border-b border-white/[0.07] pb-6 space-y-1">
        <p className="text-xs font-mono text-sky-400">
          Storage Backend:{' '}
          {isLiveSupabase
            ? 'Supabase Private Bucket (LIVE · RLS Protected)'
            : supabaseConfigured
              ? 'Supabase Private Bucket Ready (Sign in to upload)'
              : 'Local Preview Vault (Supabase Storage Ready)'}
        </p>
        <h2 className="text-2xl sm:text-3xl font-display font-semibold text-white">
          {t.nav.documents}
        </h2>
      </div>

      {/* Upload Form */}
      <form onSubmit={(e) => void handleUpload(e)} className="liquid-glass rounded-3xl p-6 space-y-4 text-xs">
        <h3 className="text-sm font-semibold text-white">Upload Protected Vehicle Document</h3>
        {uploadError && (
          <div className="rounded-xl bg-rose-950/60 border border-rose-500/40 p-3 text-rose-200">
            {uploadError}
          </div>
        )}
        <div className="grid grid-cols-1 sm:grid-cols-4 gap-3">
          <input
            required
            value={title}
            onChange={(e) => setTitle(e.target.value)}
            placeholder="Document title (e.g. Insurance Policy 2027)"
            className="sm:col-span-2 rounded-xl bg-[#060910] border border-white/12 px-3.5 py-2.5 text-white"
          />
          <select
            value={category}
            onChange={(e) => setCategory(e.target.value as VehicleDocument['category'])}
            className="rounded-xl bg-[#060910] border border-white/12 px-3 py-2.5 text-white"
          >
            <option value="registration">Registration</option>
            <option value="insurance">Insurance</option>
            <option value="technical">Technical</option>
            <option value="invoice">Invoice</option>
            <option value="receipt">Receipt</option>
            <option value="service_history">Service History</option>
            <option value="warranty">Warranty</option>
          </select>
          <select
            value={vehicleId}
            onChange={(e) => setVehicleId(e.target.value)}
            className="rounded-xl bg-[#060910] border border-white/12 px-3 py-2.5 text-white"
          >
            {vehicles.map((v) => (
              <option key={v.id} value={v.id}>
                {v.make} {v.model}
              </option>
            ))}
          </select>
        </div>

        <div className="flex flex-wrap items-center gap-3">
          <label className="liquid-btn-glass inline-flex items-center gap-2 px-4 py-2.5 rounded-xl cursor-pointer">
            <Upload className="w-3.5 h-3.5 text-sky-300" />
            <span>{fileName || 'Choose PDF / Image'}</span>
            <input
              type="file"
              accept=".pdf,image/*"
              onChange={(e) => {
                const f = e.target.files?.[0];
                if (f) {
                  setSelectedFile(f);
                  setFileName(f.name);
                  setFileSize(`${Math.max(1, Math.round(f.size / 1024))} KB`);
                }
              }}
              className="hidden"
            />
          </label>
          <input
            type="date"
            value={expiresAt}
            onChange={(e) => setExpiresAt(e.target.value)}
            className="rounded-xl bg-[#060910] border border-white/12 px-3 py-2.5 font-mono text-white"
            aria-label="Expiration date"
          />
          <button
            type="submit"
            disabled={!fileName || uploading}
            className="liquid-btn-primary inline-flex items-center gap-1.5 px-5 py-2.5 rounded-xl font-semibold cursor-pointer disabled:opacity-45"
          >
            <Plus className="w-3.5 h-3.5" />
            <span>{uploading ? t.common.loading : 'Save to Vault'}</span>
          </button>
        </div>
      </form>

      {/* Category Filter */}
      <div className="flex flex-wrap gap-1.5">
        {['all', 'registration', 'insurance', 'invoice', 'receipt', 'warranty', 'service_history'].map(
          (cat) => (
            <button
              key={cat}
              type="button"
              onClick={() => setCategoryFilter(cat)}
              className={`px-3.5 py-1.5 rounded-xl text-xs font-medium cursor-pointer ${
                categoryFilter === cat
                  ? 'bg-white/15 text-white'
                  : 'bg-white/[0.03] text-slate-400 hover:text-white'
              }`}
            >
              {cat}
            </button>
          )
        )}
      </div>

      {/* Documents List */}
      <div className="surface-obsidian rounded-3xl divide-y divide-white/[0.07]">
        {filtered.map((doc) => {
          const car = vehicles.find((v) => v.id === doc.vehicleId);
          return (
            <div key={doc.id} className="p-5 flex items-center justify-between gap-4">
              <div className="flex items-start gap-3.5 min-w-0">
                <FileText className="w-5 h-5 text-sky-400 shrink-0 mt-0.5" />
                <div className="min-w-0">
                  <div className="text-sm font-semibold text-white truncate">{doc.title}</div>
                  <div className="mt-0.5 text-xs text-slate-400 font-mono truncate">
                    {doc.category} · {doc.fileName} · {doc.sizeLabel}
                    {car ? ` · ${car.make} ${car.model}` : ''}
                  </div>
                </div>
              </div>
              <div className="flex items-center gap-3 shrink-0">
                <div className="text-right text-xs font-mono">
                  <div className="text-slate-400">Added {doc.uploadedAt}</div>
                  {doc.expiresAt && <div className="text-amber-300">Exp {doc.expiresAt}</div>}
                </div>
                {doc.filePath && isLiveSupabase && (
                  <button
                    type="button"
                    onClick={() => void handleDownload(doc)}
                    className="p-2 text-sky-300 hover:text-white cursor-pointer"
                    aria-label="Download"
                  >
                    <Download className="w-4 h-4" />
                  </button>
                )}
                <button
                  type="button"
                  onClick={() => deleteDocument(doc.id)}
                  className="p-2 text-slate-500 hover:text-rose-400 cursor-pointer"
                  aria-label={t.common.delete}
                >
                  <Trash2 className="w-4 h-4" />
                </button>
              </div>
            </div>
          );
        })}
      </div>
    </div>
  );
};

export const NotificationsView: React.FC = () => {
  const {t, notifications, markNotificationRead, markAllNotificationsRead, integrations, setView} = useApp();

  const channelAdapters = integrations.filter((i) =>
    ['email', 'telegram', 'whatsapp', 'viber'].includes(i.id)
  );

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4 border-b border-white/[0.07] pb-6">
        <div className="space-y-1">
          <p className="text-xs font-mono text-sky-400">Quotes · Repair Status · Extra Estimates · Maintenance</p>
          <h2 className="text-2xl sm:text-3xl font-display font-semibold text-white">
            {t.nav.notifications}
          </h2>
        </div>
        <button
          type="button"
          onClick={markAllNotificationsRead}
          className="liquid-btn-glass inline-flex items-center gap-2 px-4 py-2 rounded-xl text-xs font-medium cursor-pointer self-start sm:self-auto"
        >
          <Check className="w-3.5 h-3.5 text-sky-300" />
          <span>Mark All Read</span>
        </button>
      </div>

      <div className="surface-obsidian rounded-3xl divide-y divide-white/[0.07]">
        {notifications.map((n) => (
          <div
            key={n.id}
            className={`p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-4 ${
              n.read ? 'opacity-65' : ''
            }`}
          >
            <div className="flex items-start gap-3.5">
              <Bell className={`w-4 h-4 mt-1 shrink-0 ${n.read ? 'text-slate-500' : 'text-sky-400'}`} />
              <div className="space-y-1">
                <div className="text-sm font-semibold text-white">{n.title}</div>
                <p className="text-xs text-slate-400">{n.body}</p>
                <div className="text-[11px] font-mono text-slate-500">
                  {n.type} · {n.timestamp}
                </div>
              </div>
            </div>
            <div className="flex items-center gap-2 pl-7 sm:pl-0 shrink-0">
              {n.targetView && (
                <button
                  type="button"
                  onClick={() => {
                    markNotificationRead(n.id);
                    setView(n.targetView!);
                  }}
                  className="liquid-btn-glass px-3.5 py-2 rounded-xl text-xs font-medium cursor-pointer"
                >
                  Open
                </button>
              )}
              {!n.read && (
                <button
                  type="button"
                  onClick={() => markNotificationRead(n.id)}
                  className="px-3 py-2 text-xs text-slate-400 hover:text-white cursor-pointer"
                >
                  Read
                </button>
              )}
            </div>
          </div>
        ))}
      </div>

      {/* Delivery Channels Readiness */}
      <div className="surface-obsidian rounded-3xl p-6 space-y-4">
        <h3 className="text-sm font-semibold text-white">Notification Delivery Adapters</h3>
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3 text-xs">
          {channelAdapters.map((ch) => (
            <div key={ch.id} className="rounded-2xl bg-[#060910] border border-white/[0.07] p-4 space-y-1">
              <div className="font-semibold text-white">{ch.name}</div>
              <div className={`font-mono ${ch.status === 'connected' ? 'text-emerald-400' : 'text-amber-300'}`}>
                {ch.status === 'connected' ? t.common.connected : t.common.notConfigured}
              </div>
              <div className="text-slate-500 pt-1">{ch.setupHint}</div>
            </div>
          ))}
        </div>
      </div>
    </div>
  );
};
