import { createFileRoute, useNavigate } from "@tanstack/react-router";
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import {
  useEffect,
  useMemo,
  useState,
  type Dispatch,
  type ReactNode,
  type SetStateAction,
} from "react";
import { toast } from "sonner";
import { z } from "zod";
import { PortalShell } from "@/components/PortalShell";
import { AssetTypesPanel } from "@/components/admin/assets/AssetTypesPanel";
import { CustomFieldsPanel } from "@/components/admin/assets/CustomFieldsPanel";
import { EmptyState, Spinner, StatusBadge, StatsCard } from "@/components/shared/ui-kit";
import {
  AssetPublishBar,
  type PublishCheck,
} from "@/components/admin/asset-builder/AssetPublishBar";
import {
  FinancialConfigForm,
  type FinancialFormState,
} from "@/components/admin/asset-builder/FinancialConfigForm";
import {
  adminGetAssetType,
  adminGetLand,
  adminGetLandFieldValues,
  adminListAssetTypes,
  adminListLands,
  adminListProjects,
  adminSaveLand,
  adminSaveLandFieldValues,
  adminDeleteLand,
  adminUploadLandDocuments,
  adminUploadLandGallery,
  type AdminLandItem,
  type AssetTypeDetail,
  type AssetTypeFieldDef,
} from "@/lib/admin.functions";
import { buildFinancialPayload, isPublishable, selectLocalizedLabel } from "@/lib/asset-builder";
import { fmtNum } from "@/lib/format";
import {
  Check,
  FileText,
  Image as ImageIcon,
  Landmark,
  MapPin,
  Plus,
  Upload,
  X,
} from "lucide-react";
import { getLanguage, t } from "@/i18n";

const searchSchema = z.object({
  projectId: z.string().uuid().optional(),
  assetId: z.string().optional(),
  step: z.coerce.number().int().min(0).max(6).optional(),
  tab: z.string().optional(),
  typeId: z.string().optional(),
});

const TABS = [
  { value: "assets", labelKey: "assetBuilder.tabAssets" },
  { value: "types", labelKey: "assetBuilder.tabTypes" },
  { value: "fields", labelKey: "assetBuilder.tabFields" },
] as const;

type AdminTab = (typeof TABS)[number]["value"];

export const Route = createFileRoute("/_authenticated/admin/lands")({
  validateSearch: searchSchema,
  component: AdminLandsPage,
});

type LandForm = {
  id?: string;
  title_ar: string;
  title_en: string;
  description_ar: string;
  description_en: string;
  asset_type: string;
  country: string;
  city: string;
  area_m2: number;
  total_sak_inventory: string;
  available_sak: string;
  unit_count: string;
  unit_price_sak: string;
  minimum_units: string;
  investment_start_date: string;
  investment_closing_date: string;
  investment_status: string;
  financial_config_state: string;
  pricing_strategy: string;
  maturity_months: number;
  expected_roi: number;
  risk_level: "none" | "low" | "medium" | "high";
  cover_image_url: string;
  gallery: string[];
  documents: string[];
  lat: string;
  lng: string;
  status: "draft" | "active" | "partially_sold" | "sold_out" | "closed";
  project_id: string;
  use_type: "" | "agricultural" | "commercial" | "industrial" | "mixed";
  cultivation_status: "" | "cultivated" | "uncultivated" | "partial";
  acquisition_date: string;
  public_details_url: string;
  google_maps_url: string;
};

const emptyForm: LandForm = {
  title_ar: "",
  title_en: "",
  description_ar: "",
  description_en: "",
  asset_type: "land",
  country: "",
  city: "",
  area_m2: 0,
  total_sak_inventory: "1",
  available_sak: "1",
  unit_count: "1",
  unit_price_sak: "1",
  minimum_units: "1",
  investment_start_date: "",
  investment_closing_date: "",
  investment_status: "draft",
  financial_config_state: "unconfigured",
  pricing_strategy: "sak_per_unit",
  maturity_months: 12,
  expected_roi: 12,
  risk_level: "low",
  cover_image_url: "",
  gallery: [],
  documents: [],
  lat: "",
  lng: "",
  status: "draft",
  project_id: "",
  use_type: "",
  cultivation_status: "",
  acquisition_date: "",
  public_details_url: "",
  google_maps_url: "",
};

// Legacy compatibility only — the select is populated from CMS asset types first.
const LEGACY_ASSET_TYPES = [
  { value: "land", label: t("_authenticatedAdminLands.k68") },
  { value: "agricultural", label: t("_authenticatedAdminLands.k69") },
  { value: "hotel", label: t("_authenticatedAdminLands.k70") },
  { value: "mall", label: t("_authenticatedAdminLands.k71") },
  { value: "warehouse", label: t("_authenticatedAdminLands.k72") },
  { value: "resort", label: t("_authenticatedAdminLands.k73") },
] as const;

const RISK_LEVELS = [
  { value: "none", label: t("_authenticatedAdminLands.k74") },
  { value: "low", label: t("_authenticatedAdminLands.k75") },
  { value: "medium", label: t("_authenticatedAdminLands.k76") },
  { value: "high", label: t("_authenticatedAdminLands.k77") },
] as const;

const STATUS_OPTIONS = [
  { value: "draft", label: t("_authenticatedAdminLands.k78") },
  { value: "active", label: t("_authenticatedAdminLands.k79") },
  { value: "partially_sold", label: t("_authenticatedAdminLands.k80") },
  { value: "sold_out", label: t("_authenticatedAdminLands.k81") },
  { value: "closed", label: t("_authenticatedAdminLands.k82") },
] as const;

const USE_TYPES = [
  { value: "agricultural", label: t("_authenticatedAdminLands.k83") },
  { value: "commercial", label: t("_authenticatedAdminLands.k84") },
  { value: "industrial", label: t("_authenticatedAdminLands.k85") },
  { value: "mixed", label: t("_authenticatedAdminLands.k86") },
] as const;

const CULTIVATION_STATUSES = [
  { value: "cultivated", label: t("_authenticatedAdminLands.k87") },
  { value: "uncultivated", label: t("_authenticatedAdminLands.k88") },
  { value: "partial", label: t("_authenticatedAdminLands.k89") },
] as const;

const STEPS = [
  "basics",
  "classification",
  "location",
  "media",
  "customData",
  "financial",
  "review",
] as const;

const PAGE_SIZE = 15;

function assetLabel(slug: string, types: AssetTypeDetail[], locale: string): string {
  const match = types.find((type) => type.slug === slug);
  if (match) return selectLocalizedLabel(locale, match.nameEn, match.nameAr, match.slug);
  return LEGACY_ASSET_TYPES.find((item) => item.value === slug)?.label ?? slug;
}

function landToForm(land: AdminLandItem): LandForm {
  return {
    id: land.id,
    title_ar: land.title_ar,
    title_en: land.title_en,
    description_ar: land.description_ar ?? "",
    description_en: land.description_en ?? "",
    asset_type: land.asset_type,
    country: land.country,
    city: land.city,
    area_m2: Number(land.area_m2),
    total_sak_inventory: String(land.total_sak_inventory ?? 0),
    available_sak: String(land.available_sak ?? 0),
    unit_count: String(land.unit_count ?? 1),
    unit_price_sak: String(land.unit_price_sak ?? 1),
    minimum_units: String(land.min_investment_units ?? 1),
    investment_start_date: land.investment_start_date
      ? String(land.investment_start_date).slice(0, 10)
      : "",
    investment_closing_date: land.investment_closing_date
      ? String(land.investment_closing_date).slice(0, 10)
      : "",
    investment_status: land.investment_status ?? (land.status === "draft" ? "draft" : "active"),
    financial_config_state: land.financial_config_state ?? "unconfigured",
    pricing_strategy: land.pricing_strategy ?? "sak_per_unit",
    maturity_months: Number(land.maturity_months),
    expected_roi: Number(land.expected_roi),
    risk_level: land.risk_level as LandForm["risk_level"],
    cover_image_url: land.cover_image_url ?? "",
    gallery: (land.gallery ?? []) as string[],
    documents: (land.documents ?? []) as string[],
    lat: land.lat ? String(land.lat) : "",
    lng: land.lng ? String(land.lng) : "",
    status: land.status as LandForm["status"],
    project_id: land.project_id ?? "",
    use_type: (land.use_type ?? "") as LandForm["use_type"],
    cultivation_status: (land.cultivation_status ?? "") as LandForm["cultivation_status"],
    acquisition_date: land.acquisition_date ? String(land.acquisition_date).slice(0, 10) : "",
    public_details_url: land.public_details_url ?? "",
    google_maps_url: land.google_maps_url ?? "",
  };
}

function AdminLandsPage() {
  const queryClient = useQueryClient();
  const navigate = useNavigate();
  const searchParams = Route.useSearch();
  const locale = getLanguage();
  const activeTab: AdminTab =
    searchParams.tab === "types" || searchParams.tab === "fields" ? searchParams.tab : "assets";

  const goToTab = (tab: AdminTab, typeId?: string, replace = false) =>
    navigate({
      to: "/admin/lands",
      search: (prev) => ({ ...prev, tab, ...(typeId ? { typeId } : {}) }),
      replace,
    });

  const [form, setForm] = useState<LandForm | null>(null);
  const [initialStep, setInitialStep] = useState(searchParams.step ?? 0);
  const [detailId, setDetailId] = useState<string | null>(null);
  const [search, setSearch] = useState("");
  const [statusFilter, setStatusFilter] = useState("");
  const [assetFilter, setAssetFilter] = useState("");
  const [projectFilter, setProjectFilter] = useState(searchParams.projectId ?? "");
  const [page, setPage] = useState(1);

  const { data, isLoading } = useQuery({
    queryKey: [
      "admin-lands",
      { search, status: statusFilter, assetType: assetFilter, projectId: projectFilter, page },
    ],
    queryFn: () =>
      adminListLands({
        search: search || undefined,
        status: statusFilter || undefined,
        assetType: assetFilter || undefined,
        projectId: projectFilter || undefined,
        page,
        limit: PAGE_SIZE,
      }),
  });

  const { data: projects } = useQuery({
    queryKey: ["admin-projects-list"],
    queryFn: () => adminListProjects({ limit: 200 }),
  });

  const { data: assetTypes } = useQuery({
    queryKey: ["admin-asset-types"],
    queryFn: () => adminListAssetTypes({ limit: 100 }),
  });

  const types = useMemo(() => assetTypes ?? [], [assetTypes]);
  const activeTypes = useMemo(() => types.filter((type) => !type.isArchived), [types]);
  const assetOptions = useMemo(() => {
    const dynamic = activeTypes
      .filter((type) => type.isActive)
      .map((type) => ({
        value: type.slug,
        label: selectLocalizedLabel(locale, type.nameEn, type.nameAr, type.slug),
      }));
    const known = new Set(dynamic.map((item) => item.value));
    return [
      ...dynamic,
      ...LEGACY_ASSET_TYPES.filter((item) => !known.has(item.value)).map((item) => ({
        value: item.value as string,
        label: item.label,
      })),
    ];
  }, [activeTypes, locale]);

  useEffect(() => {
    const assetId = searchParams.assetId;
    if (!assetId) return;
    let cancelled = false;
    adminGetLand(assetId)
      .then((land) => {
        if (cancelled) return;
        setForm(landToForm(land));
        setInitialStep(searchParams.step ?? 0);
      })
      .catch((error: Error) => toast.error(error.message));
    return () => {
      cancelled = true;
    };
  }, [searchParams.assetId, searchParams.step]);

  const openCreate = () =>
    setForm({
      ...emptyForm,
      asset_type: activeTypes.find((type) => type.isActive)?.slug ?? "land",
      project_id: searchParams.projectId ?? "",
    });

  const lands = data?.data ?? [];
  const totalPages = data?.totalPages ?? 1;
  const totalLands = data?.total ?? 0;

  const totalSak = lands.reduce(
    (sum: number, item: AdminLandItem) => sum + Number(item.total_sak_inventory),
    0,
  );
  const availableSak = lands.reduce(
    (sum: number, item: AdminLandItem) => sum + Number(item.available_sak),
    0,
  );
  const soldSak = lands.reduce(
    (sum: number, item: AdminLandItem) => sum + Number(item.sold_sak ?? 0),
    0,
  );

  const detailLand = detailId
    ? (lands.find((item: AdminLandItem) => item.id === detailId) ?? null)
    : null;

  const save = useMutation({
    mutationFn: (input: {
      form: LandForm;
      fieldValues: Record<string, unknown>;
      mode: "draft" | "publish";
    }) => {
      const financial = buildFinancialPayload({
        unitCount: input.form.unit_count,
        unitPriceSak: input.form.unit_price_sak,
        minimumUnits: input.form.minimum_units,
      });
      const publishing = input.mode === "publish";
      return adminSaveLand({
        id: input.form.id,
        title_ar: input.form.title_ar,
        title_en: input.form.title_en,
        description_ar: input.form.description_ar,
        description_en: input.form.description_en,
        asset_type: input.form.asset_type,
        country: input.form.country,
        city: input.form.city,
        area_m2: Number(input.form.area_m2),
        total_sak_inventory: financial.totalSakInventory,
        available_sak: input.form.available_sak || financial.availableSak,
        unit_count: financial.unitCount,
        unit_price_sak: financial.unitPriceSak,
        minimum_units: financial.minInvestmentUnits,
        pricing_strategy: financial.pricingStrategy,
        financial_config_state: financial.financialConfigState,
        investment_start_date: input.form.investment_start_date || null,
        investment_closing_date: input.form.investment_closing_date || null,
        investment_status: publishing ? "active" : "draft",
        maturity_months: Number(input.form.maturity_months),
        expected_roi: Number(input.form.expected_roi),
        risk_level: input.form.risk_level,
        cover_image_url: input.form.cover_image_url || null,
        gallery: input.form.gallery,
        documents: input.form.documents,
        lat: input.form.lat ? Number(input.form.lat) : null,
        lng: input.form.lng ? Number(input.form.lng) : null,
        status: publishing ? "active" : "draft",
        project_id: input.form.project_id || null,
        use_type: input.form.use_type || null,
        cultivation_status: input.form.cultivation_status || null,
        acquisition_date: input.form.acquisition_date || null,
        public_details_url: input.form.public_details_url || null,
        google_maps_url: input.form.google_maps_url || null,
      }).then(async (result) => {
        const saved = result as { id?: string } | undefined;
        const landId = saved?.id ?? input.form.id;
        if (landId && Object.keys(input.fieldValues).length > 0) {
          await adminSaveLandFieldValues(landId, input.fieldValues);
        }
        return result;
      });
    },
    onSuccess: (_result, variables) => {
      toast.success(
        variables.mode === "publish" ? t("assetBuilder.published") : t("assetBuilder.savedDraft"),
      );
      setForm(null);
      queryClient.invalidateQueries({ queryKey: ["admin-lands"] });
      queryClient.invalidateQueries({ queryKey: ["admin-asset-types"] });
      queryClient.invalidateQueries({ queryKey: ["admin-land-field-values"] });
      queryClient.invalidateQueries({ queryKey: ["admin-investment-config"] });
    },
    onError: (error: Error) => toast.error(error.message),
  });

  const remove = useMutation({
    mutationFn: (id: string) => adminDeleteLand(id),
    onSuccess: () => {
      toast.success(t("_authenticatedAdminLands.k92"));
      setDetailId(null);
      queryClient.invalidateQueries({ queryKey: ["admin-lands"] });
    },
    onError: (error: Error) => toast.error(error.message),
  });

  return (
    <PortalShell title={t("navigation.assetManagement")}>
      <div className="mb-6 flex flex-wrap gap-2 border-b border-border/60 pb-3">
        {TABS.map((tab) => (
          <button
            key={tab.value}
            onClick={() => goToTab(tab.value)}
            aria-current={activeTab === tab.value ? "page" : undefined}
            className={`rounded-lg px-4 py-2 text-sm font-bold transition ${
              activeTab === tab.value
                ? "bg-gold-gradient text-primary-foreground"
                : "bg-secondary/60 text-muted-foreground hover:text-foreground"
            }`}
          >
            {t(tab.labelKey)}
          </button>
        ))}
      </div>

      {activeTab === "assets" && (
        <>
          <div className="mb-6 flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
            <div className="flex w-full flex-wrap gap-2 sm:w-auto">
              <input
                value={search}
                onChange={(event) => {
                  setSearch(event.target.value);
                  setPage(1);
                }}
                placeholder={t("_authenticatedAdminLands.k33")}
                className={inp}
              />
              <select
                value={statusFilter}
                onChange={(event) => {
                  setStatusFilter(event.target.value);
                  setPage(1);
                }}
                className={`${inp} !w-auto`}
              >
                <option value="">{t("_authenticatedAdminLands.k1")}</option>
                {STATUS_OPTIONS.map((status) => (
                  <option key={status.value} value={status.value}>
                    {status.label}
                  </option>
                ))}
              </select>
              <select
                value={assetFilter}
                onChange={(event) => {
                  setAssetFilter(event.target.value);
                  setPage(1);
                }}
                className={`${inp} !w-auto`}
              >
                <option value="">{t("_authenticatedAdminLands.k2")}</option>
                {assetOptions.map((asset) => (
                  <option key={asset.value} value={asset.value}>
                    {asset.label}
                  </option>
                ))}
              </select>
              <select
                value={projectFilter}
                onChange={(event) => {
                  setProjectFilter(event.target.value);
                  setPage(1);
                }}
                className={`${inp} !w-auto`}
              >
                <option value="">{t("_authenticatedAdminLands.k3")}</option>
                {(projects?.data ?? []).map((project: { id: string; title_ar: string }) => (
                  <option key={project.id} value={project.id}>
                    {project.title_ar}
                  </option>
                ))}
              </select>
            </div>
            <button
              onClick={openCreate}
              className="bg-gold-gradient shadow-gold rounded-lg px-5 py-2.5 text-sm font-bold text-primary-foreground"
            >
              <Plus className="me-1 inline h-4 w-4" />
              {t("assetBuilder.newAsset")}
            </button>
          </div>

          {!isLoading && (
            <div className="mb-6 grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
              <StatsCard
                title={t("_authenticatedAdminLands.k34")}
                value={fmtNum(totalLands)}
                icon={Landmark}
                variant="info"
                isLoading={isLoading}
              />
              <StatsCard
                title={t("_authenticatedAdminLands.k35")}
                value={fmtNum(totalSak)}
                icon={Landmark}
                variant="gold"
                isLoading={isLoading}
              />
              <StatsCard
                title={t("_authenticatedAdminLands.k36")}
                value={fmtNum(availableSak)}
                icon={Landmark}
                variant="success"
                isLoading={isLoading}
              />
              <StatsCard
                title={t("_authenticatedAdminLands.k37")}
                value={fmtNum(soldSak)}
                icon={Landmark}
                variant="warning"
                isLoading={isLoading}
              />
            </div>
          )}

          {form && (
            <AssetBuilderPanel
              key={form.id ?? "new"}
              form={form}
              setForm={setForm}
              save={save}
              projects={projects?.data ?? []}
              assetTypes={types}
              assetOptions={assetOptions}
              initialStep={initialStep}
              onClose={() => setForm(null)}
            />
          )}

          {detailLand && (
            <DetailPanel
              land={detailLand}
              assetTypes={types}
              onClose={() => setDetailId(null)}
              onEdit={(land) => {
                setDetailId(null);
                setInitialStep(0);
                setForm(landToForm(land));
              }}
            />
          )}

          {isLoading ? (
            <Spinner />
          ) : !lands.length ? (
            <EmptyState
              icon={Landmark}
              title={t("_authenticatedAdminLands.k38")}
              description={t("_authenticatedAdminLands.k39")}
              action={
                <button
                  onClick={openCreate}
                  className="bg-gold-gradient rounded-lg px-5 py-2.5 text-sm font-bold text-primary-foreground"
                >
                  {t("assetBuilder.newAsset")}
                </button>
              }
            />
          ) : (
            <>
              <div className="card-luxe overflow-x-auto !p-0">
                <table className="w-full min-w-[900px] text-sm">
                  <thead>
                    <tr className="border-b border-border text-start text-xs text-muted-foreground">
                      <th className="px-4 py-3.5 font-semibold">
                        {t("_authenticatedAdminLands.k4")}
                      </th>
                      <th className="px-4 py-3.5 font-semibold">{t("assetBuilder.type")}</th>
                      <th className="px-4 py-3.5 font-semibold">
                        {t("_authenticatedAdminLands.k6")}
                      </th>
                      <th className="px-4 py-3.5 font-semibold">
                        {t("_authenticatedAdminLands.k7")}
                      </th>
                      <th className="px-4 py-3.5 font-semibold">SAK</th>
                      <th className="px-4 py-3.5 font-semibold">
                        {t("_authenticatedAdminLands.k8")}
                      </th>
                      <th className="px-4 py-3.5 font-semibold">
                        {t("_authenticatedAdminLands.k9")}
                      </th>
                      <th className="px-4 py-3.5 font-semibold">
                        {t("_authenticatedAdminLands.k10")}
                      </th>
                      <th className="px-4 py-3.5 font-semibold">
                        {t("_authenticatedAdminLands.k11")}
                      </th>
                      <th className="px-4 py-3.5 font-semibold"></th>
                    </tr>
                  </thead>
                  <tbody>
                    {lands.map((land: AdminLandItem) => (
                      <tr key={land.id} className="border-b border-border/50 hover:bg-secondary/40">
                        <td className="px-4 py-3.5">
                          <div className="flex items-center gap-3">
                            {land.cover_image_url ? (
                              <img
                                src={land.cover_image_url}
                                alt=""
                                className="h-10 w-10 rounded-lg object-cover"
                              />
                            ) : (
                              <div className="flex h-10 w-10 items-center justify-center rounded-lg bg-secondary text-muted-foreground">
                                <Landmark className="h-4 w-4" />
                              </div>
                            )}
                            <div>
                              <p className="font-semibold text-foreground">{land.title_ar}</p>
                              {land.project && (
                                <p className="text-xs text-muted-foreground">
                                  {land.project.titleAr ?? land.project.titleEn}
                                </p>
                              )}
                            </div>
                          </div>
                        </td>
                        <td className="px-4 py-3.5 text-muted-foreground">
                          {assetLabel(land.asset_type, types, locale)}
                        </td>
                        <td className="px-4 py-3.5 text-muted-foreground">
                          <span className="flex items-center gap-1">
                            <MapPin className="h-3 w-3" />
                            {land.city ? t("common.cityComma", { v: land.city }) : ""}
                            {land.country}
                          </span>
                        </td>
                        <td className="num px-4 py-3.5">
                          {fmtNum(Number(land.area_m2))}
                          {t("_authenticatedAdminLands.k10002")}
                        </td>
                        <td className="num px-4 py-3.5 font-semibold">
                          {fmtNum(Number(land.total_sak_inventory))}
                        </td>
                        <td className="num px-4 py-3.5 text-gold">
                          {fmtNum(Number(land.available_sak))}
                        </td>
                        <td className="num px-4 py-3.5">{fmtNum(Number(land.expected_roi))}%</td>
                        <td className="px-4 py-3.5">
                          <StatusBadge status={land.risk_level} />
                        </td>
                        <td className="px-4 py-3.5">
                          <StatusBadge status={land.status} />
                        </td>
                        <td className="px-4 py-3.5">
                          <div className="flex gap-2">
                            <button
                              onClick={() => setDetailId(detailId === land.id ? null : land.id)}
                              className="text-xs font-bold text-muted-foreground hover:text-foreground"
                            >
                              {t("_authenticatedAdminLands.k10003")}
                            </button>
                            <button
                              onClick={() => {
                                setInitialStep(0);
                                setForm(landToForm(land));
                              }}
                              className="text-xs font-bold text-gold hover:underline"
                            >
                              {t("_authenticatedAdminLands.k10004")}
                            </button>
                            <button
                              onClick={() => {
                                if (confirm(t("common.confirmDeleteName", { name: land.title_ar })))
                                  remove.mutate(land.id);
                              }}
                              className="text-xs font-bold text-destructive hover:underline"
                            >
                              {t("_authenticatedAdminLands.k10005")}
                            </button>
                          </div>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>

              {totalPages > 1 && (
                <div className="mt-6 flex items-center justify-center gap-3">
                  <button
                    onClick={() => setPage((current) => Math.max(1, current - 1))}
                    disabled={page <= 1}
                    className="rounded-lg bg-secondary px-4 py-2 text-sm font-bold text-foreground disabled:opacity-40"
                  >
                    {t("_authenticatedAdminLands.k10006")}
                  </button>
                  <span className="text-sm text-muted-foreground">
                    {t("common.pageOf", { page, total: totalPages })}
                  </span>
                  <button
                    onClick={() => setPage((current) => Math.min(totalPages, current + 1))}
                    disabled={page >= totalPages}
                    className="rounded-lg bg-secondary px-4 py-2 text-sm font-bold text-foreground disabled:opacity-40"
                  >
                    {t("_authenticatedAdminLands.k10007")}
                  </button>
                </div>
              )}
            </>
          )}
        </>
      )}

      {activeTab === "types" && (
        <AssetTypesPanel onOpenFields={(typeId) => goToTab("fields", typeId)} />
      )}

      {activeTab === "fields" && (
        <CustomFieldsPanel
          selectedTypeId={searchParams.typeId ?? ""}
          onSelectedTypeIdChange={(typeId) => goToTab("fields", typeId, true)}
        />
      )}
    </PortalShell>
  );
}

function AssetBuilderPanel({
  form,
  setForm,
  save,
  projects,
  assetTypes,
  assetOptions,
  initialStep,
  onClose,
}: {
  form: LandForm;
  setForm: Dispatch<SetStateAction<LandForm | null>>;
  save: {
    mutate: (input: {
      form: LandForm;
      fieldValues: Record<string, unknown>;
      mode: "draft" | "publish";
    }) => void;
    isPending: boolean;
  };
  projects: { id: string; title_ar: string; title_en: string }[];
  assetTypes: AssetTypeDetail[];
  assetOptions: Array<{ value: string; label: string }>;
  initialStep: number;
  onClose: () => void;
}) {
  const locale = getLanguage();
  const [step, setStep] = useState(Math.min(Math.max(initialStep, 0), STEPS.length - 1));
  const [newGalleryUrl, setNewGalleryUrl] = useState("");
  const [newDocUrl, setNewDocUrl] = useState("");
  const [assetTypeDef, setAssetTypeDef] = useState<AssetTypeDetail | null>(null);
  const [fieldValues, setFieldValues] = useState<Record<string, unknown>>({});
  const [financial, setFinancial] = useState<FinancialFormState>(() => financialFromForm(form));

  useEffect(() => {
    if (!form.asset_type) {
      setAssetTypeDef(null);
      return;
    }
    let cancelled = false;
    adminGetAssetType(form.asset_type)
      .then((type) => !cancelled && setAssetTypeDef(type))
      .catch(() => !cancelled && setAssetTypeDef(null));
    return () => {
      cancelled = true;
    };
  }, [form.asset_type]);

  useEffect(() => {
    if (!form.id || !assetTypeDef?.fields?.length) {
      setFieldValues({});
      return;
    }
    let cancelled = false;
    adminGetLandFieldValues(form.id)
      .then((values) => {
        if (cancelled) return;
        const next: Record<string, unknown> = {};
        for (const value of values) next[value.fieldKey] = value.value;
        setFieldValues(next);
      })
      .catch(() => !cancelled && setFieldValues({}));
    return () => {
      cancelled = true;
    };
  }, [form.id, assetTypeDef?.id, assetTypeDef?.fields?.length]);

  const activeFields = useMemo(
    () => (assetTypeDef?.fields ?? []).filter((field) => !field.isArchived),
    [assetTypeDef],
  );
  const requiredValues = useMemo(() => {
    const values: Record<string, unknown> = {};
    for (const field of activeFields) {
      if (field.isRequired) values[field.fieldKey] = fieldValues[field.fieldKey];
    }
    return values;
  }, [activeFields, fieldValues]);

  const publishState = useMemo(
    () => ({
      assetType: {
        slug: form.asset_type,
        isActive: assetTypeDef ? assetTypeDef.isActive : true,
        isArchived: assetTypeDef ? Boolean(assetTypeDef.isArchived) : false,
      },
      unitPriceSak: financial.unitPriceSak,
      unitCount: financial.unitCount,
      totalSakInventory: financial.totalSakInventory,
      availableSak: financial.availableSak,
      requiredFieldValues: requiredValues,
    }),
    [form.asset_type, assetTypeDef, financial, requiredValues],
  );

  const checks: PublishCheck[] = [
    { label: t("assetBuilder.checkType"), passed: isPublishable(publishState) },
    { label: t("assetBuilder.checkPrice"), passed: Number(financial.unitPriceSak) > 0 },
    { label: t("assetBuilder.checkUnits"), passed: Number(financial.unitCount) > 0 },
    {
      label: t("assetBuilder.checkInventory"),
      passed:
        Number(financial.availableSak) >= 0 &&
        Number(financial.availableSak) <= Number(financial.totalSakInventory),
    },
    {
      label: t("assetBuilder.checkRequired"),
      passed: Object.values(requiredValues).every(
        (value) => value !== undefined && value !== null && String(value).trim() !== "",
      ),
    },
    {
      label: t("assetBuilder.checkTitles"),
      passed: !!form.title_ar.trim() && !!form.title_en.trim(),
    },
  ];
  const canPublish = isPublishable(publishState) && checks[5].passed;

  const updateForm = (patch: Partial<LandForm>) =>
    setForm((current) => ({ ...(current ?? form), ...patch }));

  const updateFinancial = (patch: Partial<FinancialFormState>) => {
    setFinancial((current) => {
      const next = { ...current, ...patch };
      if (patch.unitCount !== undefined || patch.unitPriceSak !== undefined) {
        const derived = buildFinancialPayload({
          unitCount: next.unitCount,
          unitPriceSak: next.unitPriceSak,
          minimumUnits: next.minimumUnits,
        });
        next.totalSakInventory = derived.totalSakInventory;
        if (!form.id) next.availableSak = derived.availableSak;
      }
      return next;
    });
  };

  const saveAsset = (mode: "draft" | "publish") => {
    save.mutate({
      form: {
        ...form,
        unit_count: financial.unitCount.toString(),
        unit_price_sak: financial.unitPriceSak.toString(),
        minimum_units: financial.minimumUnits.toString(),
        total_sak_inventory: financial.totalSakInventory.toString(),
        available_sak: financial.availableSak.toString(),
        investment_start_date: financial.investmentStartDate,
        investment_closing_date: financial.investmentClosingDate,
        investment_status: mode === "publish" ? "active" : "draft",
        financial_config_state: "configured",
        pricing_strategy: "sak_per_unit",
        status: mode === "publish" ? "active" : "draft",
      },
      fieldValues,
      mode,
    });
  };

  const uploadGallery = useMutation({
    mutationFn: (files: File[]) => adminUploadLandGallery(form.id!, files),
    onSuccess: (gallery) => {
      updateForm({ gallery, cover_image_url: gallery[0] ?? form.cover_image_url });
      toast.success(t("assetBuilder.saved"));
    },
    onError: (error: Error) => toast.error(error.message),
  });

  const uploadDocuments = useMutation({
    mutationFn: (files: File[]) => adminUploadLandDocuments(form.id!, files),
    onSuccess: (documents) => {
      updateForm({ documents });
      toast.success(t("assetBuilder.saved"));
    },
    onError: (error: Error) => toast.error(error.message),
  });

  const assetTypeLabel = assetLabel(form.asset_type, assetTypes, locale);

  return (
    <div className="card-luxe gold-ring mb-8 p-6">
      <div className="mb-5 flex flex-wrap items-start justify-between gap-3">
        <div>
          <h2 className="text-lg font-bold text-foreground">
            {form.id ? t("assetBuilder.editAsset") : t("assetBuilder.newAsset")}
          </h2>
          <p className="mt-1 text-xs text-muted-foreground">{assetTypeLabel}</p>
        </div>
        <button
          onClick={onClose}
          className="rounded-lg p-2 text-muted-foreground hover:bg-secondary"
          aria-label={t("assetBuilder.cancel")}
        >
          <X className="h-4 w-4" />
        </button>
      </div>

      <ol className="mb-6 grid grid-cols-2 gap-2 sm:grid-cols-4 lg:grid-cols-7">
        {STEPS.map((item, index) => (
          <li key={item}>
            <button
              onClick={() => setStep(index)}
              className={`flex w-full items-center gap-2 rounded-lg px-2 py-2 text-start text-[11px] font-bold transition ${
                index === step
                  ? "bg-gold-gradient text-primary-foreground"
                  : index < step
                    ? "bg-emerald-500/10 text-emerald-500"
                    : "bg-secondary/60 text-muted-foreground hover:text-foreground"
              }`}
            >
              <span className="num shrink-0 rounded bg-foreground/10 px-1.5 py-0.5 text-[10px]">
                {index + 1}
              </span>
              <span className="min-w-0 leading-tight">{t(`assetBuilder.step.${item}`)}</span>
            </button>
          </li>
        ))}
      </ol>

      <div className="min-h-80">
        {step === 0 && (
          <div className="grid gap-4 md:grid-cols-2">
            <Field label={t("assetBuilder.titleAr")}>
              <input
                value={form.title_ar}
                onChange={(e) => updateForm({ title_ar: e.target.value })}
                className={inp}
              />
            </Field>
            <Field label={t("assetBuilder.titleEn")}>
              <input
                dir="ltr"
                value={form.title_en}
                onChange={(e) => updateForm({ title_en: e.target.value })}
                className={inp}
              />
            </Field>
            <Field label={t("assetBuilder.descriptionAr")} className="md:col-span-2">
              <textarea
                rows={3}
                value={form.description_ar}
                onChange={(e) => updateForm({ description_ar: e.target.value })}
                className={inp}
              />
            </Field>
            <Field label={t("assetBuilder.descriptionEn")} className="md:col-span-2">
              <textarea
                dir="ltr"
                rows={3}
                value={form.description_en}
                onChange={(e) => updateForm({ description_en: e.target.value })}
                className={inp}
              />
            </Field>
          </div>
        )}

        {step === 1 && (
          <div className="grid gap-4 md:grid-cols-3">
            <Field label={t("assetBuilder.selectAssetType")}>
              <select
                value={form.asset_type}
                onChange={(e) => updateForm({ asset_type: e.target.value })}
                className={inp}
              >
                {!assetTypes.some((type) => type.slug === form.asset_type) && (
                  <option value={form.asset_type}>{assetTypeLabel}</option>
                )}
                {assetOptions.map((asset) => (
                  <option key={asset.value} value={asset.value}>
                    {asset.label}
                  </option>
                ))}
              </select>
            </Field>
            <Field label={t("assetBuilder.areaM2")}>
              <input
                type="number"
                min="0"
                value={form.area_m2 || ""}
                onChange={(e) => updateForm({ area_m2: Number(e.target.value) })}
                className={`num ${inp}`}
              />
            </Field>
            <Field label={t("assetBuilder.maturityMonths")}>
              <input
                type="number"
                min="1"
                value={form.maturity_months || ""}
                onChange={(e) => updateForm({ maturity_months: Number(e.target.value) })}
                className={`num ${inp}`}
              />
            </Field>
            <Field label={t("assetBuilder.expectedRoi")}>
              <input
                type="number"
                min="0"
                step="0.1"
                value={form.expected_roi || ""}
                onChange={(e) => updateForm({ expected_roi: Number(e.target.value) })}
                className={`num ${inp}`}
              />
            </Field>
            <Field label={t("assetBuilder.riskLevel")}>
              <select
                value={form.risk_level}
                onChange={(e) =>
                  updateForm({ risk_level: e.target.value as LandForm["risk_level"] })
                }
                className={inp}
              >
                {RISK_LEVELS.map((risk) => (
                  <option key={risk.value} value={risk.value}>
                    {risk.label}
                  </option>
                ))}
              </select>
            </Field>
            <Field label={t("assetBuilder.useType")}>
              <select
                value={form.use_type}
                onChange={(e) => updateForm({ use_type: e.target.value as LandForm["use_type"] })}
                className={inp}
              >
                <option value="">{t("assetBuilder.none")}</option>
                {USE_TYPES.map((use) => (
                  <option key={use.value} value={use.value}>
                    {use.label}
                  </option>
                ))}
              </select>
            </Field>
            <Field label={t("assetBuilder.cultivationStatus")}>
              <select
                value={form.cultivation_status}
                onChange={(e) =>
                  updateForm({
                    cultivation_status: e.target.value as LandForm["cultivation_status"],
                  })
                }
                className={inp}
              >
                <option value="">{t("assetBuilder.none")}</option>
                {CULTIVATION_STATUSES.map((status) => (
                  <option key={status.value} value={status.value}>
                    {status.label}
                  </option>
                ))}
              </select>
            </Field>
            <Field label={t("assetBuilder.acquisitionDate")} className="md:col-span-2">
              <input
                dir="ltr"
                type="date"
                value={form.acquisition_date}
                onChange={(e) => updateForm({ acquisition_date: e.target.value })}
                className={`num ${inp}`}
              />
            </Field>
          </div>
        )}

        {step === 2 && (
          <div className="grid gap-4 md:grid-cols-2">
            <Field label={t("assetBuilder.country")}>
              <input
                value={form.country}
                onChange={(e) => updateForm({ country: e.target.value })}
                className={inp}
              />
            </Field>
            <Field label={t("assetBuilder.city")}>
              <input
                value={form.city}
                onChange={(e) => updateForm({ city: e.target.value })}
                className={inp}
              />
            </Field>
            <Field label={t("assetBuilder.project")}>
              <select
                value={form.project_id}
                onChange={(e) => updateForm({ project_id: e.target.value })}
                className={inp}
              >
                <option value="">{t("assetBuilder.none")}</option>
                {projects.map((project) => (
                  <option key={project.id} value={project.id}>
                    {project.title_ar || project.title_en}
                  </option>
                ))}
              </select>
            </Field>
            <Field label={t("assetBuilder.latitude")}>
              <input
                dir="ltr"
                value={form.lat}
                onChange={(e) => updateForm({ lat: e.target.value })}
                className={`num ${inp}`}
                placeholder="25.2048"
              />
            </Field>
            <Field label={t("assetBuilder.longitude")}>
              <input
                dir="ltr"
                value={form.lng}
                onChange={(e) => updateForm({ lng: e.target.value })}
                className={`num ${inp}`}
                placeholder="55.2708"
              />
            </Field>
            <Field label={t("assetBuilder.publicDetailsUrl")}>
              <input
                dir="ltr"
                type="url"
                value={form.public_details_url}
                onChange={(e) => updateForm({ public_details_url: e.target.value })}
                className={inp}
                placeholder={t("assetBuilder.urlPlaceholder")}
              />
            </Field>
            <Field label={t("assetBuilder.googleMapsUrl")} className="md:col-span-2">
              <input
                dir="ltr"
                type="url"
                value={form.google_maps_url}
                onChange={(e) => updateForm({ google_maps_url: e.target.value })}
                className={inp}
                placeholder={t("assetBuilder.urlPlaceholder")}
              />
            </Field>
          </div>
        )}

        {step === 3 && (
          <div className="grid gap-5">
            <Field label={t("assetBuilder.coverImageUrl")}>
              <input
                dir="ltr"
                value={form.cover_image_url}
                onChange={(e) => updateForm({ cover_image_url: e.target.value })}
                className={inp}
                placeholder={t("assetBuilder.imageUrlPlaceholder")}
              />
            </Field>

            <div className="rounded-xl border border-border bg-secondary/20 p-4">
              <div className="mb-3 flex flex-wrap items-center justify-between gap-3">
                <div>
                  <p className="text-sm font-bold text-foreground">{t("assetBuilder.gallery")}</p>
                  <p className="mt-1 text-xs text-muted-foreground">
                    {t("assetBuilder.uploadSavedHint")}
                  </p>
                </div>
                <label className="flex cursor-pointer items-center gap-2 rounded-lg bg-secondary px-3 py-2 text-xs font-bold text-foreground">
                  <Upload className="h-3.5 w-3.5" />
                  {t("assetBuilder.uploadGallery")}
                  <input
                    type="file"
                    accept="image/*"
                    multiple
                    disabled={!form.id || uploadGallery.isPending}
                    className="hidden"
                    onChange={(event) => {
                      const files = Array.from(event.target.files ?? []);
                      if (files.length) uploadGallery.mutate(files);
                      event.target.value = "";
                    }}
                  />
                </label>
              </div>
              <div className="mb-3 flex gap-2">
                <input
                  dir="ltr"
                  value={newGalleryUrl}
                  onChange={(event) => setNewGalleryUrl(event.target.value)}
                  className={inp}
                  placeholder={t("assetBuilder.imageUrlPlaceholder")}
                />
                <button
                  onClick={() => {
                    if (newGalleryUrl.trim()) {
                      updateForm({ gallery: [...form.gallery, newGalleryUrl.trim()] });
                      setNewGalleryUrl("");
                    }
                  }}
                  className="shrink-0 rounded-lg bg-secondary px-4 py-2.5 text-sm font-bold text-foreground"
                >
                  {t("assetBuilder.addUrl")}
                </button>
              </div>
              {form.gallery.length > 0 && (
                <div className="grid grid-cols-3 gap-3 sm:grid-cols-5">
                  {form.gallery.map((url, index) => (
                    <div
                      key={`${url}-${index}`}
                      className="group relative overflow-hidden rounded-xl border border-border"
                    >
                      <img
                        src={url}
                        alt={t("assetBuilder.galleryImage", { v: index + 1 })}
                        className="aspect-square w-full object-cover"
                      />
                      <button
                        onClick={() =>
                          updateForm({
                            gallery: form.gallery.filter((_, itemIndex) => itemIndex !== index),
                          })
                        }
                        className="absolute end-1 top-1 rounded-full bg-black/60 p-1 text-white opacity-0 transition group-hover:opacity-100"
                        aria-label={t("assetBuilder.removeOption")}
                      >
                        <X className="h-3 w-3" />
                      </button>
                    </div>
                  ))}
                </div>
              )}
            </div>

            <div className="rounded-xl border border-border bg-secondary/20 p-4">
              <div className="mb-3 flex flex-wrap items-center justify-between gap-3">
                <div>
                  <p className="text-sm font-bold text-foreground">{t("assetBuilder.documents")}</p>
                  <p className="mt-1 text-xs text-muted-foreground">
                    {t("assetBuilder.uploadSavedHint")}
                  </p>
                </div>
                <label className="flex cursor-pointer items-center gap-2 rounded-lg bg-secondary px-3 py-2 text-xs font-bold text-foreground">
                  <Upload className="h-3.5 w-3.5" />
                  {t("assetBuilder.uploadDocuments")}
                  <input
                    type="file"
                    multiple
                    disabled={!form.id || uploadDocuments.isPending}
                    className="hidden"
                    onChange={(event) => {
                      const files = Array.from(event.target.files ?? []);
                      if (files.length) uploadDocuments.mutate(files);
                      event.target.value = "";
                    }}
                  />
                </label>
              </div>
              <div className="mb-3 flex gap-2">
                <input
                  dir="ltr"
                  value={newDocUrl}
                  onChange={(event) => setNewDocUrl(event.target.value)}
                  className={inp}
                  placeholder={t("assetBuilder.documentUrlPlaceholder")}
                />
                <button
                  onClick={() => {
                    if (newDocUrl.trim()) {
                      updateForm({ documents: [...form.documents, newDocUrl.trim()] });
                      setNewDocUrl("");
                    }
                  }}
                  className="shrink-0 rounded-lg bg-secondary px-4 py-2.5 text-sm font-bold text-foreground"
                >
                  {t("assetBuilder.addUrl")}
                </button>
              </div>
              {form.documents.map((url, index) => (
                <div
                  key={`${url}-${index}`}
                  className="mb-2 flex items-center gap-3 rounded-xl border border-border bg-background px-4 py-2.5"
                >
                  <FileText className="h-4 w-4 shrink-0 text-gold" />
                  <span className="min-w-0 flex-1 truncate text-sm text-foreground" dir="ltr">
                    {url}
                  </span>
                  <a
                    href={url}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="text-xs font-bold text-gold hover:underline"
                  >
                    {t("_authenticatedAdminLands.k10017")}
                  </a>
                  <button
                    onClick={() =>
                      updateForm({
                        documents: form.documents.filter((_, itemIndex) => itemIndex !== index),
                      })
                    }
                    className="rounded p-1 text-muted-foreground hover:text-destructive"
                    aria-label={t("assetBuilder.removeOption")}
                  >
                    <X className="h-3.5 w-3.5" />
                  </button>
                </div>
              ))}
            </div>
          </div>
        )}

        {step === 4 && (
          <div>
            <p className="mb-4 text-xs font-bold tracking-widest text-muted-foreground/60">
              {t("assetBuilder.customFieldsSection")}: {assetTypeLabel}
            </p>
            {!activeFields.length ? (
              <EmptyState
                icon={FileText}
                title={t("assetBuilder.noCustomFields")}
                description={t("assetBuilder.noFieldsHint")}
              />
            ) : (
              <div className="grid gap-4 md:grid-cols-2 xl:grid-cols-3">
                {activeFields.map((field) => (
                  <DynamicFieldRow
                    key={field.id}
                    field={field}
                    locale={locale}
                    value={fieldValues[field.fieldKey]}
                    onChange={(value) =>
                      setFieldValues((current) => ({ ...current, [field.fieldKey]: value }))
                    }
                  />
                ))}
              </div>
            )}
          </div>
        )}

        {step === 5 && <FinancialConfigForm value={financial} onChange={updateFinancial} />}

        {step === 6 && (
          <div className="grid gap-5 xl:grid-cols-[minmax(0,1fr)_minmax(0,1.1fr)]">
            <div className="card-luxe p-5">
              <h3 className="mb-4 font-bold text-foreground">{t("assetBuilder.reviewSummary")}</h3>
              <dl className="space-y-3 text-sm">
                <SummaryRow
                  label={t("assetBuilder.titleAr")}
                  value={form.title_ar || t("common.dash")}
                />
                <SummaryRow
                  label={t("assetBuilder.titleEn")}
                  value={form.title_en || t("common.dash")}
                />
                <SummaryRow label={t("assetBuilder.selectAssetType")} value={assetTypeLabel} />
                <SummaryRow
                  label={t("assetBuilder.unitPriceSak")}
                  value={financial.unitPriceSak.toString()}
                />
                <SummaryRow
                  label={t("assetBuilder.unitCount")}
                  value={financial.unitCount.toString()}
                />
                <SummaryRow
                  label={t("assetBuilder.minimumUnits")}
                  value={financial.minimumUnits.toString()}
                />
                <SummaryRow
                  label={t("assetBuilder.totalSakInventory")}
                  value={financial.totalSakInventory.toString()}
                />
                <SummaryRow
                  label={t("assetBuilder.availableSak")}
                  value={financial.availableSak.toString()}
                />
                <SummaryRow label={t("assetBuilder.fields")} value={String(activeFields.length)} />
                <SummaryRow
                  label={t("assetBuilder.status")}
                  value={
                    STATUS_OPTIONS.find((status) => status.value === form.status)?.label ??
                    form.status
                  }
                />
              </dl>
            </div>
            <AssetPublishBar
              checks={checks}
              canPublish={canPublish}
              isSaving={save.isPending}
              onSaveDraft={() => saveAsset("draft")}
              onPublish={() => saveAsset("publish")}
            />
          </div>
        )}
      </div>

      <div className="mt-6 flex flex-wrap items-center justify-between gap-3 border-t border-border pt-5">
        <button
          onClick={() => setStep((current) => Math.max(0, current - 1))}
          disabled={step === 0}
          className="rounded-lg bg-secondary px-5 py-2.5 text-sm font-bold text-foreground disabled:opacity-40"
        >
          {t("assetBuilder.previous")}
        </button>
        <span className="num text-xs text-muted-foreground">
          {t("assetBuilder.stepCounter", { current: step + 1, total: STEPS.length })}
        </span>
        {step < STEPS.length - 1 ? (
          <button
            onClick={() => setStep((current) => Math.min(STEPS.length - 1, current + 1))}
            className="bg-gold-gradient rounded-lg px-5 py-2.5 text-sm font-bold text-primary-foreground"
          >
            {t("assetBuilder.next")}
          </button>
        ) : (
          <span className="flex items-center gap-1 text-xs font-bold text-emerald-500">
            <Check className="h-3.5 w-3.5" />
            {canPublish ? t("assetBuilder.readyToPublish") : t("assetBuilder.notReady")}
          </span>
        )}
      </div>
    </div>
  );
}

function financialFromForm(form: LandForm): FinancialFormState {
  return {
    unitCount: form.unit_count,
    unitPriceSak: form.unit_price_sak,
    minimumUnits: form.minimum_units,
    totalSakInventory: form.total_sak_inventory,
    availableSak: form.available_sak,
    investmentStartDate: form.investment_start_date,
    investmentClosingDate: form.investment_closing_date,
    investmentStatus: form.investment_status,
  };
}

function SummaryRow({ label, value }: { label: string; value: string }) {
  return (
    <div className="flex items-start justify-between gap-4 border-b border-border/60 pb-2 last:border-0">
      <dt className="text-xs text-muted-foreground">{label}</dt>
      <dd className="max-w-[60%] text-end font-semibold text-foreground" dir="auto">
        {value}
      </dd>
    </div>
  );
}

function DetailPanel({
  land,
  assetTypes,
  onClose,
  onEdit,
}: {
  land: AdminLandItem;
  assetTypes: AssetTypeDetail[];
  onClose: () => void;
  onEdit: (land: AdminLandItem) => void;
}) {
  const locale = getLanguage();
  const totalSak = Number(land.total_sak_inventory);
  const available = Number(land.available_sak);
  const sold = Number(land.sold_sak ?? 0);
  const soldPct = totalSak > 0 ? ((sold / totalSak) * 100).toFixed(1) : "0";

  return (
    <div className="card-luxe gold-ring mb-8 p-6">
      <div className="mb-5 flex items-start justify-between">
        <div>
          <h2 className="text-lg font-bold text-foreground">{land.title_ar}</h2>
          {land.title_en && (
            <p className="text-sm text-muted-foreground" dir="ltr">
              {land.title_en}
            </p>
          )}
        </div>
        <button
          onClick={onClose}
          className="rounded-lg p-2 text-muted-foreground hover:bg-secondary"
          aria-label={t("assetBuilder.cancel")}
        >
          <X className="h-4 w-4" />
        </button>
      </div>

      <div className="mb-5 grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <DetailTile
          label={t("assetBuilder.type")}
          value={assetLabel(land.asset_type, assetTypes, locale)}
        />
        <DetailTile
          label={t("_authenticatedAdminLands.k16")}
          value={`${land.city ? t("common.cityComma", { v: land.city }) : ""}${land.country}`}
        />
        <DetailTile
          label={t("_authenticatedAdminLands.k17")}
          value={`${fmtNum(Number(land.area_m2))}${t("_authenticatedAdminLands.k10019")}`}
        />
        <DetailTile
          label={t("_authenticatedAdminLands.k18")}
          value={`${fmtNum(Number(land.expected_roi))}%`}
        />
      </div>

      <div className="mb-5 grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <DetailTile
          label={t("assetBuilder.unitPriceSak")}
          value={fmtNum(Number(land.unit_price_sak ?? 1))}
        />
        <DetailTile
          label={t("assetBuilder.unitCount")}
          value={fmtNum(Number(land.unit_count ?? 0))}
        />
        <DetailTile
          label={t("_authenticatedAdminLands.k21")}
          value={land.acquisition_date ? String(land.acquisition_date).slice(0, 10) : "—"}
        />
        <DetailTile
          label={t("_authenticatedAdminLands.k22")}
          value={`${Number(land.maturity_months)}${t("_authenticatedAdminLands.k10020")}`}
        />
      </div>

      <div className="mb-5 grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <DetailTile label={t("_authenticatedAdminLands.k23")} value={fmtNum(totalSak)} />
        <DetailTile label={t("_authenticatedAdminLands.k24")} value={fmtNum(available)} />
        <DetailTile label={t("_authenticatedAdminLands.k25")} value={fmtNum(sold)} />
        <DetailTile label={t("_authenticatedAdminLands.k26")} value={`${soldPct}%`} />
      </div>

      <div className="mb-4 h-2 w-full overflow-hidden rounded-full bg-secondary">
        <div
          className="h-full rounded-full bg-gold transition-all"
          style={{ width: `${totalSak > 0 ? (available / totalSak) * 100 : 0}%` }}
        />
      </div>

      {land.description_ar && (
        <p className="mb-4 text-sm text-muted-foreground">{land.description_ar}</p>
      )}

      <DynamicFieldValues landId={land.id} />

      <div className="flex flex-wrap gap-3">
        <button
          onClick={() => onEdit(land)}
          className="rounded-lg bg-secondary px-4 py-2 text-sm font-bold text-foreground hover:bg-secondary/80"
        >
          {t("_authenticatedAdminLands.k10021")}
        </button>
        <StatusBadge
          status={land.risk_level}
          label={t("adminLands.m1", {
            v: RISK_LEVELS.find((risk) => risk.value === land.risk_level)?.label ?? land.risk_level,
          })}
        />
        <StatusBadge status={land.status} />
        {land.public_details_url && (
          <a
            href={land.public_details_url}
            target="_blank"
            rel="noopener noreferrer"
            className="flex items-center gap-1 rounded-lg bg-secondary px-3 py-1.5 text-xs font-bold text-muted-foreground hover:text-foreground"
          >
            {t("_authenticatedAdminLands.k10022")}
          </a>
        )}
        {land.lat && land.lng && (
          <a
            href={`https://www.google.com/maps?q=${land.lat},${land.lng}`}
            target="_blank"
            rel="noopener noreferrer"
            className="flex items-center gap-1 rounded-lg bg-secondary px-3 py-1.5 text-xs font-bold text-muted-foreground hover:text-foreground"
          >
            <MapPin className="h-3 w-3" />
            {t("_authenticatedAdminLands.k10023")}
          </a>
        )}
      </div>
    </div>
  );
}

function DetailTile({ label, value }: { label: string; value: string }) {
  return (
    <div>
      <p className="text-xs text-muted-foreground">{label}</p>
      <p className="font-semibold text-foreground" dir="auto">
        {value}
      </p>
    </div>
  );
}

const inp =
  "w-full rounded-xl border border-input bg-background px-3.5 py-2.5 text-sm text-foreground outline-none focus:border-gold";

function DynamicFieldRow({
  field,
  value,
  locale,
  onChange,
}: {
  field: AssetTypeFieldDef;
  value: unknown;
  locale: string;
  onChange: (value: unknown) => void;
}) {
  const label = selectLocalizedLabel(locale, field.labelEn, field.labelAr, field.fieldKey);
  const placeholder = selectLocalizedLabel(locale, field.placeholderEn, field.placeholderAr, "");
  const options = Array.isArray(field.options) ? field.options : [];

  const renderInput = () => {
    switch (field.fieldType) {
      case "textarea":
        return (
          <textarea
            rows={2}
            value={(value as string) ?? ""}
            onChange={(event) => onChange(event.target.value)}
            className={inp}
            placeholder={placeholder}
          />
        );
      case "number":
      case "decimal":
        return (
          <input
            type="number"
            step="any"
            value={(value as number | string) ?? ""}
            onChange={(event) => onChange(event.target.value)}
            className={`num ${inp}`}
            placeholder={placeholder}
          />
        );
      case "boolean":
        return (
          <select
            value={value === true ? "true" : value === false ? "false" : ""}
            onChange={(event) =>
              onChange(
                event.target.value === "true"
                  ? true
                  : event.target.value === "false"
                    ? false
                    : null,
              )
            }
            className={inp}
          >
            <option value="">{t("assetBuilder.selectPlaceholder")}</option>
            <option value="true">{t("assetBuilder.yes")}</option>
            <option value="false">{t("assetBuilder.no")}</option>
          </select>
        );
      case "date":
        return (
          <input
            dir="ltr"
            type="date"
            value={value ? String(value).slice(0, 10) : ""}
            onChange={(event) => onChange(event.target.value)}
            className={`num ${inp}`}
          />
        );
      case "select":
        return (
          <select
            value={(value as string) ?? ""}
            onChange={(event) => onChange(event.target.value)}
            className={inp}
          >
            <option value="">{t("assetBuilder.selectPlaceholder")}</option>
            {options.map((option, index) => (
              <option key={`${String(option.value)}-${index}`} value={String(option.value)}>
                {selectLocalizedLabel(
                  locale,
                  String(option.labelEn ?? ""),
                  String(option.labelAr ?? ""),
                  String(option.value ?? ""),
                )}
              </option>
            ))}
          </select>
        );
      case "multi_select":
        return (
          <select
            multiple
            value={Array.isArray(value) ? value.map(String) : []}
            onChange={(event) =>
              onChange(Array.from(event.target.selectedOptions).map((option) => option.value))
            }
            className={`${inp} min-h-20`}
          >
            {options.map((option, index) => (
              <option key={`${String(option.value)}-${index}`} value={String(option.value)}>
                {selectLocalizedLabel(
                  locale,
                  String(option.labelEn ?? ""),
                  String(option.labelAr ?? ""),
                  String(option.value ?? ""),
                )}
              </option>
            ))}
          </select>
        );
      case "url":
        return (
          <input
            dir="ltr"
            type="url"
            value={(value as string) ?? ""}
            onChange={(event) => onChange(event.target.value)}
            className={inp}
            placeholder={placeholder}
          />
        );
      case "image":
        return (
          <div className="flex items-center gap-2">
            <ImageIcon className="h-4 w-4 shrink-0 text-gold" />
            <input
              dir="ltr"
              value={(value as string) ?? ""}
              onChange={(event) => onChange(event.target.value)}
              className={inp}
              placeholder={t("assetBuilder.imageUrlPlaceholder")}
            />
          </div>
        );
      case "document":
        return (
          <div className="flex items-center gap-2">
            <FileText className="h-4 w-4 shrink-0 text-gold" />
            <input
              dir="ltr"
              value={(value as string) ?? ""}
              onChange={(event) => onChange(event.target.value)}
              className={inp}
              placeholder={t("assetBuilder.documentUrlPlaceholder")}
            />
          </div>
        );
      default:
        return (
          <input
            value={(value as string) ?? ""}
            onChange={(event) => onChange(event.target.value)}
            className={inp}
            placeholder={placeholder}
          />
        );
    }
  };

  return (
    <Field label={label}>
      {renderInput()}
      {field.isRequired && <span className="mt-1 block text-xs text-destructive">*</span>}
    </Field>
  );
}

function DynamicFieldValues({ landId }: { landId: string }) {
  const locale = getLanguage();
  const { data: fieldValues, isLoading } = useQuery({
    queryKey: ["admin-land-field-values", landId],
    queryFn: () => adminGetLandFieldValues(landId),
    enabled: !!landId,
  });

  if (isLoading) return <Spinner className="mb-4 inline-block" />;
  if (!fieldValues?.length) return null;

  return (
    <div className="mb-5">
      <p className="mb-3 text-xs font-bold tracking-widest text-muted-foreground/60">
        {t("_authenticatedAdminLands.k31")}
      </p>
      <div className="grid gap-3 sm:grid-cols-2">
        {fieldValues.map((field) => (
          <div key={field.fieldKey} className="rounded-xl bg-secondary/40 p-3">
            <p className="text-xs text-muted-foreground">
              {selectLocalizedLabel(locale, field.labelEn, field.labelAr, field.fieldKey)}
            </p>
            <p className="font-semibold text-foreground" dir="auto">
              {Array.isArray(field.value)
                ? field.value.join(", ")
                : field.value !== null && field.value !== undefined
                  ? String(field.value)
                  : "—"}
            </p>
          </div>
        ))}
      </div>
    </div>
  );
}

function Field({
  label,
  children,
  className,
}: {
  label: string;
  children: ReactNode;
  className?: string;
}) {
  return (
    <div className={className}>
      <label className="mb-1.5 block text-sm font-semibold text-foreground">{label}</label>
      {children}
    </div>
  );
}
