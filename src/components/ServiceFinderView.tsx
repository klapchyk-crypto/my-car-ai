import React, {useMemo, useState} from 'react';
import {Crosshair, ExternalLink, Globe, MapPin, Phone, Search, ShieldCheck} from 'lucide-react';
import {useApp} from '../context/AppContext';
import {safeParseJson} from '../lib/safeFetch';

interface LivePlace {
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

interface MapsGroundedResult {
  summary: string;
  places: Array<{name: string; url: string; reviewSnippets?: string[]}>;
}

export const ServiceFinderView: React.FC = () => {
  const {t, language, authToken, user, serviceCenters, integrations, setView} = useApp();
  const [city, setCity] = useState('All');
  const [brand, setBrand] = useState('All');
  const [spec, setSpec] = useState('All');
  const [partnerOnly, setPartnerOnly] = useState(false);
  const [query, setQuery] = useState('');
  const [selectedId, setSelectedId] = useState<string>(serviceCenters[0]?.id || '');
  const [geoMessage, setGeoMessage] = useState<string | null>(null);
  const [liveSearching, setLiveSearching] = useState(false);
  const [livePlaces, setLivePlaces] = useState<LivePlace[]>([]);
  const [mapsGrounded, setMapsGrounded] = useState<MapsGroundedResult | null>(null);

  const mapsStatus = integrations.find((i) => i.id === 'maps')?.status || 'not_configured';

  const cities = useMemo(
    () => [
      'All',
      ...Array.from(
        new Set([...serviceCenters.map((s) => s.city), 'Київ', 'Львів', 'Одеса', 'Дніпро', 'Харків'])
      ),
    ],
    [serviceCenters]
  );
  const brands = useMemo(
    () => ['All', ...Array.from(new Set(serviceCenters.flatMap((s) => s.brands)))],
    [serviceCenters]
  );
  const specs = useMemo(
    () => ['All', ...Array.from(new Set(serviceCenters.flatMap((s) => s.specializations)))],
    [serviceCenters]
  );

  const filtered = useMemo(() => {
    return serviceCenters.filter((s) => {
      if (city !== 'All' && s.city !== city) return false;
      if (brand !== 'All' && !s.brands.includes(brand)) return false;
      if (spec !== 'All' && !s.specializations.includes(spec)) return false;
      if (partnerOnly && s.partnershipStatus !== 'verified_partner') return false;
      if (
        query.trim() &&
        !`${s.name} ${s.city} ${s.specializations.join(' ')} ${s.brands.join(' ')}`
          .toLowerCase()
          .includes(query.trim().toLowerCase())
      ) {
        return false;
      }
      return true;
    });
  }, [serviceCenters, city, brand, spec, partnerOnly, query]);

  const selectedCenter =
    filtered.find((s) => s.id === selectedId) || filtered[0] || null;

  const runLiveUkraineSearch = async (coords?: {lat: number; lng: number}) => {
    setLiveSearching(true);
    setGeoMessage('Searching live Ukrainian automotive directories & Google Maps...');
    const targetCity = city === 'All' ? user?.city || 'Київ' : city;
    const combinedQuery = [
      query.trim(),
      brand !== 'All' ? brand : '',
      spec !== 'All' ? spec : '',
    ]
      .filter(Boolean)
      .join(' ');

    try {
      const params = new URLSearchParams();
      params.set('city', targetCity);
      if (combinedQuery) params.set('q', combinedQuery);
      if (coords) {
        params.set('lat', String(coords.lat));
        params.set('lng', String(coords.lng));
      }

      const [nearbyParsed, aiMapsParsed] = await Promise.all([
        fetch(`/api/services/nearby?${params.toString()}`)
          .then((r) => safeParseJson<{places?: LivePlace[]; message?: string}>(r))
          .catch(() => null),
        fetch('/api/services/ai-search', {
          method: 'POST',
          headers: {
            'Content-Type': 'application/json',
            ...(authToken ? {Authorization: `Bearer ${authToken}`} : {}),
          },
          body: JSON.stringify({
            city: targetCity,
            query: combinedQuery || undefined,
            lat: coords?.lat,
            lng: coords?.lng,
            language,
          }),
        })
          .then((r) => safeParseJson<MapsGroundedResult>(r))
          .catch(() => null),
      ]);
      const nearbyRes = nearbyParsed?.data || null;
      const aiMapsRes = aiMapsParsed && !aiMapsParsed.errorMessage ? aiMapsParsed.data : null;

      const foundPlaces: LivePlace[] = Array.isArray(nearbyRes?.places) ? nearbyRes.places : [];
      setLivePlaces(foundPlaces);
      if (aiMapsRes && (aiMapsRes.summary || (Array.isArray(aiMapsRes.places) && aiMapsRes.places.length > 0))) {
        setMapsGrounded({
          summary: aiMapsRes.summary || '',
          places: Array.isArray(aiMapsRes.places) ? aiMapsRes.places : [],
        });
      } else {
        setMapsGrounded(null);
      }

      const parts: string[] = [];
      if (nearbyRes?.message) parts.push(nearbyRes.message);
      if (aiMapsRes?.places?.length) {
        parts.push(`Google Maps Grounding: ${aiMapsRes.places.length} verified map links.`);
      }
      setGeoMessage(
        parts.join(' ') || `Completed live search for ${targetCity}.`
      );
    } catch {
      setGeoMessage('Live search request failed. Showing verified partner/demo directory.');
    } finally {
      setLiveSearching(false);
    }
  };

  const handleNearMe = () => {
    if (!navigator.geolocation) {
      setGeoMessage('Browser geolocation is unavailable. Running city live search instead.');
      void runLiveUkraineSearch();
      return;
    }
    setGeoMessage('Capturing coordinates and querying live Ukraine service centers...');
    navigator.geolocation.getCurrentPosition(
      (pos) => {
        void runLiveUkraineSearch({lat: pos.coords.latitude, lng: pos.coords.longitude});
      },
      () => {
        setGeoMessage('Location permission declined. Searching by selected city instead.');
        void runLiveUkraineSearch();
      }
    );
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4 border-b border-white/[0.07] pb-6">
        <div className="space-y-1">
          <p className="text-xs font-mono text-sky-400">
            Ukraine Network · Live Search: {mapsStatus === 'connected' ? 'Google Places Live' : 'OpenStreetMap + Google Maps Grounding'}
          </p>
          <h2 className="text-2xl sm:text-3xl font-display font-semibold text-white">
            {t.nav.services}
          </h2>
          <p className="text-sm text-slate-400">
            Search real Ukrainian auto service centers (live OpenStreetMap &amp; Google Maps grounding) alongside verified partner garages.
          </p>
        </div>

        <div className="flex flex-wrap gap-2 self-start sm:self-auto">
          <button
            type="button"
            disabled={liveSearching}
            onClick={() => void runLiveUkraineSearch()}
            className="liquid-btn-primary inline-flex items-center gap-2 px-4 py-2.5 rounded-xl text-xs font-semibold cursor-pointer disabled:opacity-50"
          >
            <Globe className="w-3.5 h-3.5" />
            <span>{liveSearching ? t.common.loading : 'Live Ukraine Search'}</span>
          </button>
          <button
            type="button"
            disabled={liveSearching}
            onClick={handleNearMe}
            className="liquid-btn-glass inline-flex items-center gap-2 px-4 py-2.5 rounded-xl text-xs font-medium cursor-pointer disabled:opacity-50"
          >
            <Crosshair className="w-3.5 h-3.5 text-sky-300" />
            <span>Near Me</span>
          </button>
        </div>
      </div>

      {geoMessage && (
        <div className="rounded-xl bg-sky-950/40 border border-sky-400/30 px-4 py-3 text-xs text-sky-100">
          {geoMessage}
        </div>
      )}

      {(livePlaces.length > 0 || mapsGrounded) && (
        <div className="liquid-glass rounded-3xl p-5 sm:p-6 space-y-5">
          <div className="flex flex-wrap items-center justify-between gap-2 border-b border-white/[0.08] pb-3">
            <h3 className="text-sm font-display font-semibold text-white">
              Live External Results (Ukraine)
            </h3>
            <span className="text-[11px] font-mono text-emerald-300">
              REAL EXTERNAL DATA · NO FABRICATED RATINGS
            </span>
          </div>

          {mapsGrounded && (
            <div className="space-y-3 text-xs">
              <div className="font-mono text-sky-300">Google Maps Grounding (Gemini Live)</div>
              {mapsGrounded.summary && (
                <p className="text-slate-200 leading-relaxed whitespace-pre-wrap">
                  {mapsGrounded.summary}
                </p>
              )}
              {mapsGrounded.places.length > 0 && (
                <div className="grid grid-cols-1 md:grid-cols-2 gap-2.5 pt-1">
                  {mapsGrounded.places.map((p) => (
                    <a
                      key={p.url}
                      href={p.url}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="rounded-xl bg-[#070B12] border border-white/10 hover:border-sky-400/45 p-3.5 flex items-start justify-between gap-2 transition-colors"
                    >
                      <div className="min-w-0 space-y-1">
                        <div className="font-semibold text-white truncate">{p.name}</div>
                        {p.reviewSnippets && p.reviewSnippets[0] && (
                          <p className="text-[11px] text-slate-400 line-clamp-2">{p.reviewSnippets[0]}</p>
                        )}
                      </div>
                      <ExternalLink className="w-3.5 h-3.5 text-sky-300 shrink-0 mt-0.5" />
                    </a>
                  ))}
                </div>
              )}
            </div>
          )}

          {livePlaces.length > 0 && (
            <div className="space-y-3">
              <div className="text-xs font-mono text-sky-300">
                {livePlaces[0].provider === 'google_places'
                  ? 'Google Places API (Live)'
                  : 'OpenStreetMap Live Directory (Ukraine)'}
              </div>
              <div className="grid grid-cols-1 md:grid-cols-2 gap-3 text-xs">
                {livePlaces.map((p) => (
                  <div
                    key={p.id}
                    className="rounded-2xl bg-[#070B12] border border-white/10 p-4 space-y-2"
                  >
                    <div className="flex items-start justify-between gap-2">
                      <div className="font-semibold text-white text-sm">{p.name}</div>
                      {p.mapsUrl && (
                        <a
                          href={p.mapsUrl}
                          target="_blank"
                          rel="noopener noreferrer"
                          className="text-sky-300 hover:text-white inline-flex items-center gap-1 shrink-0 font-mono text-[11px]"
                        >
                          <span>Map</span>
                          <ExternalLink className="w-3 h-3" />
                        </a>
                      )}
                    </div>
                    <div className="text-slate-400 flex items-start gap-1.5">
                      <MapPin className="w-3.5 h-3.5 text-sky-400 shrink-0 mt-0.5" />
                      <span>{p.address}</span>
                    </div>
                    <div className="flex flex-wrap items-center justify-between gap-2 pt-1 text-slate-300 font-mono text-[11px]">
                      <span>{p.phone}</span>
                      {p.rating !== null && (
                        <span className="text-amber-300">
                          ★ {p.rating} ({p.ratingCount})
                        </span>
                      )}
                    </div>
                  </div>
                ))}
              </div>
            </div>
          )}
        </div>
      )}

      {/* Filter Bar */}
      <div className="surface-obsidian rounded-2xl p-4 grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-3 text-xs">
        <div className="relative">
          <Search className="w-3.5 h-3.5 text-slate-500 absolute left-3 top-3" />
          <input
            type="text"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            onKeyDown={(e) => {
              if (e.key === 'Enter') void runLiveUkraineSearch();
            }}
            placeholder={t.common.search}
            className="w-full rounded-xl bg-[#060910] border border-white/10 pl-9 pr-3 py-2.5 text-white placeholder:text-slate-500 focus:border-sky-400 focus:outline-none"
          />
        </div>

        <select
          value={city}
          onChange={(e) => setCity(e.target.value)}
          className="rounded-xl bg-[#060910] border border-white/10 px-3 py-2.5 text-white"
        >
          {cities.map((c) => (
            <option key={c} value={c}>City: {c}</option>
          ))}
        </select>

        <select
          value={brand}
          onChange={(e) => setBrand(e.target.value)}
          className="rounded-xl bg-[#060910] border border-white/10 px-3 py-2.5 text-white"
        >
          {brands.map((b) => (
            <option key={b} value={b}>Brand: {b}</option>
          ))}
        </select>

        <select
          value={spec}
          onChange={(e) => setSpec(e.target.value)}
          className="rounded-xl bg-[#060910] border border-white/10 px-3 py-2.5 text-white"
        >
          {specs.map((sp) => (
            <option key={sp} value={sp}>Type: {sp}</option>
          ))}
        </select>

        <button
          type="button"
          onClick={() => setPartnerOnly((v) => !v)}
          className={`rounded-xl px-3 py-2.5 font-medium border transition-colors cursor-pointer ${
            partnerOnly
              ? 'bg-sky-500/20 border-sky-400/50 text-white'
              : 'bg-[#060910] border-white/10 text-slate-400 hover:text-white'
          }`}
        >
          Verified Partners Only
        </button>
      </div>

      {/* Split Map + List */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
        {/* Schematic Spatial Map Canvas */}
        <div className="lg:col-span-5 surface-obsidian rounded-3xl p-5 space-y-4">
          <div className="flex items-center justify-between text-xs text-slate-400">
            <span>Ukraine Coverage Schematic</span>
            <span className="font-mono text-amber-300">{t.common.demoTag} Map</span>
          </div>

          <div className="relative h-72 rounded-2xl bg-[#050810] border border-white/[0.08] overflow-hidden">
            {/* Subtle coordinate grid */}
            <div
              className="absolute inset-0 opacity-20"
              style={{
                backgroundImage:
                  'linear-gradient(to right, rgba(148,163,184,0.2) 1px, transparent 1px), linear-gradient(to bottom, rgba(148,163,184,0.2) 1px, transparent 1px)',
                backgroundSize: '36px 36px',
              }}
            />
            {filtered.map((s) => {
              const active = selectedCenter?.id === s.id;
              return (
                <button
                  key={s.id}
                  type="button"
                  onClick={() => setSelectedId(s.id)}
                  style={{left: `${s.mapX}%`, top: `${s.mapY}%`}}
                  className={`absolute -translate-x-1/2 -translate-y-1/2 px-2.5 py-1.5 rounded-xl text-[11px] font-medium transition-all cursor-pointer border whitespace-nowrap ${
                    active
                      ? 'bg-sky-500/35 border-sky-300 text-white z-10 scale-105'
                      : 'bg-[#0C121E]/90 border-white/15 text-slate-300 hover:border-sky-400/50'
                  }`}
                >
                  {s.city}
                </button>
              );
            })}
          </div>

          {selectedCenter && (
            <div className="border-t border-white/[0.08] pt-4 space-y-2.5 text-xs">
              <div className="font-mono text-amber-300">
                {selectedCenter.isDemo ? `${t.common.demoTag} · ` : ''}
                {selectedCenter.partnershipStatus.replace('_', ' ')}
              </div>
              <div className="text-base font-semibold text-white">{selectedCenter.name}</div>
              <div className="text-slate-400 flex items-start gap-2">
                <MapPin className="w-3.5 h-3.5 text-sky-400 shrink-0 mt-0.5" />
                <span>{selectedCenter.addressLabel}</span>
              </div>
              <div className="text-slate-300 flex items-center gap-2 font-mono">
                <Phone className="w-3.5 h-3.5 text-sky-400 shrink-0" />
                <span>{selectedCenter.phone}</span>
              </div>
              <div className="text-slate-400">
                Rating: {selectedCenter.ratingDisplay}
              </div>
              <div className="pt-2">
                <button
                  type="button"
                  onClick={() => setView('dispatcher')}
                  className="liquid-btn-primary w-full py-2.5 rounded-xl text-xs font-semibold cursor-pointer"
                >
                  Request Estimate via AI Dispatcher
                </button>
              </div>
            </div>
          )}
        </div>

        {/* Service Centers List */}
        <div className="lg:col-span-7 space-y-3">
          {filtered.length === 0 ? (
            <div className="surface-obsidian rounded-3xl p-8 text-center text-sm text-slate-400">
              No workshops match your selected filters.
            </div>
          ) : (
            filtered.map((s) => {
              const active = selectedCenter?.id === s.id;
              return (
                <div
                  key={s.id}
                  onClick={() => setSelectedId(s.id)}
                  className={`rounded-2xl p-5 transition-colors cursor-pointer border ${
                    active
                      ? 'liquid-glass border-sky-400/45'
                      : 'surface-obsidian hover:border-white/20'
                  }`}
                >
                  <div className="flex flex-wrap items-start justify-between gap-3">
                    <div className="space-y-1">
                      <div className="flex flex-wrap items-center gap-2 text-xs font-mono text-slate-400">
                        <span className="text-sky-300">{s.regionLabel}</span>
                        <span>·</span>
                        <span>
                          {s.partnershipStatus === 'verified_partner'
                            ? 'Verified Partner'
                            : s.partnershipStatus === 'pending_approval'
                              ? 'Pending Approval'
                              : 'Manual Directory'}
                        </span>
                      </div>
                      <h3 className="text-base font-display font-semibold text-white">{s.name}</h3>
                    </div>
                    {s.partnershipStatus === 'verified_partner' && (
                      <ShieldCheck className="w-4 h-4 text-sky-400 shrink-0" />
                    )}
                  </div>

                  <p className="mt-2 text-xs text-slate-400">{s.addressLabel}</p>

                  <div className="mt-3 pt-3 border-t border-white/[0.07] flex flex-wrap items-center justify-between gap-3 text-xs text-slate-300">
                    <div>
                      <span className="text-slate-500">Brands: </span>
                      {s.brands.join(', ')}
                    </div>
                    <div className="font-mono text-slate-400">
                      Channels: {s.channels.join(' / ')}
                    </div>
                  </div>
                </div>
              );
            })
          )}
        </div>
      </div>
    </div>
  );
};
