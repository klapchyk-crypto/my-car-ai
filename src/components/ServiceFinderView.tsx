import React, {useMemo, useState} from 'react';
import {Crosshair, MapPin, Phone, Search, ShieldCheck} from 'lucide-react';
import {useApp} from '../context/AppContext';

export const ServiceFinderView: React.FC = () => {
  const {t, serviceCenters, integrations, setView} = useApp();
  const [city, setCity] = useState('All');
  const [brand, setBrand] = useState('All');
  const [spec, setSpec] = useState('All');
  const [partnerOnly, setPartnerOnly] = useState(false);
  const [query, setQuery] = useState('');
  const [selectedId, setSelectedId] = useState<string>(serviceCenters[0]?.id || '');
  const [geoMessage, setGeoMessage] = useState<string | null>(null);

  const mapsStatus = integrations.find((i) => i.id === 'maps')?.status || 'not_configured';

  const cities = useMemo(
    () => ['All', ...Array.from(new Set(serviceCenters.map((s) => s.city)))],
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

  const handleNearMe = () => {
    if (!navigator.geolocation) {
      setGeoMessage('Browser geolocation is unavailable.');
      return;
    }
    setGeoMessage('Checking coordinates and server Maps adapter...');
    navigator.geolocation.getCurrentPosition(
      async (pos) => {
        const lat = pos.coords.latitude;
        const lng = pos.coords.longitude;
        try {
          const res = await fetch(
            `/api/services/nearby?lat=${encodeURIComponent(lat)}&lng=${encodeURIComponent(lng)}&city=${encodeURIComponent(city === 'All' ? '' : city)}`
          );
          const data = await res.json();
          if (data.status === 'connected' && Array.isArray(data.places) && data.places.length > 0) {
            setGeoMessage(
              `Google Places Live (${lat.toFixed(3)}, ${lng.toFixed(3)}): found ${data.places.length} nearby service centers (nearest: ${data.places[0].name}).`
            );
            return;
          }
          setGeoMessage(
            `Location captured (${lat.toFixed(3)}, ${lng.toFixed(3)}). ${data.message || 'Connect GOOGLE_MAPS_API_KEY for live Google Places search.'}`
          );
        } catch {
          setGeoMessage(
            `Location captured (${lat.toFixed(3)}, ${lng.toFixed(3)}). Connect GOOGLE_MAPS_API_KEY for live distance sorting.`
          );
        }
      },
      () => {
        setGeoMessage('Location permission declined. Filter manually by city.');
      }
    );
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4 border-b border-white/[0.07] pb-6">
        <div className="space-y-1">
          <p className="text-xs font-mono text-sky-400">
            Ukraine Network · Maps Adapter: {mapsStatus === 'connected' ? 'Connected' : 'Not configured (Schematic DEMO Map)'}
          </p>
          <h2 className="text-2xl sm:text-3xl font-display font-semibold text-white">
            {t.nav.services}
          </h2>
          <p className="text-sm text-slate-400">
            Verified partner directory and demo preview. No fabricated ratings or invented street addresses are shown.
          </p>
        </div>

        <button
          type="button"
          onClick={handleNearMe}
          className="liquid-btn-glass inline-flex items-center gap-2 px-4 py-2.5 rounded-xl text-xs font-medium cursor-pointer self-start sm:self-auto"
        >
          <Crosshair className="w-3.5 h-3.5 text-sky-300" />
          <span>Near Me</span>
        </button>
      </div>

      {geoMessage && (
        <div className="rounded-xl bg-sky-950/40 border border-sky-400/30 px-4 py-3 text-xs text-sky-100">
          {geoMessage}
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
