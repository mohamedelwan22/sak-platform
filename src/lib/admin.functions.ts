import { adminDataApi } from "@/api/admin-data.api";

export interface AdminStats {
  investors: number;
  pendingKyc: number;
  pendingDeposits: number;
  pendingWithdrawals: number;
  lands: number;
  totalSakInvested: number;
  aumUsd: number;
  sakPrice: number;
}

export interface AdminKycItem {
  id: string;
  userId: string;
  document_type: string;
  front_image_path: string | null;
  back_image_path: string | null;
  selfie_image_path: string | null;
  status: string;
  admin_notes: string | null;
  reviewed_by: string | null;
  reviewed_at: string | null;
  created_at: string;
  updated_at: string;
  profile?: { full_name: string; email: string };
}

export interface AdminPaymentItem {
  id: string;
  userId: string;
  type: string;
  method: string;
  usd_amount: string | number;
  currency: string;
  sak_amount: string | number | null;
  proof_path: string | null;
  status: string;
  admin_notes: string | null;
  rejection_reason: string | null;
  created_at: string;
  updated_at: string;
  profile?: { full_name: string; email: string };
}

export async function adminListKyc(status: string): Promise<AdminKycItem[]> {
  const res = await adminDataApi.kycList({ status });
  const body = res.data.data as { data: AdminKycItem[]; total: number };
  return body.data ?? [];
}

export async function adminReviewKyc(input: { id: string; approve: boolean; reason?: string }) {
  if (input.approve) {
    const res = await adminDataApi.kycApprove(input.id);
    return res.data.data;
  }
  const res = await adminDataApi.kycReject(input.id, { adminNotes: input.reason });
  return res.data.data;
}

export async function adminListPayments(type: string): Promise<AdminPaymentItem[]> {
  const res = await adminDataApi.paymentList({ type });
  const body = res.data.data as { data: AdminPaymentItem[]; total: number };
  return body.data ?? [];
}

export async function adminReviewPayment(input: { id: string; approve: boolean; reason?: string }) {
  if (input.approve) {
    const res = await adminDataApi.paymentApprove(input.id);
    return res.data.data;
  }
  const res = await adminDataApi.paymentReject(input.id, { adminNotes: input.reason });
  return res.data.data;
}

export interface AdminLandItem {
  id: string;
  project_id: string | null;
  title_ar: string;
  title_en: string;
  description_ar: string;
  description_en: string;
  asset_type: string;
  country: string;
  city: string;
  area_m2: string | number;
  total_sak_inventory: string | number;
  available_sak: string | number;
  sold_sak: number;
  holding_count: number;
  maturity_months: number;
  expected_roi: string | number;
  risk_level: string;
  cover_image_url: string | null;
  gallery: unknown[];
  documents: unknown[];
  lat: string | number | null;
  lng: string | number | null;
  status: string;
  use_type: string | null;
  cultivation_status: string | null;
  acquisition_date: string | null;
  public_details_url: string | null;
  google_maps_url: string | null;
  asset_type_id?: string | null;
  unit_count?: string | number;
  unit_price_sak?: string | number;
  min_investment_units?: string | number;
  pricing_strategy?: string;
  financial_config_state?: string;
  investment_start_date?: string | null;
  investment_closing_date?: string | null;
  investment_status?: string;
  available_units?: string | number;
  created_at: string;
  updated_at: string;
  _count?: { holdings: number };
  project?: { id: string; titleAr: string; titleEn: string } | null;
}

export async function adminListLands(params?: {
  search?: string;
  status?: string;
  assetType?: string;
  projectId?: string;
  page?: number;
  limit?: number;
}): Promise<{
  data: AdminLandItem[];
  total: number;
  page: number;
  limit: number;
  totalPages: number;
}> {
  const res = await adminDataApi.landList(params);
  return res.data.data;
}

export async function adminGetLand(id: string): Promise<AdminLandItem> {
  const res = await adminDataApi.landGetById(id);
  return res.data.data;
}

function asFiniteNumber(value: unknown, fallback: number): number {
  if (value === null || value === undefined || value === "") return fallback;
  const parsed = typeof value === "number" ? value : Number(value);
  return Number.isFinite(parsed) ? parsed : fallback;
}

function asPositiveNumber(value: unknown, fallback: number): number {
  const parsed = asFiniteNumber(value, fallback);
  return parsed > 0 ? parsed : fallback;
}

function asOptionalDate(value: unknown): string | null {
  if (typeof value !== "string") return null;
  const trimmed = value.trim();
  return /^\d{4}-\d{2}-\d{2}$/.test(trimmed) ? trimmed : null;
}

export async function adminSaveLand(data: Record<string, unknown>) {
  const totalSakInventory = asFiniteNumber(data.total_sak_inventory ?? data.totalSakInventory, 0);
  const availableSak = asFiniteNumber(data.available_sak ?? data.availableSak, totalSakInventory);
  const unitPriceSak = asPositiveNumber(data.unit_price_sak ?? data.unitPriceSak, 1);
  const unitCount = asPositiveNumber(
    data.unit_count ?? data.unitCount,
    unitPriceSak > 0 ? totalSakInventory / unitPriceSak || 1 : 1,
  );
  const minInvestmentUnits = Math.max(
    1,
    Math.floor(asPositiveNumber(data.minimum_units ?? data.minInvestmentUnits, 1)),
  );

  const payload: Record<string, unknown> = {
    titleAr: String(data.title_ar ?? ""),
    titleEn: String(data.title_en ?? ""),
    descriptionAr: String(data.description_ar ?? ""),
    descriptionEn: String(data.description_en ?? ""),
    assetType: String(data.asset_type ?? "land").trim().toLowerCase() || "land",
    country: String(data.country ?? ""),
    city: String(data.city ?? ""),
    areaM2: asFiniteNumber(data.area_m2, 0),
    totalSakInventory,
    availableSak,
    maturityMonths: Math.max(1, Math.floor(asFiniteNumber(data.maturity_months, 12))),
    expectedRoi: asFiniteNumber(data.expected_roi, 0),
    riskLevel: String(data.risk_level ?? "low"),
    coverImageUrl: data.cover_image_url || null,
    gallery: Array.isArray(data.gallery) ? data.gallery : [],
    documents: Array.isArray(data.documents) ? data.documents : [],
    lat: data.lat === null || data.lat === undefined || data.lat === "" ? null : asFiniteNumber(data.lat, 0),
    lng: data.lng === null || data.lng === undefined || data.lng === "" ? null : asFiniteNumber(data.lng, 0),
    status: String(data.status ?? "draft"),
    projectId: data.project_id || null,
    useType: data.use_type || null,
    cultivationStatus: data.cultivation_status || null,
    acquisitionDate: asOptionalDate(data.acquisition_date),
    publicDetailsUrl: data.public_details_url || null,
    googleMapsUrl: data.google_maps_url || null,
    unitCount,
    unitPriceSak,
    minInvestmentUnits,
    pricingStrategy: String(data.pricing_strategy ?? "sak_per_unit"),
    financialConfigState: String(data.financial_config_state ?? "configured"),
    investmentStartDate: asOptionalDate(data.investment_start_date),
    investmentClosingDate: asOptionalDate(data.investment_closing_date),
    investmentStatus:
      data.investment_status ?? (String(data.status ?? "draft") === "draft" ? "draft" : "active"),
  };

  // Avoid sending invalid lat/lng when they were intentionally empty.
  if (data.lat === null || data.lat === undefined || data.lat === "") payload.lat = null;
  if (data.lng === null || data.lng === undefined || data.lng === "") payload.lng = null;

  if (data.id) {
    const res = await adminDataApi.landUpdate(data.id as string, payload);
    return res.data.data;
  }
  const res = await adminDataApi.landSave(payload);
  return res.data.data;
}

export async function adminDeleteLand(id: string) {
  const res = await adminDataApi.landDelete(id);
  return res.data.data;
}

export interface AdminChartData {
  months: string[];
  deposits: number[];
  withdrawals: number[];
  registrations: number[];
  transactions: number[];
}

export interface AdminActivity {
  id: string;
  action: string;
  entityType: string;
  entityId: string | null;
  actorEmail: string;
  actorRole: string;
  createdAt: string;
  success: boolean;
}

export interface AdminStatsExtended extends AdminStats {
  activeInvestors: number;
  approvedKycCount: number;
  rejectedKycCount: number;
  walletBalanceSum: number;
  totalTransactions: number;
  approvedDeposits: number;
  approvedWithdrawals: number;
  totalPaymentVolume: number;
  monthlyDeposits: number;
  monthlyWithdrawals: number;
  monthlyRegistrations: number;
  totalCountries: number;
  totalCities: number;
  totalProjects: number;
  totalHoldings: number;
}

export async function adminStatsExtended(): Promise<AdminStatsExtended> {
  const res = await adminDataApi.stats();
  const d = res.data.data as Record<string, unknown>;
  return {
    investors: d.investorCount as number,
    pendingKyc: d.pendingKycCount as number,
    pendingDeposits: d.pendingDeposits as number,
    pendingWithdrawals: d.pendingWithdrawals as number,
    lands: d.totalLands as number,
    totalSakInvested: d.totalSakInvested as number,
    aumUsd: d.portfolioValueUsd as number,
    sakPrice: d.sakPrice as number,
    activeInvestors: d.activeInvestors as number,
    approvedKycCount: d.approvedKycCount as number,
    rejectedKycCount: d.rejectedKycCount as number,
    walletBalanceSum: d.walletBalanceSum as number,
    totalTransactions: d.totalTransactions as number,
    approvedDeposits: d.approvedDeposits as number,
    approvedWithdrawals: d.approvedWithdrawals as number,
    totalPaymentVolume: d.totalPaymentVolume as number,
    monthlyDeposits: d.monthlyDeposits as number,
    monthlyWithdrawals: d.monthlyWithdrawals as number,
    monthlyRegistrations: d.monthlyRegistrations as number,
    totalCountries: d.totalCountries as number,
    totalCities: d.totalCities as number,
    totalProjects: d.totalProjects as number,
    totalHoldings: d.totalHoldings as number,
  };
}

export async function adminChartData(): Promise<AdminChartData> {
  const res = await adminDataApi.chartData();
  return res.data.data as AdminChartData;
}

/** Server-side paginated envelope returned by GET /admin/activity. */
export interface AdminActivityPage {
  items: AdminActivity[];
  page: number;
  limit: number;
  total: number;
  totalPages: number;
  hasNext: boolean;
  hasPrevious: boolean;
}

export async function adminActivity(page = 1, limit = 10): Promise<AdminActivityPage> {
  const res = await adminDataApi.activity({ page, limit });
  const d = res.data.data as Partial<AdminActivityPage> | undefined;
  const items = Array.isArray(d?.items) ? d.items : [];
  return {
    items,
    page: d?.page ?? page,
    limit: d?.limit ?? limit,
    total: d?.total ?? items.length,
    totalPages: d?.totalPages ?? 1,
    hasNext: d?.hasNext ?? false,
    hasPrevious: d?.hasPrevious ?? false,
  };
}

export async function adminExportCsv(entity: string, params?: Record<string, string>) {
  const res = await adminDataApi.exportCsv(entity, params);
  return res.data;
}

// Admin Projects

export interface AdminProjectItem {
  id: string;
  title_ar: string;
  title_en: string;
  description_ar: string;
  description_en: string;
  country: string;
  city: string;
  cover_image_url: string | null;
  gallery: unknown[];
  documents: unknown[];
  status: string;
  risk_level: string;
  expected_roi: string | number;
  sort_order: number;
  created_at: string;
  updated_at: string;
  _count?: { lands: number };
}

export async function adminListProjects(params?: {
  search?: string;
  status?: string;
  page?: number;
  limit?: number;
}): Promise<{
  data: AdminProjectItem[];
  total: number;
  page: number;
  limit: number;
  totalPages: number;
}> {
  const res = await adminDataApi.projectList(params);
  const raw = res.data.data;
  const mapped = (raw.data ?? []).map((p: Record<string, unknown>) => ({
    id: p.id,
    title_ar: p.titleAr,
    title_en: p.titleEn,
    description_ar: p.descriptionAr ?? "",
    description_en: p.descriptionEn ?? "",
    country: p.country,
    city: p.city ?? "",
    cover_image_url: p.coverImageUrl ?? null,
    gallery: p.gallery ?? [],
    documents: p.documents ?? [],
    status: p.status,
    risk_level: p.riskLevel,
    expected_roi: p.expectedRoi,
    sort_order: p.sortOrder,
    created_at: p.createdAt,
    updated_at: p.updatedAt,
    _count: p._count,
  }));
  return {
    data: mapped,
    total: raw.total,
    page: raw.page,
    limit: raw.limit,
    totalPages: raw.totalPages,
  };
}

export async function adminSaveProject(data: Record<string, unknown>) {
  const payload: Record<string, unknown> = {
    titleAr: data.title_ar,
    titleEn: data.title_en,
    country: data.country,
    city: data.city || "",
    descriptionAr: data.description_ar || "",
    descriptionEn: data.description_en || "",
    coverImageUrl: data.cover_image_url || null,
    status: data.status,
    riskLevel: data.risk_level,
    expectedRoi: Number(data.expected_roi),
    sortOrder: Number(data.sort_order),
  };
  if (data.id) {
    const res = await adminDataApi.projectUpdate(data.id as string, payload);
    return res.data.data;
  }
  const res = await adminDataApi.projectSave(payload);
  return res.data.data;
}

export async function adminDeleteProject(id: string) {
  const res = await adminDataApi.projectDelete(id);
  return res.data.data;
}

// Admin Gold

export interface AdminGoldPriceItem {
  id: string;
  gram_price_usd: string | number;
  price_per_ounce: string | number;
  currency: string;
  source: string;
  fetched_at: string;
  created_at: string;
}

export async function adminListGoldPrices(params?: { page?: number; limit?: number }): Promise<{
  data: AdminGoldPriceItem[];
  total: number;
  page: number;
  limit: number;
  totalPages: number;
}> {
  const res = await adminDataApi.goldList(params);
  const raw = res.data.data;
  const mapped = (raw.data ?? []).map((p: Record<string, unknown>) => ({
    id: p.id,
    gram_price_usd: p.gramPriceUsd,
    price_per_ounce: p.pricePerOunce ?? p.gramPriceUsd,
    currency: p.currency ?? "USD",
    source: p.source ?? "manual",
    fetched_at: p.fetchedAt ?? p.createdAt,
    created_at: p.createdAt,
  }));
  return {
    data: mapped,
    total: raw.total,
    page: raw.page,
    limit: raw.limit,
    totalPages: raw.totalPages,
  };
}

export async function adminCreateGoldPrice(data: { gram_price_usd: number; source?: string }) {
  const payload = { gramPriceUsd: data.gram_price_usd, source: data.source || "manual" };
  const res = await adminDataApi.goldCreate(payload);
  return res.data.data;
}

export async function adminDeleteGoldPrice(id: string) {
  const res = await adminDataApi.goldDelete(id);
  return res.data.data;
}

export async function adminGoldStatistics(period?: string): Promise<unknown> {
  const res = await adminDataApi.goldStatistics({ period });
  return res.data.data;
}

// Admin Gold Market Controls (Phase 07)

export interface AdminMarketStatus {
  price: {
    gold: { symbol: string; pricePerOunce: string; pricePerGram: string; currency: string };
    sak: { goldWeightGrams: string; priceUSD: string; sellFeePercent: string };
    source: string;
    sourceUpdatedAt: string | null;
    fetchedAt: string;
    updatedAt: string;
    isStale: boolean;
  } | null;
  provider: {
    provider: string;
    cache: { active: boolean; expiresAt: string | null; secondsUntilExpiry: number };
    lastSuccessAt: string | null;
    lastAttemptAt: string | null;
    lastError: string | null;
    lastErrorAt: string | null;
    consecutiveFailures: number;
  };
}

export async function adminMarketStatus(): Promise<AdminMarketStatus> {
  const res = await adminDataApi.marketStatus();
  return res.data.data;
}

export async function adminMarketRefresh(): Promise<void> {
  await adminDataApi.marketRefresh();
}

export async function adminMarketOverride(input: {
  pricePerOunce: number;
  reason: string;
}): Promise<void> {
  await adminDataApi.marketOverride(input);
}

// Admin SAK Config

export interface AdminSakConfigItem {
  id: string;
  sak_to_gold_ratio: string | number;
  sell_fee_percent: string | number;
  effective_from: string;
  created_at: string;
}

export async function adminListSakConfigs(): Promise<AdminSakConfigItem[]> {
  const res = await adminDataApi.sakConfigAll();
  const d = res.data.data;
  const list = Array.isArray(d) ? d : (d.data ?? []);
  return list.map((c: Record<string, unknown>) => ({
    id: c.id,
    sak_to_gold_ratio: c.sakToGoldRatio,
    sell_fee_percent: c.sellFeePercent,
    effective_from: c.effectiveFrom,
    created_at: c.createdAt,
  }));
}

export async function adminSaveSakConfig(data: Record<string, unknown>) {
  const payload: Record<string, unknown> = {
    sakToGoldRatio: Number(data.sak_to_gold_ratio),
    sellFeePercent: Number(data.sell_fee_percent),
    effectiveFrom: data.effective_from,
  };
  if (data.id) {
    const res = await adminDataApi.sakConfigUpdate(data.id as string, payload);
    return res.data.data;
  }
  const res = await adminDataApi.sakConfigSave(payload);
  return res.data.data;
}

export async function adminDeleteSakConfig(id: string) {
  const res = await adminDataApi.sakConfigDelete(id);
  return res.data.data;
}

// Admin Asset Types & Dynamic Fields

export interface AssetTypeFieldDef {
  id: string;
  fieldKey: string;
  labelEn: string;
  labelAr: string;
  fieldType: string;
  isRequired: boolean;
  isSearchable: boolean;
  isFilterable: boolean;
  isPublic: boolean;
  isArchived?: boolean;
  placeholderEn?: string | null;
  placeholderAr?: string | null;
  descriptionEn?: string | null;
  descriptionAr?: string | null;
  validationRules?: { min?: number; max?: number; pattern?: string } | null;
  options: Array<Record<string, unknown>> | null;
  sortOrder: number;
}

export interface AssetTypeDetail {
  id: string;
  slug: string;
  nameEn: string;
  nameAr: string;
  descriptionEn: string | null;
  descriptionAr: string | null;
  isSystem: boolean;
  isActive: boolean;
  isArchived?: boolean;
  sortOrder: number;
  assetCount?: number;
  createdAt: string;
  fields: AssetTypeFieldDef[];
}

export interface AssetFieldValue {
  fieldKey: string;
  labelEn: string;
  labelAr: string;
  fieldType: string;
  isRequired: boolean;
  options: Array<Record<string, unknown>> | null;
  value: unknown;
}

export async function adminListAssetTypes(params?: {
  page?: number;
  limit?: number;
}): Promise<AssetTypeDetail[]> {
  const res = await adminDataApi.assetTypesList({
    limit: params?.limit ?? 100,
    page: params?.page ?? 1,
  });
  const raw = res.data.data as Record<string, unknown> | Record<string, unknown>[] | null;
  const list = Array.isArray(raw) ? raw : ((raw?.data as Record<string, unknown>[]) ?? []);
  return list.map((t: Record<string, unknown>) => ({
    id: t.id as string,
    slug: t.slug as string,
    nameEn: t.nameEn as string,
    nameAr: t.nameAr as string,
    descriptionEn: (t.descriptionEn as string | null) ?? null,
    descriptionAr: (t.descriptionAr as string | null) ?? null,
    isSystem: Boolean(t.isSystem),
    isActive: Boolean(t.isActive),
    isArchived: Boolean(t.isArchived),
    sortOrder: Number(t.sortOrder ?? 0),
    assetCount: Number(t.assetCount ?? 0),
    createdAt: t.createdAt as string,
    fields: ((t.fields as Record<string, unknown>[] | undefined) ?? []).map((f) => ({
      id: f.id as string,
      fieldKey: f.fieldKey as string,
      labelEn: f.labelEn as string,
      labelAr: f.labelAr as string,
      fieldType: f.fieldType as string,
      isRequired: Boolean(f.isRequired),
      isSearchable: Boolean(f.isSearchable),
      isFilterable: Boolean(f.isFilterable),
      isPublic: Boolean(f.isPublic),
      isArchived: Boolean(f.isArchived),
      placeholderEn: (f.placeholderEn as string | null) ?? null,
      placeholderAr: (f.placeholderAr as string | null) ?? null,
      descriptionEn: (f.descriptionEn as string | null) ?? null,
      descriptionAr: (f.descriptionAr as string | null) ?? null,
      validationRules:
        (f.validationRules as { min?: number; max?: number; pattern?: string } | null) ?? null,
      options: (f.options as Array<Record<string, unknown>> | null) ?? null,
      sortOrder: Number(f.sortOrder ?? 0),
    })),
  }));
}

export async function adminGetAssetType(idOrSlug: string): Promise<AssetTypeDetail> {
  const res = await adminDataApi.assetTypeGet(idOrSlug);
  const raw = res.data.data as Record<string, unknown>;
  const fields = (raw.fields as Record<string, unknown>[] | undefined) ?? [];
  return {
    id: raw.id as string,
    slug: raw.slug as string,
    nameEn: raw.nameEn as string,
    nameAr: raw.nameAr as string,
    descriptionEn: (raw.descriptionEn as string | null) ?? null,
    descriptionAr: (raw.descriptionAr as string | null) ?? null,
    isSystem: Boolean(raw.isSystem),
    isActive: Boolean(raw.isActive),
    isArchived: Boolean(raw.isArchived),
    sortOrder: Number(raw.sortOrder ?? 0),
    assetCount: Number(raw.assetCount ?? 0),
    createdAt: raw.createdAt as string,
    fields: fields.map((f) => ({
      id: f.id as string,
      fieldKey: f.fieldKey as string,
      labelEn: f.labelEn as string,
      labelAr: f.labelAr as string,
      fieldType: f.fieldType as string,
      isRequired: Boolean(f.isRequired),
      isSearchable: Boolean(f.isSearchable),
      isFilterable: Boolean(f.isFilterable),
      isPublic: Boolean(f.isPublic),
      isArchived: Boolean(f.isArchived),
      placeholderEn: (f.placeholderEn as string | null) ?? null,
      placeholderAr: (f.placeholderAr as string | null) ?? null,
      descriptionEn: (f.descriptionEn as string | null) ?? null,
      descriptionAr: (f.descriptionAr as string | null) ?? null,
      validationRules:
        (f.validationRules as { min?: number; max?: number; pattern?: string } | null) ?? null,
      options: (f.options as Array<Record<string, unknown>> | null) ?? null,
      sortOrder: Number(f.sortOrder ?? 0),
    })),
  };
}

export async function adminGetLandFieldValues(landId: string): Promise<AssetFieldValue[]> {
  // Admin endpoint keeps private fields visible; the public endpoint would hide them.
  const res = await adminDataApi.adminAssetFieldValuesGet(landId);
  const raw = res.data.data as Record<string, unknown>[];
  return (raw ?? []).map((f) => ({
    fieldKey: f.fieldKey as string,
    labelEn: f.labelEn as string,
    labelAr: f.labelAr as string,
    fieldType: f.fieldType as string,
    isRequired: Boolean(f.isRequired),
    options: (f.options as Array<Record<string, unknown>> | null) ?? null,
    value: f.value,
  }));
}

export async function adminSaveLandFieldValues(landId: string, values: Record<string, unknown>) {
  const res = await adminDataApi.assetFieldValuesSave(landId, values);
  return res.data.data;
}

export const CUSTOM_FIELD_TYPES = [
  "text",
  "textarea",
  "number",
  "decimal",
  "boolean",
  "date",
  "select",
  "multi_select",
  "url",
  "image",
  "document",
] as const;

export type CustomFieldType = (typeof CUSTOM_FIELD_TYPES)[number];

export interface CustomFieldOption {
  value: string;
  labelEn: string;
  labelAr: string;
}

export interface CustomFieldFormValue {
  id?: string;
  fieldKey: string;
  fieldType: CustomFieldType;
  labelEn: string;
  labelAr: string;
  placeholderEn?: string;
  placeholderAr?: string;
  descriptionEn?: string;
  descriptionAr?: string;
  isRequired: boolean;
  isSearchable: boolean;
  isFilterable: boolean;
  isPublic: boolean;
  options: CustomFieldOption[];
  validationRules?: { min?: number; max?: number; pattern?: string };
  sortOrder: number;
}

export function emptyCustomField(): CustomFieldFormValue {
  return {
    fieldKey: "",
    fieldType: "text",
    labelEn: "",
    labelAr: "",
    placeholderEn: "",
    placeholderAr: "",
    descriptionEn: "",
    descriptionAr: "",
    isRequired: false,
    isSearchable: false,
    isFilterable: false,
    isPublic: true,
    options: [],
    validationRules: {},
    sortOrder: 0,
  };
}

export interface AssetTypeFormValue {
  slug: string;
  nameEn: string;
  nameAr: string;
  descriptionEn?: string;
  descriptionAr?: string;
  sortOrder: number;
}

export async function adminCreateAssetType(data: AssetTypeFormValue) {
  const res = await adminDataApi.assetTypeCreate(data as unknown as Record<string, unknown>);
  return res.data.data as AssetTypeDetail;
}

export async function adminUpdateAssetType(
  id: string,
  data: Partial<AssetTypeFormValue> & {
    isActive?: boolean;
    isArchived?: boolean;
  },
) {
  const res = await adminDataApi.assetTypeUpdate(id, data as unknown as Record<string, unknown>);
  return res.data.data as AssetTypeDetail;
}

export async function adminSetAssetTypeActive(id: string, isActive: boolean) {
  const res = await adminDataApi.assetTypeSetActive(id, isActive);
  return res.data.data as AssetTypeDetail;
}

export async function adminArchiveAssetType(id: string) {
  const res = await adminDataApi.assetTypeArchive(id);
  return res.data.data as AssetTypeDetail;
}

export async function adminGetAssetFields(
  typeId: string,
  params?: { includeArchived?: boolean },
): Promise<AssetTypeFieldDef[]> {
  const res = await adminDataApi.assetFieldsList(typeId, params);
  const raw = res.data.data;
  const list = Array.isArray(raw) ? (raw as Record<string, unknown>[]) : [];
  return list.map((f) => ({
    id: f.id as string,
    fieldKey: f.fieldKey as string,
    labelEn: f.labelEn as string,
    labelAr: f.labelAr as string,
    fieldType: f.fieldType as CustomFieldType,
    isRequired: Boolean(f.isRequired),
    isSearchable: Boolean(f.isSearchable),
    isFilterable: Boolean(f.isFilterable),
    isPublic: Boolean(f.isPublic),
    options: (f.options as Record<string, unknown>[] | null) ?? null,
    sortOrder: Number(f.sortOrder ?? 0),
    isArchived: Boolean(f.isArchived),
    placeholderEn: (f.placeholderEn as string | null) ?? null,
    placeholderAr: (f.placeholderAr as string | null) ?? null,
    descriptionEn: (f.descriptionEn as string | null) ?? null,
    descriptionAr: (f.descriptionAr as string | null) ?? null,
    validationRules: (f.validationRules as Record<string, unknown> | null) ?? null,
  }));
}

export async function adminAddAssetField(typeId: string, data: CustomFieldFormValue) {
  const res = await adminDataApi.assetFieldCreate(
    typeId,
    data as unknown as Record<string, unknown>,
  );
  return res.data.data as AssetTypeFieldDef;
}

export async function adminUpdateAssetField(fieldId: string, data: Partial<CustomFieldFormValue>) {
  const res = await adminDataApi.assetFieldUpdate(
    fieldId,
    data as unknown as Record<string, unknown>,
  );
  return res.data.data as AssetTypeFieldDef;
}

export async function adminArchiveAssetField(fieldId: string) {
  const res = await adminDataApi.assetFieldArchive(fieldId);
  return res.data.data as AssetTypeFieldDef;
}

export async function adminReorderAssetFields(
  typeId: string,
  fields: Array<{ id: string; sortOrder: number }>,
) {
  const res = await adminDataApi.assetFieldsReorder(typeId, fields);
  return res.data.data as Array<{ id: string; sortOrder: number }>;
}

export async function adminUploadLandGallery(landId: string, files: File[]): Promise<string[]> {
  const res = await adminDataApi.uploadLandGallery(landId, files);
  return (res.data.data?.gallery ?? []) as string[];
}

export async function adminUploadLandDocuments(landId: string, files: File[]): Promise<string[]> {
  const res = await adminDataApi.uploadLandDocuments(landId, files);
  return (res.data.data?.documents ?? []) as string[];
}
