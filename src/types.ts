export type Language = 'uk' | 'ru' | 'de' | 'en';

export type AppView =
  | 'landing'
  | 'auth'
  | 'dashboard'
  | 'garage'
  | 'ai'
  | 'dispatcher'
  | 'compare'
  | 'services'
  | 'maintenance'
  | 'expenses'
  | 'parts'
  | 'documents'
  | 'notifications'
  | 'partner'
  | 'admin';

export type UserRole = 'owner' | 'partner' | 'admin';

export interface AuthUser {
  id: string;
  email: string;
  fullName: string;
  role: UserRole;
  city: string;
  plan: 'free' | 'premium' | 'business';
  emailVerified: boolean;
  consentAcceptedAt: string;
  createdAt: string;
}

export interface Vehicle {
  id: string;
  make: string;
  model: string;
  year: number;
  trim: string;
  engineType: string;
  engineVolume: string;
  powerHp: number;
  fuelType: string;
  transmission: string;
  mileageKm: number;
  vin?: string;
  licensePlate?: string;
  photoUrl: string;
  photoPath?: string;
  isPrimary: boolean;
  isDemo?: boolean;
}

export interface MaintenanceItem {
  id: string;
  vehicleId: string;
  category: 'oil' | 'brakes' | 'filters' | 'tires' | 'battery' | 'fluids' | 'inspection';
  title: string;
  dueDate: string;
  dueMileageKm: number;
  status: 'upcoming' | 'due_soon' | 'overdue' | 'completed';
  recommendationSource: 'oem_schedule' | 'ai_estimate' | 'owner_logged';
  notes: string;
  lastPerformedDate?: string;
  isDemo?: boolean;
}

export interface RepairExpense {
  id: string;
  vehicleId: string;
  date: string;
  serviceCenter: string;
  workType: string;
  partsUsed: string;
  costUah: number;
  category: 'repair' | 'maintenance' | 'parts' | 'diagnostics' | 'tires';
  receiptName?: string;
  warrantyInfo?: string;
  isDemo?: boolean;
}

export interface VehicleDocument {
  id: string;
  vehicleId: string;
  category: 'registration' | 'insurance' | 'technical' | 'invoice' | 'receipt' | 'service_history' | 'warranty';
  title: string;
  fileName: string;
  uploadedAt: string;
  expiresAt?: string;
  sizeLabel: string;
  filePath?: string;
  storageProvider: 'local_preview' | 'supabase_storage';
  isDemo?: boolean;
}

export interface ServiceCenter {
  id: string;
  name: string;
  city: string;
  regionLabel: string;
  addressLabel: string;
  phone: string;
  specializations: string[];
  brands: string[];
  partnershipStatus: 'verified_partner' | 'pending_approval' | 'directory_demo';
  ratingDisplay: string;
  ratingSource: string;
  mapX: number;
  mapY: number;
  channels: Array<'portal' | 'manual_phone' | 'telegram' | 'viber'>;
  isDemo: boolean;
}

export interface RepairQuote {
  id: string;
  requestId: string;
  serviceCenterId: string;
  serviceName: string;
  address: string;
  contactPhone: string;
  specialization: string;
  diagnosticsCost: number;
  estimatedRepairCost: number;
  partsCost: number;
  laborCost: number;
  currency: 'UAH' | 'EUR';
  etaDays: string;
  warranty: string;
  partsType: string;
  conditions: string;
  source: string;
  receivedAt: string;
  isDemo: boolean;
}

export type DispatchStep =
  | 'intake'
  | 'analysis'
  | 'matching'
  | 'outreach'
  | 'quotes'
  | 'approval'
  | 'tracking';

export interface DispatchAnalysis {
  structuredBrief: string;
  urgency: 'low' | 'medium' | 'high' | 'critical';
  safetyWarning: string;
  suspectedSystems: string[];
  clarifyingQuestions: string[];
  recommendedSpecializations: string[];
  outreachMessageDraft: string;
  diagnosticChecklist: string[];
}

export interface DispatchOutreachLog {
  id: string;
  serviceName: string;
  channel: string;
  status: 'not_sent_unconfigured' | 'demo_simulated' | 'manual_ready' | 'partner_portal_sent';
  note: string;
  timestamp: string;
}

export interface ExtraEstimateApproval {
  id: string;
  title: string;
  additionalCostUah: number;
  reason: string;
  status: 'pending_owner' | 'approved' | 'declined';
  isDemo: boolean;
}

export interface DispatchRequest {
  id: string;
  vehicleId: string;
  symptom: string;
  locationCity: string;
  preferredTime: string;
  attachments: string[];
  currentStep: DispatchStep;
  analysis?: DispatchAnalysis;
  matchedServiceIds: string[];
  outreachApprovedByOwner: boolean;
  outreachLogs: DispatchOutreachLog[];
  selectedQuoteId?: string;
  bookingApprovedByOwner: boolean;
  repairStage?: 'scheduled' | 'diagnostics' | 'awaiting_extra_approval' | 'in_progress' | 'ready';
  extraEstimate?: ExtraEstimateApproval;
  createdAt: string;
  isDemo: boolean;
}

export interface ChatMessageSource {
  title?: string;
  url: string;
}

export interface ChatMessage {
  id: string;
  role: 'user' | 'assistant';
  text: string;
  timestamp: string;
  attachments?: Array<{name: string; type: string}>;
  sources?: ChatMessageSource[];
  toolsUsed?: string[];
  error?: boolean;
}

export interface AIConversation {
  id: string;
  vehicleId: string;
  title: string;
  updatedAt: string;
  messages: ChatMessage[];
}

export interface AppNotification {
  id: string;
  type: 'quote' | 'repair_status' | 'extra_estimate' | 'maintenance' | 'document' | 'booking';
  title: string;
  body: string;
  timestamp: string;
  read: boolean;
  targetView?: AppView;
  isDemo?: boolean;
}

export interface PartListing {
  id: string;
  name: string;
  category: string;
  manufacturer: string;
  sku: string;
  priceUah: number;
  supplier: string;
  compatibilityStatus: 'requires_vin_catalog' | 'demo_reference';
  targetVehicle: string;
  isDemo: boolean;
}

export interface IntegrationStatusItem {
  id: string;
  name: string;
  category: 'ai' | 'database' | 'voice' | 'messaging' | 'maps' | 'payments' | 'parts';
  status: 'connected' | 'not_configured' | 'browser_only';
  requiredEnv: string[];
  description: string;
  setupHint: string;
  lastCheckedAt: string;
}

export interface PartnerApplication {
  id: string;
  name: string;
  city: string;
  address: string;
  phone: string;
  email: string;
  specializations: string[];
  brands: string[];
  status: 'pending' | 'approved' | 'rejected';
  submittedAt: string;
  isDemo?: boolean;
}
