import React, {useState} from 'react';
import {Car, Check, Edit3, Plus, Trash2, Upload, X} from 'lucide-react';
import {useApp} from '../context/AppContext';
import {ASSETS} from '../data/demoData';
import type {Vehicle} from '../types';

const EMPTY_FORM: Omit<Vehicle, 'id'> = {
  make: '',
  model: '',
  year: 2023,
  trim: '',
  engineType: '',
  engineVolume: '2.0L',
  powerHp: 200,
  fuelType: 'Petrol',
  transmission: 'Automatic',
  mileageKm: 0,
  vin: '',
  licensePlate: '',
  photoUrl: ASSETS.garageSedan,
  isPrimary: false,
  isDemo: false,
};

export const GarageView: React.FC = () => {
  const {
    t,
    vehicles,
    addVehicle,
    updateVehicle,
    deleteVehicle,
    setPrimaryVehicle,
    uploadVehiclePhotoFile,
    maintenance,
    expenses,
    documents,
    setView,
  } = useApp();

  const [selectedId, setSelectedId] = useState<string>(vehicles[0]?.id || '');
  const [passportTab, setPassportTab] = useState<'specs' | 'service' | 'expenses' | 'docs'>('specs');
  const [modalOpen, setModalOpen] = useState(false);
  const [editingId, setEditingId] = useState<string | null>(null);
  const [form, setForm] = useState<Omit<Vehicle, 'id'>>(EMPTY_FORM);
  const [uploadingPhoto, setUploadingPhoto] = useState(false);
  const [uploadError, setUploadError] = useState<string | null>(null);

  const selectedVehicle = vehicles.find((v) => v.id === selectedId) || vehicles[0] || null;

  const openAdd = () => {
    setEditingId(null);
    setUploadError(null);
    setForm({...EMPTY_FORM, isPrimary: vehicles.length === 0});
    setModalOpen(true);
  };

  const openEdit = (v: Vehicle) => {
    setEditingId(v.id);
    setUploadError(null);
    const {id: _id, ...rest} = v;
    setForm(rest);
    setModalOpen(true);
  };

  const handlePhotoUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    if (!file.type.startsWith('image/')) return;
    setUploadingPhoto(true);
    setUploadError(null);
    try {
      const uploaded = await uploadVehiclePhotoFile(file);
      setForm((prev) => ({
        ...prev,
        photoUrl: uploaded.photoUrl || prev.photoUrl,
        photoPath: uploaded.photoPath,
      }));
    } catch (err) {
      setUploadError((err as Error).message);
    } finally {
      setUploadingPhoto(false);
    }
  };

  const handleSave = (e: React.FormEvent) => {
    e.preventDefault();
    if (!form.make.trim() || !form.model.trim()) return;
    if (editingId) {
      updateVehicle(editingId, {...form, isDemo: false});
    } else {
      addVehicle({...form, isDemo: false});
    }
    setModalOpen(false);
  };

  const vehicleMaintenance = maintenance.filter((m) => selectedVehicle && m.vehicleId === selectedVehicle.id);
  const vehicleExpenses = expenses.filter((e) => selectedVehicle && e.vehicleId === selectedVehicle.id);
  const vehicleDocs = documents.filter((d) => selectedVehicle && d.vehicleId === selectedVehicle.id);

  return (
    <div className="space-y-8">
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4 border-b border-white/[0.07] pb-6">
        <div>
          <p className="text-xs font-mono text-sky-400">Digital Vehicle Passport</p>
          <h2 className="mt-1 text-2xl sm:text-3xl font-display font-semibold text-white">
            {t.nav.garage}
          </h2>
        </div>
        <button
          type="button"
          onClick={openAdd}
          className="liquid-btn-primary inline-flex items-center gap-2 px-5 py-2.5 rounded-xl text-xs font-medium cursor-pointer self-start sm:self-auto"
        >
          <Plus className="w-4 h-4" />
          <span>{t.common.add} Vehicle</span>
        </button>
      </div>

      {/* Vehicle Selector Strip */}
      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
        {vehicles.map((v) => {
          const active = selectedVehicle?.id === v.id;
          return (
            <button
              key={v.id}
              type="button"
              onClick={() => setSelectedId(v.id)}
              className={`rounded-2xl overflow-hidden text-left transition-all cursor-pointer border ${
                active
                  ? 'liquid-glass border-sky-400/50'
                  : 'surface-obsidian hover:border-white/20'
              }`}
            >
              <div className="relative h-36">
                <img
                  src={v.photoUrl}
                  alt={`${v.make} ${v.model}`}
                  referrerPolicy="no-referrer"
                  className="w-full h-full object-cover"
                />
                <div className="absolute inset-0 bg-gradient-to-t from-[#090C12] via-transparent to-transparent" />
              </div>
              <div className="p-4 space-y-1">
                <div className="flex items-center justify-between gap-2 text-xs font-mono">
                  <span className={v.isPrimary ? 'text-sky-300' : 'text-slate-500'}>
                    {v.isPrimary ? t.common.primary : v.year}
                  </span>
                  {v.isDemo && <span className="text-amber-300">{t.common.demoTag}</span>}
                </div>
                <div className="text-base font-display font-semibold text-white truncate">
                  {v.make} {v.model}
                </div>
                <div className="text-xs text-slate-400 font-mono tabular-nums">
                  {v.mileageKm.toLocaleString('uk-UA')} {t.common.km} · {v.engineVolume}
                </div>
              </div>
            </button>
          );
        })}
      </div>

      {/* Detailed Digital Vehicle Passport */}
      {selectedVehicle ? (
        <div className="surface-obsidian rounded-3xl overflow-hidden">
          <div className="grid grid-cols-1 lg:grid-cols-12">
            <div className="lg:col-span-5 relative min-h-[260px]">
              <img
                src={selectedVehicle.photoUrl}
                alt={`${selectedVehicle.make} ${selectedVehicle.model}`}
                referrerPolicy="no-referrer"
                className="w-full h-full object-cover"
              />
              <div className="absolute inset-0 bg-gradient-to-t from-[#090C12] via-transparent to-transparent lg:bg-gradient-to-r lg:from-transparent lg:to-[#090C12]" />
            </div>

            <div className="lg:col-span-7 p-6 sm:p-8 space-y-6">
              <div className="flex flex-wrap items-start justify-between gap-4">
                <div>
                  <div className="text-xs font-mono text-sky-300">
                    {selectedVehicle.year} · {selectedVehicle.trim || 'Standard'}
                    {selectedVehicle.isPrimary ? ` · ${t.common.primary}` : ''}
                  </div>
                  <h3 className="mt-1 text-2xl sm:text-3xl font-display font-semibold text-white">
                    {selectedVehicle.make} {selectedVehicle.model}
                  </h3>
                  <div className="mt-1 text-xs font-mono text-slate-400">
                    VIN: {selectedVehicle.vin || 'Not provided'} · Plate: {selectedVehicle.licensePlate || 'Not provided'}
                  </div>
                </div>

                <div className="flex flex-wrap items-center gap-2">
                  {!selectedVehicle.isPrimary && (
                    <button
                      type="button"
                      onClick={() => setPrimaryVehicle(selectedVehicle.id)}
                      className="liquid-btn-glass px-3 py-2 rounded-xl text-xs font-medium inline-flex items-center gap-1.5 cursor-pointer"
                    >
                      <Check className="w-3.5 h-3.5 text-sky-300" />
                      <span>{t.common.setPrimary}</span>
                    </button>
                  )}
                  <button
                    type="button"
                    onClick={() => openEdit(selectedVehicle)}
                    className="liquid-btn-glass px-3 py-2 rounded-xl text-xs font-medium inline-flex items-center gap-1.5 cursor-pointer"
                  >
                    <Edit3 className="w-3.5 h-3.5" />
                    <span>{t.common.edit}</span>
                  </button>
                  {vehicles.length > 1 && (
                    <button
                      type="button"
                      onClick={() => deleteVehicle(selectedVehicle.id)}
                      className="px-3 py-2 rounded-xl text-xs font-medium text-rose-300 border border-rose-500/30 hover:bg-rose-950/40 inline-flex items-center gap-1.5 cursor-pointer"
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                      <span>{t.common.delete}</span>
                    </button>
                  )}
                </div>
              </div>

              {/* Passport Section Switcher */}
              <div className="flex flex-wrap gap-1.5 border-b border-white/[0.08] pb-3">
                {(
                  [
                    ['specs', 'Technical Passport'],
                    ['service', `${t.nav.maintenance} (${vehicleMaintenance.length})`],
                    ['expenses', `${t.nav.expenses} (${vehicleExpenses.length})`],
                    ['docs', `${t.nav.documents} (${vehicleDocs.length})`],
                  ] as const
                ).map(([key, label]) => (
                  <button
                    key={key}
                    type="button"
                    onClick={() => setPassportTab(key)}
                    className={`px-3.5 py-2 rounded-xl text-xs font-medium transition-colors cursor-pointer ${
                      passportTab === key
                        ? 'bg-white/15 text-white'
                        : 'text-slate-400 hover:text-slate-200'
                    }`}
                  >
                    {label}
                  </button>
                ))}
              </div>

              {passportTab === 'specs' && (
                <div className="grid grid-cols-2 sm:grid-cols-3 gap-y-5 gap-x-4 text-sm">
                  <div>
                    <div className="text-xs text-slate-500">Mileage</div>
                    <div className="mt-1 font-mono text-white tabular-nums">
                      {selectedVehicle.mileageKm.toLocaleString('uk-UA')} {t.common.km}
                    </div>
                  </div>
                  <div>
                    <div className="text-xs text-slate-500">Engine Type</div>
                    <div className="mt-1 text-slate-200">{selectedVehicle.engineType}</div>
                  </div>
                  <div>
                    <div className="text-xs text-slate-500">Displacement & Power</div>
                    <div className="mt-1 font-mono text-slate-200 tabular-nums">
                      {selectedVehicle.engineVolume} · {selectedVehicle.powerHp} hp
                    </div>
                  </div>
                  <div>
                    <div className="text-xs text-slate-500">Fuel Type</div>
                    <div className="mt-1 text-slate-200">{selectedVehicle.fuelType}</div>
                  </div>
                  <div>
                    <div className="text-xs text-slate-500">Transmission</div>
                    <div className="mt-1 text-slate-200">{selectedVehicle.transmission}</div>
                  </div>
                  <div>
                    <div className="text-xs text-slate-500">Quick Action</div>
                    <button
                      type="button"
                      onClick={() => setView('dispatcher')}
                      className="mt-1 text-xs font-medium text-sky-300 hover:text-white cursor-pointer"
                    >
                      Launch AI Dispatcher →
                    </button>
                  </div>
                </div>
              )}

              {passportTab === 'service' && (
                <div className="divide-y divide-white/[0.07]">
                  {vehicleMaintenance.length === 0 ? (
                    <p className="text-sm text-slate-400">No maintenance items for this vehicle yet.</p>
                  ) : (
                    vehicleMaintenance.map((m) => (
                      <div key={m.id} className="py-3 flex items-center justify-between gap-4 text-sm">
                        <div>
                          <div className="text-white">{m.title}</div>
                          <div className="text-xs text-slate-400">
                            {m.recommendationSource === 'oem_schedule' ? 'OEM Factory' : 'AI Estimate'} · Due {m.dueDate}
                          </div>
                        </div>
                        <span className="font-mono text-xs text-sky-300 tabular-nums">
                          {m.dueMileageKm.toLocaleString('uk-UA')} {t.common.km}
                        </span>
                      </div>
                    ))
                  )}
                </div>
              )}

              {passportTab === 'expenses' && (
                <div className="divide-y divide-white/[0.07]">
                  {vehicleExpenses.length === 0 ? (
                    <p className="text-sm text-slate-400">No recorded expenses for this vehicle.</p>
                  ) : (
                    vehicleExpenses.map((e) => (
                      <div key={e.id} className="py-3 flex items-center justify-between gap-4 text-sm">
                        <div>
                          <div className="text-white">{e.workType}</div>
                          <div className="text-xs text-slate-400">
                            {e.date} · {e.serviceCenter}
                          </div>
                        </div>
                        <span className="font-mono text-white tabular-nums">
                          {e.costUah.toLocaleString('uk-UA')} {t.common.uah}
                        </span>
                      </div>
                    ))
                  )}
                </div>
              )}

              {passportTab === 'docs' && (
                <div className="divide-y divide-white/[0.07]">
                  {vehicleDocs.length === 0 ? (
                    <p className="text-sm text-slate-400">No documents linked to this vehicle.</p>
                  ) : (
                    vehicleDocs.map((d) => (
                      <div key={d.id} className="py-3 flex items-center justify-between gap-4 text-sm">
                        <div>
                          <div className="text-white">{d.title}</div>
                          <div className="text-xs text-slate-400">
                            {d.fileName} · {d.sizeLabel}
                          </div>
                        </div>
                        <span className="text-xs font-mono text-slate-400">{d.expiresAt || d.uploadedAt}</span>
                      </div>
                    ))
                  )}
                </div>
              )}
            </div>
          </div>
        </div>
      ) : (
        <div className="surface-obsidian rounded-3xl p-10 text-center space-y-4">
          <Car className="w-8 h-8 text-slate-500 mx-auto" />
          <p className="text-sm text-slate-400">Add your first vehicle to build its Digital Passport.</p>
        </div>
      )}

      {/* ADD / EDIT VEHICLE MODAL */}
      {modalOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/75 backdrop-blur-sm p-4 overflow-y-auto">
          <form
            onSubmit={handleSave}
            className="liquid-glass w-full max-w-2xl rounded-3xl p-6 sm:p-8 space-y-5 my-auto"
          >
            <div className="flex items-center justify-between border-b border-white/[0.08] pb-4">
              <h3 className="text-lg font-display font-semibold text-white">
                {editingId ? 'Edit Vehicle Passport' : 'Add Vehicle to Garage'}
              </h3>
              <button
                type="button"
                onClick={() => setModalOpen(false)}
                className="p-2 text-slate-400 hover:text-white cursor-pointer"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-3 gap-4 text-sm">
              <div>
                <label className="text-xs text-slate-400">Make *</label>
                <input
                  required
                  value={form.make}
                  onChange={(e) => setForm({...form, make: e.target.value})}
                  placeholder="Mercedes-Benz"
                  className="mt-1 w-full rounded-xl bg-[#070B12] border border-white/12 px-3 py-2.5 text-white focus:border-sky-400 focus:outline-none"
                />
              </div>
              <div>
                <label className="text-xs text-slate-400">Model *</label>
                <input
                  required
                  value={form.model}
                  onChange={(e) => setForm({...form, model: e.target.value})}
                  placeholder="E 300 4MATIC"
                  className="mt-1 w-full rounded-xl bg-[#070B12] border border-white/12 px-3 py-2.5 text-white focus:border-sky-400 focus:outline-none"
                />
              </div>
              <div>
                <label className="text-xs text-slate-400">Year *</label>
                <input
                  type="number"
                  required
                  min={1960}
                  max={2030}
                  value={form.year}
                  onChange={(e) => setForm({...form, year: Number(e.target.value)})}
                  className="mt-1 w-full rounded-xl bg-[#070B12] border border-white/12 px-3 py-2.5 font-mono text-white focus:border-sky-400 focus:outline-none"
                />
              </div>

              <div>
                <label className="text-xs text-slate-400">Trim / Package</label>
                <input
                  value={form.trim}
                  onChange={(e) => setForm({...form, trim: e.target.value})}
                  placeholder="AMG Line"
                  className="mt-1 w-full rounded-xl bg-[#070B12] border border-white/12 px-3 py-2.5 text-white focus:border-sky-400 focus:outline-none"
                />
              </div>
              <div>
                <label className="text-xs text-slate-400">Engine Type</label>
                <input
                  value={form.engineType}
                  onChange={(e) => setForm({...form, engineType: e.target.value})}
                  placeholder="2.0 Turbo I4"
                  className="mt-1 w-full rounded-xl bg-[#070B12] border border-white/12 px-3 py-2.5 text-white focus:border-sky-400 focus:outline-none"
                />
              </div>
              <div>
                <label className="text-xs text-slate-400">Engine Volume</label>
                <input
                  value={form.engineVolume}
                  onChange={(e) => setForm({...form, engineVolume: e.target.value})}
                  placeholder="2.0L"
                  className="mt-1 w-full rounded-xl bg-[#070B12] border border-white/12 px-3 py-2.5 font-mono text-white focus:border-sky-400 focus:outline-none"
                />
              </div>

              <div>
                <label className="text-xs text-slate-400">Power (HP)</label>
                <input
                  type="number"
                  min={0}
                  value={form.powerHp}
                  onChange={(e) => setForm({...form, powerHp: Number(e.target.value)})}
                  className="mt-1 w-full rounded-xl bg-[#070B12] border border-white/12 px-3 py-2.5 font-mono text-white focus:border-sky-400 focus:outline-none"
                />
              </div>
              <div>
                <label className="text-xs text-slate-400">Fuel Type</label>
                <select
                  value={form.fuelType}
                  onChange={(e) => setForm({...form, fuelType: e.target.value})}
                  className="mt-1 w-full rounded-xl bg-[#070B12] border border-white/12 px-3 py-2.5 text-white focus:border-sky-400 focus:outline-none"
                >
                  <option value="Petrol">Petrol</option>
                  <option value="Diesel">Diesel</option>
                  <option value="Hybrid">Hybrid</option>
                  <option value="Electric">Electric</option>
                  <option value="LPG / Petrol">LPG / Petrol</option>
                </select>
              </div>
              <div>
                <label className="text-xs text-slate-400">Transmission</label>
                <input
                  value={form.transmission}
                  onChange={(e) => setForm({...form, transmission: e.target.value})}
                  placeholder="Automatic 8AT"
                  className="mt-1 w-full rounded-xl bg-[#070B12] border border-white/12 px-3 py-2.5 text-white focus:border-sky-400 focus:outline-none"
                />
              </div>

              <div>
                <label className="text-xs text-slate-400">Mileage (km) *</label>
                <input
                  type="number"
                  min={0}
                  required
                  value={form.mileageKm}
                  onChange={(e) => setForm({...form, mileageKm: Number(e.target.value)})}
                  className="mt-1 w-full rounded-xl bg-[#070B12] border border-white/12 px-3 py-2.5 font-mono text-white focus:border-sky-400 focus:outline-none"
                />
              </div>
              <div>
                <label className="text-xs text-slate-400">VIN (optional)</label>
                <input
                  value={form.vin || ''}
                  onChange={(e) => setForm({...form, vin: e.target.value})}
                  placeholder="17-character VIN"
                  className="mt-1 w-full rounded-xl bg-[#070B12] border border-white/12 px-3 py-2.5 font-mono text-white focus:border-sky-400 focus:outline-none"
                />
              </div>
              <div>
                <label className="text-xs text-slate-400">License Plate (optional)</label>
                <input
                  value={form.licensePlate || ''}
                  onChange={(e) => setForm({...form, licensePlate: e.target.value})}
                  placeholder="AA 1234 KA"
                  className="mt-1 w-full rounded-xl bg-[#070B12] border border-white/12 px-3 py-2.5 font-mono text-white focus:border-sky-400 focus:outline-none"
                />
              </div>
            </div>

            {uploadError && (
              <div className="rounded-xl bg-rose-950/60 border border-rose-500/40 p-3 text-xs text-rose-200">
                {uploadError}
              </div>
            )}

            <div className="flex flex-wrap items-center justify-between gap-4 border-t border-white/[0.08] pt-4">
              <div className="flex items-center gap-3">
                <label className="liquid-btn-glass inline-flex items-center gap-2 px-3.5 py-2 rounded-xl text-xs font-medium cursor-pointer">
                  <Upload className="w-3.5 h-3.5" />
                  <span>{uploadingPhoto ? t.common.loading : 'Upload Photo'}</span>
                  <input
                    type="file"
                    accept="image/*"
                    disabled={uploadingPhoto}
                    onChange={(e) => void handlePhotoUpload(e)}
                    className="hidden"
                  />
                </label>
                <button
                  type="button"
                  onClick={() =>
                    setForm((prev) => ({
                      ...prev,
                      photoUrl:
                        prev.photoUrl === ASSETS.garageSedan ? ASSETS.garageSuv : ASSETS.garageSedan,
                    }))
                  }
                  className="text-xs text-slate-400 hover:text-white cursor-pointer"
                >
                  Switch Studio Preset
                </button>
              </div>

              <div className="flex items-center gap-3">
                <button
                  type="button"
                  onClick={() => setModalOpen(false)}
                  className="px-4 py-2.5 rounded-xl text-xs font-medium text-slate-400 hover:text-white cursor-pointer"
                >
                  {t.common.cancel}
                </button>
                <button
                  type="submit"
                  className="liquid-btn-primary px-6 py-2.5 rounded-xl text-xs font-semibold cursor-pointer"
                >
                  {t.common.save}
                </button>
              </div>
            </div>
          </form>
        </div>
      )}
    </div>
  );
};
