import { createFileRoute, Link, useNavigate } from "@tanstack/react-router";
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { useState, type ReactNode } from "react";
import { toast } from "sonner";
import {
  MapPin,
  Clock,
  TrendingUp,
  Layers,
  Ruler,
  Coins,
  FileText,
  ChevronLeft,
  ChevronRight,
} from "lucide-react";
import { PublicLayout } from "@/components/PublicLayout";
import { GoldTicker } from "@/components/GoldTicker";
import { Spinner, StatusBadge, EmptyState } from "@/components/shared/ui-kit";
import { landQuery, goldQuery, configQuery, sakPrice } from "@/lib/queries";
import { fmtUSD, fmtNum } from "@/lib/format";
import { landImage } from "@/lib/images";
import { useSession, useProfile } from "@/hooks/useAuth";
import { investmentRequestsApi } from "@/api/phase04.api";
import { getLanguage, t } from "@/i18n";
import { assetTypesQuery } from "@/lib/queries";
import {
  cardMetrics,
  categoryLabel,
  optionLabel,
  visibleSections,
  type DisplayAsset,
  type DisplayPublicField,
} from "@/lib/asset-display";
import { selectLocalizedLabel } from "@/lib/asset-builder";

export const Route = createFileRoute("/assets/$landId")({
  head: () => ({
    meta: [
      { title: t("assetslandId.k15") },
      {
        name: "description",
        content: t("assetslandId.k16"),
      },
    ],
  }),
  component: AssetDetail,
});

function AssetDetail() {
  const { landId } = Route.useParams();
  const { data: land, isLoading } = useQuery(landQuery(landId));
  const { data: assetTypes = [] } = useQuery(assetTypesQuery);

  if (isLoading)
    return (
      <PublicLayout>
        <Spinner className="py-32" />
      </PublicLayout>
    );

  if (!land)
    return (
      <PublicLayout>
        <div className="mx-auto max-w-3xl px-4 py-24">
          <EmptyState
            title={t("assetslandId.k8")}
            description={t("assetslandId.k9")}
            action={
              <Link to="/projects" className="text-gold hover:underline">
                {t("assetslandId.k10000")}
              </Link>
            }
          />
        </div>
      </PublicLayout>
    );

  const locale = getLanguage();
  const asset = land as unknown as DisplayAsset & Record<string, unknown>;
  const publicFields = (
    Array.isArray((land as Record<string, unknown>).public_fields)
      ? ((land as Record<string, unknown>).public_fields as unknown[])
      : []
  ) as DisplayPublicField[];
  const sections = visibleSections(asset, publicFields);
  const metrics = cardMetrics(asset);
  const category = categoryLabel(locale, asset.assetType ?? asset.asset_type, assetTypes);
  const title = selectLocalizedLabel(
    locale,
    String(asset.title_en ?? ""),
    String(asset.title_ar ?? ""),
    "",
  );
  const description = selectLocalizedLabel(
    locale,
    String(asset.description_en ?? ""),
    String(asset.description_ar ?? ""),
  );

  const gallery = publicUrls(asset.gallery);
  const fieldDocuments = publicFields
    .filter(
      (field) => String(field.fieldType ?? field.field_type ?? "").toLowerCase() === "document",
    )
    .flatMap((field) => publicUrls(field.value));
  const documents = [...publicUrls(asset.documents), ...fieldDocuments];
  const detailsUrl = safeUrl(asset.public_details_url);
  const mapUrl = safeUrl(asset.google_maps_url);
  const financial = (asset.financial ?? {}) as Record<string, unknown>;
  const unitConfigured = financial.financial_config_state === "configured";
  const soldPct = 100 - metrics.progress;
  const displayFields = publicFields.filter((field) => hasDisplayValue(field.value));

  return (
    <PublicLayout>
      <div className="relative h-72 overflow-hidden md:h-96">
        <img
          src={landImage(asset.cover_image_url as string | null)}
          alt={title}
          width={1920}
          height={1088}
          className="h-full w-full object-cover"
        />
        <div className="absolute inset-0" style={{ background: "var(--gradient-navy)" }} />
        <div className="absolute start-0 bottom-0 end-0">
          <div className="mx-auto max-w-7xl px-4 pb-8 lg:px-8">
            <div className="flex flex-wrap items-center gap-2">
              <StatusBadge status={String(asset.status ?? "")} />
              {category && (
                <span className="bg-background/80 rounded-md px-2 py-1 text-xs font-semibold text-foreground backdrop-blur">
                  {category}
                </span>
              )}
            </div>
            <h1 className="mt-3 text-3xl font-bold text-foreground md:text-4xl">{title}</h1>
            {Boolean(asset.city || asset.country) && (
              <p className="mt-2 flex items-center gap-1.5 text-sm text-foreground/80">
                <MapPin className="h-4 w-4 text-gold" />
                {String(asset.city ?? "")}
                {t("assetslandId.k10000")} {String(asset.country ?? "")}
              </p>
            )}
          </div>
        </div>
      </div>

      <div className="mx-auto max-w-7xl px-4 py-8 lg:px-8">
        <GoldTicker />
        <div className="mt-8 grid gap-8 lg:grid-cols-3">
          <div className="space-y-8 lg:col-span-2">
            <div className="grid grid-cols-2 gap-4 md:grid-cols-4">
              {sections.includes("area") && (
                <InfoTile
                  icon={Ruler}
                  label={t("assetslandId.k10")}
                  value={t("assetslandId.m1", { v: fmtNum(Number(asset.area_m2 ?? asset.areaM2)) })}
                />
              )}
              {metrics.roi !== undefined && (
                <InfoTile
                  icon={TrendingUp}
                  label={t("assetslandId.k11")}
                  value={`${metrics.roi}%`}
                />
              )}
              {Number(asset.maturity_months) > 0 && (
                <InfoTile
                  icon={Clock}
                  label={t("assetslandId.k12")}
                  value={t("assetslandId.m2", { v: Number(asset.maturity_months) })}
                />
              )}
              {metrics.unitPriceSak !== undefined && (
                <InfoTile
                  icon={Coins}
                  label={t("customAssets.unitPriceSak")}
                  value={`${fmtNum(metrics.unitPriceSak)} SAK`}
                />
              )}
              {metrics.availableUnits !== undefined && unitConfigured && (
                <InfoTile
                  icon={Layers}
                  label={t("customAssets.availableUnits")}
                  value={fmtNum(metrics.availableUnits)}
                />
              )}
              {Number(asset.total_sak_inventory) > 0 && (
                <InfoTile
                  icon={Layers}
                  label={t("customAssets.totalSak")}
                  value={fmtNum(Number(asset.total_sak_inventory))}
                />
              )}
            </div>

            {description && (
              <div className="card-luxe p-6">
                <h2 className="mb-3 text-lg font-bold text-foreground">{t("assetslandId.k1")}</h2>
                <p className="leading-relaxed text-muted-foreground">{description}</p>
              </div>
            )}

            {detailsUrl && (
              <a
                href={detailsUrl}
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex items-center gap-2 rounded-xl bg-gold/10 px-5 py-3 text-sm font-bold text-gold transition hover:bg-gold/20"
              >
                {t("assetDetail.m1")}
              </a>
            )}

            {sections.includes("gallery") && <GallerySection images={gallery} title={title} />}

            {sections.includes("documents") && <DocumentSection urls={documents} />}

            {displayFields.length > 0 &&
              (sections.includes("customFields") || sections.includes("specifications")) && (
                <CustomFieldsSection
                  fields={displayFields}
                  locale={locale}
                  title={
                    sections.includes("specifications")
                      ? t("customAssets.specifications")
                      : t("customAssets.customFields")
                  }
                />
              )}

            {sections.includes("map") && mapUrl && (
              <MapSection lat={Number(asset.lat)} lng={Number(asset.lng)} url={mapUrl} />
            )}

            <div className="card-luxe p-6">
              <div className="mb-2 flex justify-between text-sm">
                <span className="text-muted-foreground">{t("assetslandId.k2")}</span>
                <span className="num font-bold text-gold">{soldPct}%</span>
              </div>
              <div className="h-2.5 overflow-hidden rounded-full bg-secondary">
                <div
                  className="bg-gold-gradient h-full rounded-full"
                  style={{ width: `${soldPct}%` }}
                />
              </div>
              <p className="num mt-3 text-sm text-muted-foreground">
                {t("customAssets.availableSak")} {fmtNum(Number(asset.available_sak ?? 0))} /{" "}
                {fmtNum(Number(asset.total_sak_inventory ?? 0))} SAK
              </p>
            </div>
          </div>

          <InvestPanel
            land={{
              id: String(asset.id),
              status: String(asset.status ?? ""),
              available_sak: Number(asset.available_sak ?? 0),
              available_units: Number(financial.available_units ?? 0),
              unit_price_sak: Number(financial.unit_price_sak ?? 0),
              min_investment_units: Number(financial.min_investment_units ?? 1),
              unit_configured: unitConfigured,
            }}
          />
        </div>
      </div>
    </PublicLayout>
  );
}

function safeUrl(value: unknown): string | null {
  if (typeof value !== "string" || !value.trim()) return null;
  try {
    const parsed = new URL(value.trim());
    if (parsed.protocol !== "https:" && parsed.protocol !== "http:") return null;
    return parsed.toString();
  } catch {
    return null;
  }
}

function publicUrls(value: unknown): string[] {
  if (!Array.isArray(value)) return [];
  return value.map((item) => safeUrl(item)).filter((item): item is string => item !== null);
}

function hasDisplayValue(value: unknown): boolean {
  if (value === null || value === undefined) return false;
  if (typeof value === "string") return value.trim().length > 0;
  if (Array.isArray(value)) return value.length > 0;
  return true;
}

function formatFieldValue(field: DisplayPublicField, locale: string): ReactNode {
  const type = String(field.fieldType ?? field.field_type ?? "").toLowerCase();
  const value = field.value;

  if (type === "boolean") {
    return value ? t("customAssets.yes") : t("customAssets.no");
  }
  if (type === "select") {
    return optionLabel(field, value, locale);
  }
  if (type === "multi_select" && Array.isArray(value)) {
    return value
      .map((item) => optionLabel(field, item, locale))
      .join(locale === "ar" ? "، " : ", ");
  }
  if (type === "url") {
    const url = safeUrl(value);
    if (!url) return "";
    return (
      <a href={url} target="_blank" rel="noopener noreferrer" className="text-gold hover:underline">
        {url}
      </a>
    );
  }
  if ((type === "image" || type === "document") && Array.isArray(value)) {
    return (
      <div className="flex flex-wrap gap-2">
        {publicUrls(value).map((url) => (
          <a
            key={url}
            href={url}
            target="_blank"
            rel="noopener noreferrer"
            className="text-gold hover:underline"
          >
            {type === "image"
              ? t("assetBuilder.galleryImage", { v: url })
              : t("customAssets.viewDocument")}
          </a>
        ))}
      </div>
    );
  }
  if (type === "image" || type === "document") {
    const url = safeUrl(value);
    if (!url) return "";
    return (
      <a href={url} target="_blank" rel="noopener noreferrer" className="text-gold hover:underline">
        {type === "image"
          ? t("assetBuilder.galleryImage", { v: url })
          : t("customAssets.viewDocument")}
      </a>
    );
  }
  if (Array.isArray(value)) return value.map((item) => String(item)).join(", ");
  return String(value ?? "");
}

function CustomFieldsSection({
  fields,
  locale,
  title,
}: {
  fields: DisplayPublicField[];
  locale: string;
  title: string;
}) {
  return (
    <div className="card-luxe p-6">
      <h2 className="mb-4 text-lg font-bold text-foreground">{title}</h2>
      <dl className="grid gap-4 sm:grid-cols-2">
        {fields.map((field) => (
          <div key={field.fieldKey} className="rounded-xl bg-secondary/50 px-4 py-3">
            <dt className="text-xs font-semibold text-muted-foreground">
              {selectLocalizedLabel(locale, field.labelEn, field.labelAr, field.fieldKey)}
            </dt>
            <dd className="mt-1 break-words text-sm font-semibold text-foreground">
              {formatFieldValue(field, locale)}
            </dd>
          </div>
        ))}
      </dl>
    </div>
  );
}

function DocumentSection({ urls }: { urls: string[] }) {
  if (!urls.length) return null;
  return (
    <div className="card-luxe p-6">
      <h2 className="mb-3 flex items-center gap-2 text-lg font-bold text-foreground">
        <FileText className="h-5 w-5 text-gold" />
        {t("customAssets.documents")}
      </h2>
      <ul className="space-y-2">
        {urls.map((url) => (
          <li key={url}>
            <a
              href={url}
              target="_blank"
              rel="noopener noreferrer"
              className="inline-flex items-center gap-2 rounded-xl bg-gold/10 px-4 py-2 text-sm font-bold text-gold transition hover:bg-gold/20"
            >
              {t("customAssets.viewDocument")}
            </a>
          </li>
        ))}
      </ul>
    </div>
  );
}

function GallerySection({ images, title }: { images: string[]; title: string }) {
  const [active, setActive] = useState(0);
  const prev = () => setActive((i) => (i === 0 ? images.length - 1 : i - 1));
  const next = () => setActive((i) => (i === images.length - 1 ? 0 : i + 1));

  return (
    <div className="card-luxe p-6">
      <h2 className="mb-3 text-lg font-bold text-foreground">{t("assetslandId.k3")}</h2>
      <div className="relative overflow-hidden rounded-xl">
        <img
          src={images[active]}
          alt={`${title} ${active + 1}`}
          className="h-64 w-full object-cover sm:h-80"
        />
        {images.length > 1 && (
          <>
            <button
              onClick={prev}
              className="absolute top-1/2 start-2 -translate-y-1/2 rounded-full bg-black/50 p-1.5 text-white hover:bg-black/70"
            >
              <ChevronRight className="h-4 w-4 ltr:rotate-180" />
            </button>
            <button
              onClick={next}
              className="absolute top-1/2 end-2 -translate-y-1/2 rounded-full bg-black/50 p-1.5 text-white hover:bg-black/70"
            >
              <ChevronLeft className="h-4 w-4 ltr:rotate-180" />
            </button>
            <span className="absolute bottom-2 start-2 rounded-full bg-black/50 px-2.5 py-0.5 text-xs text-white">
              {active + 1} / {images.length}
            </span>
          </>
        )}
      </div>
      {images.length > 1 && (
        <div className="mt-3 flex gap-2 overflow-x-auto pb-1">
          {images.map((url, i) => (
            <button
              key={i}
              onClick={() => setActive(i)}
              className={`shrink-0 overflow-hidden rounded-lg border-2 transition ${
                i === active ? "border-gold" : "border-transparent opacity-60 hover:opacity-100"
              }`}
            >
              <img src={url} alt="" className="h-14 w-14 object-cover" />
            </button>
          ))}
        </div>
      )}
    </div>
  );
}

function MapSection({ lat, lng, url }: { lat: number; lng: number; url: string }) {
  const mapsKey = import.meta.env.VITE_GOOGLE_MAPS_API_KEY;
  const hasCoords = Number.isFinite(lat) && Number.isFinite(lng) && (lat !== 0 || lng !== 0);
  return (
    <div className="card-luxe p-6">
      <h2 className="mb-3 text-lg font-bold text-foreground">{t("assetslandId.k4")}</h2>
      {mapsKey && hasCoords && (
        <div className="overflow-hidden rounded-xl">
          <iframe
            title={t("assetslandId.k14")}
            width="100%"
            height="300"
            style={{ border: 0 }}
            loading="lazy"
            referrerPolicy="no-referrer-when-downgrade"
            src={`https://www.google.com/maps/embed/v1/place?key=${mapsKey}&q=${lat},${lng}&zoom=14`}
          />
        </div>
      )}
      <div className="mt-3 flex flex-wrap items-center gap-4 text-sm text-muted-foreground">
        {hasCoords && (
          <span className="flex items-center gap-1">
            <MapPin className="h-3.5 w-3.5 text-gold" />
            {lat.toFixed(6)}, {lng.toFixed(6)}
          </span>
        )}
        <a
          href={url}
          target="_blank"
          rel="noopener noreferrer"
          className="text-gold hover:underline"
        >
          {t("assetDetail.m2")}
        </a>
      </div>
    </div>
  );
}

function InfoTile({
  icon: Icon,
  label,
  value,
}: {
  icon: typeof MapPin;
  label: string;
  value: string;
}) {
  return (
    <div className="card-luxe p-4">
      <Icon className="mb-2 h-5 w-5 text-gold" />
      <p className="text-xs text-muted-foreground">{label}</p>
      <p className="num mt-0.5 font-bold text-foreground">{value}</p>
    </div>
  );
}

interface InvestPanelLand {
  id: string;
  status: string;
  available_sak: number;
  available_units: number;
  unit_price_sak: number;
  min_investment_units: number;
  unit_configured: boolean;
}

function InvestPanel({ land }: { land: InvestPanelLand }) {
  const { session } = useSession();
  const { data: profile } = useProfile(session?.user.id);
  const { data: gold } = useQuery(goldQuery);
  const { data: config } = useQuery(configQuery);
  const price = sakPrice(gold, config);
  const navigate = useNavigate();
  const queryClient = useQueryClient();

  const purchasable = cardMetrics(land).canInvest;
  const unitConfigured = land.unit_configured && land.unit_price_sak > 0;
  const unitPrice = unitConfigured ? land.unit_price_sak : null;
  const minUnits = unitConfigured && land.min_investment_units > 0 ? land.min_investment_units : 1;
  const maxSak = land.available_sak;
  const maxUnits = unitPrice != null ? Math.floor(maxSak / unitPrice) : 0;
  const maxQty = unitConfigured ? maxUnits : maxSak;
  const [qty, setQty] = useState(minUnits);
  const effectiveQty = unitConfigured ? Math.max(minUnits, qty) : qty;
  const sakAmount = unitPrice != null ? effectiveQty * unitPrice : effectiveQty;
  const cost = price != null && sakAmount > 0 ? sakAmount * price : null;

  // Investment requests are immutable requests, never executed holdings.
  const mutation = useMutation({
    mutationFn: async () => {
      if (cost == null || cost <= 0) throw new Error(t("assetslandId.k18"));
      const res = await investmentRequestsApi.create({
        landId: land.id,
        ...(unitConfigured ? { units: effectiveQty } : { amountUsd: cost }),
      });
      return res.data.data as { id: string };
    },
    onSuccess: (created) => {
      toast.success(t("assetslandId.k19"));
      queryClient.invalidateQueries();
      navigate({ to: "/investment-requests/$id/payment", params: { id: created.id } });
    },
    onError: (e: unknown) => {
      const msg =
        (e as { response?: { data?: { error?: { message?: string } } } })?.response?.data?.error
          ?.message ||
        (e as Error)?.message ||
        "";
      toast.error(
        msg.includes("active investment request")
          ? t("assetslandId.k20")
          : msg || t("assetslandId.k21"),
      );
    },
  });

  return (
    <aside className="card-luxe gold-ring sticky top-24 h-fit p-6">
      <h2 className="text-lg font-bold text-foreground">{t("assetslandId.k5")}</h2>
      {!purchasable ? (
        <p className="mt-4 rounded-lg bg-muted px-4 py-3 text-sm text-muted-foreground">
          {t("assetslandId.k10001")}
        </p>
      ) : (
        <>
          {unitPrice != null && (
            <p className="mt-3 rounded-lg bg-gold/10 px-4 py-2.5 text-xs font-bold text-gold">
              {t("customAssets.unitPriceHint", { v: fmtNum(unitPrice) })}
            </p>
          )}
          <label
            className="mt-5 mb-2 block text-sm font-semibold text-foreground"
            htmlFor="sak-qty"
          >
            {unitConfigured ? t("customAssets.quantityUnits") : t("customAssets.sakAmount")}
          </label>
          <input
            id="sak-qty"
            type="number"
            min={unitConfigured ? minUnits : 1}
            max={maxQty || undefined}
            value={qty}
            onChange={(e) => setQty(Math.max(0, Number(e.target.value)))}
            className="num w-full rounded-xl border border-input bg-background px-4 py-3 text-lg font-bold text-foreground outline-none focus:border-gold"
          />
          {maxQty > 0 && (
            <p className="num mt-1.5 text-xs text-muted-foreground">
              {t("_authenticatedMarketplace.k10007")} {fmtNum(maxQty)}{" "}
              {unitConfigured ? t("customAssets.availableUnits") : "SAK"}
            </p>
          )}
          {unitConfigured && (
            <p className="mt-1.5 text-xs text-muted-foreground">
              {t("customAssets.minUnitsHint", { v: fmtNum(minUnits) })}
            </p>
          )}
          <div className="mt-4 space-y-2 text-sm">
            <div className="flex justify-between">
              <span className="text-muted-foreground">{t("customAssets.sakAmount")}</span>
              <span className="num font-semibold text-foreground">{fmtNum(sakAmount)} SAK</span>
            </div>
            <div className="flex justify-between">
              <span className="text-muted-foreground">{t("assetslandId.k6")}</span>
              <span className="num font-semibold text-foreground">
                {price != null ? fmtUSD(price) : "…"}
              </span>
            </div>
            <div className="flex justify-between border-t border-border pt-2">
              <span className="text-muted-foreground">{t("assetslandId.k7")}</span>
              <span className="num text-lg font-bold text-gold">
                {cost != null ? fmtUSD(cost) : "…"}
              </span>
            </div>
          </div>

          {!session ? (
            <Link
              to="/auth"
              search={{ mode: "register" }}
              className="bg-gold-gradient shadow-gold mt-6 block rounded-xl py-3.5 text-center font-bold text-primary-foreground"
            >
              {t("assetslandId.k10003")}
            </Link>
          ) : profile?.kyc_status !== "approved" ? (
            <Link
              to="/kyc"
              className="mt-6 block rounded-xl border border-warning/40 bg-warning/10 py-3.5 text-center font-bold text-warning"
            >
              {t("assetslandId.k10004")}
            </Link>
          ) : (
            <button
              onClick={() => mutation.mutate()}
              disabled={
                mutation.isPending ||
                effectiveQty <= 0 ||
                effectiveQty > maxQty ||
                (unitConfigured && effectiveQty < minUnits)
              }
              className="bg-gold-gradient shadow-gold mt-6 w-full rounded-xl py-3.5 font-bold text-primary-foreground disabled:opacity-50"
            >
              {mutation.isPending ? t("assetslandId.k22") : t("assetslandId.k23")}
            </button>
          )}
          <p className="mt-3 text-center text-xs text-muted-foreground/70">
            {t("assetslandId.k10005")}
          </p>
        </>
      )}
    </aside>
  );
}
