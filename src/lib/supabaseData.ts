import type {User as SupabaseAuthUser} from '@supabase/supabase-js';
import {ASSETS} from '../data/demoData';
import type {
  AIConversation,
  AppNotification,
  AppView,
  AuthUser,
  DispatchAnalysis,
  DispatchOutreachLog,
  DispatchRequest,
  DispatchStep,
  ExtraEstimateApproval,
  MaintenanceItem,
  PartnerApplication,
  RepairExpense,
  RepairQuote,
  ServiceCenter,
  UserRole,
  Vehicle,
  VehicleDocument,
} from '../types';
import {getSupabaseClient} from './supabase';

const UUID_REGEX = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

export function isUuid(value?: string | null): value is string {
  return Boolean(value && UUID_REGEX.test(value));
}

export function createUuid(): string {
  if (typeof crypto !== 'undefined' && typeof crypto.randomUUID === 'function') {
    return crypto.randomUUID();
  }
  return 'xxxxxxxx-xxxx-4xxx-yxxx-xxxxxxxxxxxx'.replace(/[xy]/g, (ch) => {
    const rand = (Math.random() * 16) | 0;
    const val = ch === 'x' ? rand : (rand & 0x3) | 0x8;
    return val.toString(16);
  });
}

function sanitizeStorageFileName(fileName: string): string {
  const base = fileName.replace(/[^a-zA-Z0-9._-]/g, '_').replace(/_{2,}/g, '_');
  return base.slice(0, 120) || 'file';
}

function normalizeRole(role?: string | null): UserRole {
  if (role === 'admin' || role === 'partner' || role === 'owner') return role;
  return 'owner';
}

function normalizePlan(plan?: string | null): 'free' | 'premium' | 'business' {
  if (plan === 'premium' || plan === 'business' || plan === 'free') return plan;
  return 'free';
}

/**
 * Loads the authoritative user profile from public.profiles (enforcing server-side RBAC),
 * with server-verified /api/auth/me fallback to prevent client session timing races.
 */
export async function fetchUserProfile(
  sbUser: SupabaseAuthUser,
  accessToken?: string
): Promise<AuthUser> {
  const fallback: AuthUser = {
    id: sbUser.id,
    email: sbUser.email || '',
    fullName:
      (typeof sbUser.user_metadata?.full_name === 'string' && sbUser.user_metadata.full_name.trim()) ||
      sbUser.email?.split('@')[0] ||
      'Owner',
    role: 'owner',
    city: (typeof sbUser.user_metadata?.city === 'string' && sbUser.user_metadata.city.trim()) || 'Київ',
    plan: 'free',
    emailVerified: Boolean(sbUser.email_confirmed_at),
    consentAcceptedAt: sbUser.created_at,
    createdAt: sbUser.created_at,
  };

  let serverUser: AuthUser | null = null;
  let serverProfileFound = false;

  if (accessToken) {
    try {
      const res = await fetch('/api/auth/me', {
        headers: {Authorization: `Bearer ${accessToken}`},
      });
      if (res.ok) {
        const json = (await res.json()) as {user?: AuthUser; profileFound?: boolean};
        if (json.user && json.user.id === sbUser.id) {
          serverProfileFound = Boolean(json.profileFound);
          serverUser = {
            ...fallback,
            ...json.user,
            role: normalizeRole(json.user.role),
            plan: normalizePlan(json.user.plan),
          };
          if (serverProfileFound && serverUser.role !== 'owner') {
            return serverUser;
          }
        }
      }
    } catch {
      // Fall through to direct Supabase query
    }
  }

  const sb = getSupabaseClient();
  if (!sb) return serverUser || fallback;

  try {
    const {data, error} = await sb
      .from('profiles')
      .select('id, email, full_name, city, role, subscription_plan, gdpr_consent_at, created_at')
      .eq('id', sbUser.id)
      .maybeSingle();

    if (error || !data) return serverUser || fallback;

    return {
      id: data.id,
      email: data.email || fallback.email,
      fullName: data.full_name || fallback.fullName,
      role: normalizeRole(data.role),
      city: data.city || fallback.city,
      plan: normalizePlan(data.subscription_plan),
      emailVerified: Boolean(sbUser.email_confirmed_at),
      consentAcceptedAt: data.gdpr_consent_at || data.created_at || fallback.consentAcceptedAt,
      createdAt: data.created_at || fallback.createdAt,
    };
  } catch {
    return serverUser || fallback;
  }
}

export async function getSignedFileUrl(
  bucket: 'vehicle-documents' | 'vehicle-media',
  filePath: string,
  expiresInSec = 3600
): Promise<string | null> {
  const sb = getSupabaseClient();
  if (!sb || !filePath) return null;
  const {data, error} = await sb.storage.from(bucket).createSignedUrl(filePath, expiresInSec);
  if (error || !data?.signedUrl) return null;
  return data.signedUrl;
}

export async function uploadVehicleMedia(
  userId: string,
  file: File
): Promise<{path: string; signedUrl: string | null}> {
  const sb = getSupabaseClient();
  if (!sb) throw new Error('SUPABASE_NOT_CONFIGURED');
  if (!file.type.startsWith('image/')) throw new Error('Only image files are allowed for vehicle media.');
  if (file.size > 15 * 1024 * 1024) throw new Error('Image exceeds 15 MB limit.');

  const path = `${userId}/${Date.now()}_${sanitizeStorageFileName(file.name)}`;
  const {error} = await sb.storage.from('vehicle-media').upload(path, file, {
    contentType: file.type,
    upsert: false,
  });
  if (error) throw new Error(error.message);

  const signedUrl = await getSignedFileUrl('vehicle-media', path, 7200);
  return {path, signedUrl};
}

export async function uploadVehicleDocument(
  userId: string,
  file: File
): Promise<{path: string}> {
  const sb = getSupabaseClient();
  if (!sb) throw new Error('SUPABASE_NOT_CONFIGURED');
  if (file.size > 10 * 1024 * 1024) throw new Error('Document exceeds 10 MB limit.');

  const path = `${userId}/${Date.now()}_${sanitizeStorageFileName(file.name)}`;
  const {error} = await sb.storage.from('vehicle-documents').upload(path, file, {
    contentType: file.type || 'application/octet-stream',
    upsert: false,
  });
  if (error) throw new Error(error.message);
  return {path};
}

export async function removeStoredFile(
  bucket: 'vehicle-documents' | 'vehicle-media',
  filePath?: string
): Promise<void> {
  const sb = getSupabaseClient();
  if (!sb || !filePath) return;
  await sb.storage.from(bucket).remove([filePath]).catch(() => {});
}

export interface SupabaseWorkspaceSnapshot {
  vehicles: Vehicle[];
  maintenance: MaintenanceItem[];
  expenses: RepairExpense[];
  documents: VehicleDocument[];
  serviceCenters: ServiceCenter[];
  dispatchRequests: DispatchRequest[];
  quotes: RepairQuote[];
  conversations: AIConversation[];
  notifications: AppNotification[];
  partnerApplications: PartnerApplication[];
}

export async function loadSupabaseWorkspace(): Promise<SupabaseWorkspaceSnapshot | null> {
  const sb = getSupabaseClient();
  if (!sb) return null;

  const [
    vehiclesRes,
    maintenanceRes,
    documentsRes,
    centersRes,
    dispatchRes,
    quotesRes,
    extraRes,
    conversationsRes,
    notificationsRes,
    partnerAppsRes,
  ] = await Promise.all([
    sb.from('vehicles').select('*').order('created_at', {ascending: false}),
    sb.from('maintenance_records').select('*').order('created_at', {ascending: false}),
    sb.from('vehicle_documents').select('*').order('created_at', {ascending: false}),
    sb.from('service_centers').select('*').order('created_at', {ascending: false}),
    sb.from('dispatch_requests').select('*').order('created_at', {ascending: false}),
    sb.from('repair_quotes').select('*').order('created_at', {ascending: false}),
    sb.from('extra_estimates').select('*').order('created_at', {ascending: false}),
    sb.from('ai_conversations').select('*').order('updated_at', {ascending: false}),
    sb.from('notifications').select('*').order('created_at', {ascending: false}),
    sb.from('partner_applications').select('*').order('created_at', {ascending: false}),
  ]);

  const rawVehicles = vehiclesRes.data || [];
  const vehicles: Vehicle[] = await Promise.all(
    rawVehicles.map(async (row) => {
      let resolvedPhotoUrl = row.photo_url || ASSETS.garageSedan;
      if (row.photo_path) {
        const signed = await getSignedFileUrl('vehicle-media', row.photo_path, 7200);
        if (signed) resolvedPhotoUrl = signed;
      }
      return {
        id: row.id,
        make: row.make,
        model: row.model,
        year: Number(row.year) || 2022,
        trim: row.trim || '',
        engineType: row.engine_type || '',
        engineVolume: row.engine_volume || '',
        powerHp: Number(row.power_hp) || 0,
        fuelType: row.fuel_type || 'Petrol',
        transmission: row.transmission || 'Automatic',
        mileageKm: Number(row.mileage_km) || 0,
        vin: row.vin || undefined,
        licensePlate: row.license_plate || undefined,
        photoUrl: resolvedPhotoUrl,
        photoPath: row.photo_path || undefined,
        isPrimary: Boolean(row.is_primary),
        isDemo: false,
      };
    })
  );

  const rawMaint = maintenanceRes.data || [];
  const maintenance: MaintenanceItem[] = [];
  const expenses: RepairExpense[] = [];

  for (const row of rawMaint) {
    if (row.record_type === 'scheduled_reminder') {
      maintenance.push({
        id: row.id,
        vehicleId: row.vehicle_id,
        category: (row.category || 'oil') as MaintenanceItem['category'],
        title: row.title,
        dueDate: row.due_date || new Date().toISOString().slice(0, 10),
        dueMileageKm: Number(row.due_mileage_km) || 0,
        status: (row.status || 'upcoming') as MaintenanceItem['status'],
        recommendationSource: (row.recommendation_source || 'owner_logged') as MaintenanceItem['recommendationSource'],
        notes: row.notes || '',
        lastPerformedDate: row.performed_at || undefined,
        isDemo: false,
      });
    } else {
      expenses.push({
        id: row.id,
        vehicleId: row.vehicle_id,
        date: row.performed_at || String(row.created_at || '').slice(0, 10),
        serviceCenter: row.service_center_name || 'Service Center',
        workType: row.title,
        partsUsed: row.parts_summary || '',
        costUah: Number(row.cost_amount) || 0,
        category: (row.category || 'repair') as RepairExpense['category'],
        warrantyInfo: row.warranty_info || undefined,
        isDemo: false,
      });
    }
  }

  const documents: VehicleDocument[] = (documentsRes.data || []).map((row) => ({
    id: row.id,
    vehicleId: row.vehicle_id || '',
    category: row.category as VehicleDocument['category'],
    title: row.title,
    fileName: row.file_name,
    filePath: row.file_path,
    uploadedAt: String(row.created_at || '').slice(0, 10),
    expiresAt: row.expires_at || undefined,
    sizeLabel: row.file_size_label || 'PDF',
    storageProvider: 'supabase_storage',
    isDemo: false,
  }));

  const serviceCenters: ServiceCenter[] = (centersRes.data || []).map((row, idx) => ({
    id: row.id,
    name: row.name,
    city: row.city,
    regionLabel: row.region_label || `${row.city} · Verified`,
    addressLabel: row.address,
    phone: row.phone || '',
    specializations: Array.isArray(row.specializations) ? row.specializations : [],
    brands: Array.isArray(row.brands) ? row.brands : [],
    partnershipStatus:
      row.partnership_status === 'verified_partner'
        ? 'verified_partner'
        : row.partnership_status === 'pending_approval'
          ? 'pending_approval'
          : 'directory_demo',
    ratingDisplay:
      row.verified_rating != null
        ? `${Number(row.verified_rating).toFixed(1)} / 5.0`
        : 'Verified Partner (External reviews pending)',
    ratingSource: row.rating_source || 'Supabase Directory',
    mapX: 30 + ((idx * 17) % 45),
    mapY: 32 + ((idx * 13) % 36),
    channels: (Array.isArray(row.channels) ? row.channels : ['portal', 'manual_phone']) as ServiceCenter['channels'],
    isDemo: false,
  }));

  const extraByRequest = new Map<string, ExtraEstimateApproval>();
  for (const row of extraRes.data || []) {
    if (!extraByRequest.has(row.request_id)) {
      extraByRequest.set(row.request_id, {
        id: row.id,
        title: row.title,
        additionalCostUah: Number(row.additional_cost) || 0,
        reason: row.reason,
        status: row.status as ExtraEstimateApproval['status'],
        isDemo: false,
      });
    }
  }

  const dispatchRequests: DispatchRequest[] = (dispatchRes.data || []).map((row) => ({
    id: row.id,
    vehicleId: row.vehicle_id,
    symptom: row.symptom_summary,
    locationCity: row.location_city,
    preferredTime: row.preferred_time || '',
    attachments: Array.isArray(row.media_paths) ? row.media_paths : [],
    currentStep: (row.current_step || 'intake') as DispatchStep,
    analysis: (row.ai_structured_brief || undefined) as DispatchAnalysis | undefined,
    matchedServiceIds: Array.isArray(row.matched_service_ids) ? row.matched_service_ids : [],
    outreachApprovedByOwner: Boolean(row.owner_outreach_approved),
    outreachLogs: (Array.isArray(row.outreach_logs) ? row.outreach_logs : []) as DispatchOutreachLog[],
    selectedQuoteId: row.selected_quote_id || undefined,
    bookingApprovedByOwner: Boolean(row.owner_booking_approved),
    repairStage: row.repair_stage || undefined,
    extraEstimate: extraByRequest.get(row.id),
    createdAt: String(row.created_at || '').slice(0, 10),
    isDemo: false,
  }));

  const quotes: RepairQuote[] = (quotesRes.data || []).map((row) => ({
    id: row.id,
    requestId: row.request_id,
    serviceCenterId: row.service_center_id || '',
    serviceName: row.service_name,
    address: row.address,
    contactPhone: row.contact_phone || '',
    specialization: row.specialization || '',
    diagnosticsCost: Number(row.diagnostics_cost) || 0,
    estimatedRepairCost: Number(row.estimated_repair_cost) || 0,
    partsCost: Number(row.parts_cost) || 0,
    laborCost: Number(row.labor_cost) || 0,
    currency: (row.currency === 'EUR' ? 'EUR' : 'UAH') as 'UAH' | 'EUR',
    etaDays: row.eta_days,
    warranty: row.warranty,
    partsType: row.parts_type || '',
    conditions: row.conditions || '',
    source: row.source_channel || 'Garage Partner Portal',
    receivedAt: String(row.received_at || row.created_at || '').slice(0, 16).replace('T', ' '),
    isDemo: false,
  }));

  const conversations: AIConversation[] = (conversationsRes.data || []).map((row) => ({
    id: row.id,
    vehicleId: row.vehicle_id || '',
    title: row.title,
    updatedAt: String(row.updated_at || '').slice(0, 16).replace('T', ' '),
    messages: Array.isArray(row.messages) ? row.messages : [],
  }));

  const notifications: AppNotification[] = (notificationsRes.data || []).map((row) => ({
    id: row.id,
    type: row.type as AppNotification['type'],
    title: row.title,
    body: row.body,
    timestamp: String(row.created_at || '').slice(11, 16) || 'Now',
    read: Boolean(row.is_read),
    targetView: (row.target_view || undefined) as AppView | undefined,
    isDemo: false,
  }));

  const partnerApplications: PartnerApplication[] = (partnerAppsRes.data || []).map((row) => ({
    id: row.id,
    name: row.name,
    city: row.city,
    address: row.address,
    phone: row.phone,
    email: row.email,
    specializations: Array.isArray(row.specializations) ? row.specializations : [],
    brands: Array.isArray(row.brands) ? row.brands : [],
    status: row.status as PartnerApplication['status'],
    submittedAt: String(row.created_at || '').slice(0, 10),
    isDemo: false,
  }));

  return {
    vehicles,
    maintenance,
    expenses,
    documents,
    serviceCenters,
    dispatchRequests,
    quotes,
    conversations,
    notifications,
    partnerApplications,
  };
}

// --- SUPABASE MUTATIONS ---

export async function sbInsertVehicle(userId: string, vehicle: Vehicle): Promise<void> {
  const sb = getSupabaseClient();
  if (!sb || !isUuid(vehicle.id)) return;
  if (vehicle.isPrimary) {
    await sb.from('vehicles').update({is_primary: false}).eq('owner_id', userId);
  }
  await sb.from('vehicles').insert({
    id: vehicle.id,
    owner_id: userId,
    make: vehicle.make,
    model: vehicle.model,
    year: vehicle.year,
    trim: vehicle.trim,
    engine_type: vehicle.engineType,
    engine_volume: vehicle.engineVolume,
    power_hp: vehicle.powerHp,
    fuel_type: vehicle.fuelType,
    transmission: vehicle.transmission,
    mileage_km: vehicle.mileageKm,
    vin: vehicle.vin || null,
    license_plate: vehicle.licensePlate || null,
    photo_path: vehicle.photoPath || null,
    photo_url: vehicle.photoPath ? null : vehicle.photoUrl,
    is_primary: vehicle.isPrimary,
  });
}

export async function sbUpdateVehicle(id: string, patch: Partial<Vehicle>): Promise<void> {
  const sb = getSupabaseClient();
  if (!sb || !isUuid(id)) return;
  const payload: Record<string, unknown> = {};
  if (patch.make !== undefined) payload.make = patch.make;
  if (patch.model !== undefined) payload.model = patch.model;
  if (patch.year !== undefined) payload.year = patch.year;
  if (patch.trim !== undefined) payload.trim = patch.trim;
  if (patch.engineType !== undefined) payload.engine_type = patch.engineType;
  if (patch.engineVolume !== undefined) payload.engine_volume = patch.engineVolume;
  if (patch.powerHp !== undefined) payload.power_hp = patch.powerHp;
  if (patch.fuelType !== undefined) payload.fuel_type = patch.fuelType;
  if (patch.transmission !== undefined) payload.transmission = patch.transmission;
  if (patch.mileageKm !== undefined) payload.mileage_km = patch.mileageKm;
  if (patch.vin !== undefined) payload.vin = patch.vin || null;
  if (patch.licensePlate !== undefined) payload.license_plate = patch.licensePlate || null;
  if (patch.photoPath !== undefined) {
    payload.photo_path = patch.photoPath || null;
    if (patch.photoPath) payload.photo_url = null;
  } else if (patch.photoUrl !== undefined) {
    payload.photo_url = patch.photoUrl;
  }
  if (patch.isPrimary !== undefined) payload.is_primary = patch.isPrimary;
  if (Object.keys(payload).length === 0) return;
  await sb.from('vehicles').update(payload).eq('id', id);
}

export async function sbDeleteVehicle(id: string): Promise<void> {
  const sb = getSupabaseClient();
  if (!sb || !isUuid(id)) return;
  await sb.from('vehicles').delete().eq('id', id);
}

export async function sbSetPrimaryVehicle(userId: string, id: string): Promise<void> {
  const sb = getSupabaseClient();
  if (!sb || !isUuid(id)) return;
  await sb.from('vehicles').update({is_primary: false}).eq('owner_id', userId);
  await sb.from('vehicles').update({is_primary: true}).eq('id', id).eq('owner_id', userId);
}

export async function sbInsertMaintenance(userId: string, item: MaintenanceItem): Promise<void> {
  const sb = getSupabaseClient();
  if (!sb || !isUuid(item.id) || !isUuid(item.vehicleId)) return;
  await sb.from('maintenance_records').insert({
    id: item.id,
    owner_id: userId,
    vehicle_id: item.vehicleId,
    record_type: 'scheduled_reminder',
    category: item.category,
    title: item.title,
    status: item.status,
    due_date: item.dueDate || null,
    due_mileage_km: item.dueMileageKm,
    notes: item.notes,
    recommendation_source: item.recommendationSource,
    performed_at: item.lastPerformedDate || null,
  });
}

export async function sbToggleMaintenanceComplete(
  id: string,
  nextStatus: MaintenanceItem['status'],
  performedDate?: string
): Promise<void> {
  const sb = getSupabaseClient();
  if (!sb || !isUuid(id)) return;
  await sb
    .from('maintenance_records')
    .update({status: nextStatus, performed_at: performedDate || null})
    .eq('id', id);
}

export async function sbInsertExpense(userId: string, exp: RepairExpense): Promise<void> {
  const sb = getSupabaseClient();
  if (!sb || !isUuid(exp.id) || !isUuid(exp.vehicleId)) return;
  await sb.from('maintenance_records').insert({
    id: exp.id,
    owner_id: userId,
    vehicle_id: exp.vehicleId,
    record_type: 'expense',
    category: exp.category,
    title: exp.workType,
    service_center_name: exp.serviceCenter,
    status: 'completed',
    performed_at: exp.date || null,
    cost_amount: exp.costUah,
    currency: 'UAH',
    parts_summary: exp.partsUsed,
    warranty_info: exp.warrantyInfo || null,
  });
}

export async function sbInsertDocument(userId: string, doc: VehicleDocument): Promise<void> {
  const sb = getSupabaseClient();
  if (!sb || !isUuid(doc.id)) return;
  await sb.from('vehicle_documents').insert({
    id: doc.id,
    owner_id: userId,
    vehicle_id: isUuid(doc.vehicleId) ? doc.vehicleId : null,
    category: doc.category,
    title: doc.title,
    file_name: doc.fileName,
    file_path: doc.filePath || `${userId}/${doc.fileName}`,
    file_size_label: doc.sizeLabel,
    expires_at: doc.expiresAt || null,
  });
}

export async function sbDeleteDocument(doc: VehicleDocument): Promise<void> {
  const sb = getSupabaseClient();
  if (!sb || !isUuid(doc.id)) return;
  await sb.from('vehicle_documents').delete().eq('id', doc.id);
  if (doc.filePath) {
    await removeStoredFile('vehicle-documents', doc.filePath);
  }
}

export async function sbInsertDispatchRequest(userId: string, req: DispatchRequest): Promise<void> {
  const sb = getSupabaseClient();
  if (!sb || !isUuid(req.id) || !isUuid(req.vehicleId)) return;
  await sb.from('dispatch_requests').insert({
    id: req.id,
    owner_id: userId,
    vehicle_id: req.vehicleId,
    symptom_summary: req.symptom,
    ai_structured_brief: req.analysis || null,
    location_city: req.locationCity,
    preferred_time: req.preferredTime,
    media_paths: req.attachments || [],
    current_step: req.currentStep,
    matched_service_ids: (req.matchedServiceIds || []).filter((sid) => isUuid(sid)),
    outreach_logs: req.outreachLogs || [],
    owner_outreach_approved: req.outreachApprovedByOwner,
    owner_booking_approved: req.bookingApprovedByOwner,
    selected_quote_id: isUuid(req.selectedQuoteId) ? req.selectedQuoteId : null,
    repair_stage: req.repairStage || null,
  });
}

export async function sbUpdateDispatchRequest(
  userId: string,
  id: string,
  patch: Partial<DispatchRequest>,
  fullAfter?: DispatchRequest
): Promise<void> {
  const sb = getSupabaseClient();
  if (!sb || !isUuid(id)) return;

  const payload: Record<string, unknown> = {};
  if (patch.currentStep !== undefined) payload.current_step = patch.currentStep;
  if (patch.analysis !== undefined) payload.ai_structured_brief = patch.analysis;
  if (patch.matchedServiceIds !== undefined) {
    payload.matched_service_ids = patch.matchedServiceIds.filter((sid) => isUuid(sid));
  }
  if (patch.outreachApprovedByOwner !== undefined) {
    payload.owner_outreach_approved = patch.outreachApprovedByOwner;
  }
  if (patch.outreachLogs !== undefined) payload.outreach_logs = patch.outreachLogs;
  if (patch.selectedQuoteId !== undefined) {
    payload.selected_quote_id = isUuid(patch.selectedQuoteId) ? patch.selectedQuoteId : null;
  }
  if (patch.bookingApprovedByOwner !== undefined) {
    payload.owner_booking_approved = patch.bookingApprovedByOwner;
  }
  if (patch.repairStage !== undefined) payload.repair_stage = patch.repairStage || null;

  if (Object.keys(payload).length > 0) {
    await sb.from('dispatch_requests').update(payload).eq('id', id);
  }

  // Record confirmed booking when owner explicitly approves booking
  if (patch.bookingApprovedByOwner === true && fullAfter && isUuid(fullAfter.selectedQuoteId)) {
    await sb.from('bookings').insert({
      request_id: id,
      quote_id: fullAfter.selectedQuoteId,
      owner_id: userId,
      scheduled_window: fullAfter.preferredTime || 'Owner Confirmed Window',
      status: 'confirmed',
    });
  }

  // Persist extra estimate approval/decline decision if applicable
  if (patch.extraEstimate && isUuid(patch.extraEstimate.id)) {
    await sb
      .from('extra_estimates')
      .update({
        status: patch.extraEstimate.status,
        owner_decided_at:
          patch.extraEstimate.status !== 'pending_owner' ? new Date().toISOString() : null,
      })
      .eq('id', patch.extraEstimate.id);
  }
}

export async function sbInsertQuote(userId: string, quote: RepairQuote): Promise<void> {
  const sb = getSupabaseClient();
  if (!sb || !isUuid(quote.id) || !isUuid(quote.requestId)) return;
  await sb.from('repair_quotes').insert({
    id: quote.id,
    request_id: quote.requestId,
    service_center_id: isUuid(quote.serviceCenterId) ? quote.serviceCenterId : null,
    partner_owner_id: userId,
    service_name: quote.serviceName,
    address: quote.address,
    contact_phone: quote.contactPhone,
    specialization: quote.specialization,
    diagnostics_cost: quote.diagnosticsCost,
    estimated_repair_cost: quote.estimatedRepairCost,
    parts_cost: quote.partsCost,
    labor_cost: quote.laborCost,
    currency: quote.currency,
    eta_days: quote.etaDays,
    warranty: quote.warranty,
    parts_type: quote.partsType,
    conditions: quote.conditions,
    source_channel: quote.source,
  });
}

export async function sbUpsertConversation(userId: string, conv: AIConversation): Promise<void> {
  const sb = getSupabaseClient();
  if (!sb || !isUuid(conv.id)) return;
  await sb.from('ai_conversations').upsert(
    {
      id: conv.id,
      owner_id: userId,
      vehicle_id: isUuid(conv.vehicleId) ? conv.vehicleId : null,
      title: conv.title,
      messages: conv.messages,
    },
    {onConflict: 'id'}
  );
}

export async function sbInsertNotification(userId: string, n: AppNotification): Promise<void> {
  const sb = getSupabaseClient();
  if (!sb || !isUuid(n.id)) return;
  await sb.from('notifications').insert({
    id: n.id,
    user_id: userId,
    type: n.type,
    title: n.title,
    body: n.body,
    target_view: n.targetView || null,
    is_read: n.read,
  });
}

export async function sbMarkNotificationRead(id: string): Promise<void> {
  const sb = getSupabaseClient();
  if (!sb || !isUuid(id)) return;
  await sb.from('notifications').update({is_read: true}).eq('id', id);
}

export async function sbMarkAllNotificationsRead(userId: string): Promise<void> {
  const sb = getSupabaseClient();
  if (!sb) return;
  await sb.from('notifications').update({is_read: true}).eq('user_id', userId).eq('is_read', false);
}

export async function sbInsertPartnerApplication(
  userId: string,
  app: PartnerApplication
): Promise<void> {
  const sb = getSupabaseClient();
  if (!sb || !isUuid(app.id)) return;
  await sb.from('partner_applications').insert({
    id: app.id,
    applicant_id: userId,
    name: app.name,
    city: app.city,
    address: app.address,
    phone: app.phone,
    email: app.email,
    specializations: app.specializations,
    brands: app.brands,
    status: 'pending',
  });
}
