import { createFileRoute, Link, useNavigate } from "@tanstack/react-router";
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { useMemo, useState } from "react";
import { toast } from "sonner";
import {
  ArrowLeftRight,
  ShoppingCart,
  ArrowDownToLine,
  ArrowUpFromLine,
  AlertTriangle,
  CheckCircle2,
  Store,
} from "lucide-react";
import { PortalShell } from "@/components/PortalShell";
import { StatsCard } from "@/components/shared/ui-kit";
import { useSession, useWallet } from "@/hooks/useAuth";
import { fmtUSD, fmtSAK, fmtNum } from "@/lib/format";
import { marketplaceApi } from "@/api/marketplace.api";
import { profileApi } from "@/api/profile.api";
import { goldQuery, configQuery, sakPrice } from "@/lib/queries";
import { cn } from "@/lib/utils";
import { t } from "@/i18n";

export const Route = createFileRoute("/_authenticated/convert")({
  component: ConvertPage,
});

type GoldUnitKey = "lira" | "half_ounce" | "ounce" | "half_kilo" | "kilo";

/** Display labels for the units the server prices. */
const GOLD_UNIT_LABELS: Record<string, string> = {
  lira: "convert.unitLira",
  half_ounce: "convert.unitHalfOunce",
  ounce: "convert.unitOunce",
  half_kilo: "convert.unitHalfKilo",
  kilo: "convert.unitKilo",
};

const QUICK_AMOUNTS = [250, 500, 1200, 5000];

/** Gold unit illustration: a coin for the lira, bars for the rest. */
function GoldUnitArt({ kind }: { kind: GoldUnitKey }) {
  return (
    <svg viewBox="0 0 96 72" className="h-[72px] w-24" aria-hidden="true">
      <defs>
        <linearGradient id="gcu-face" x1="0" y1="0" x2="0.9" y2="1">
          <stop offset="0" stopColor="#F0DA92" />
          <stop offset="0.5" stopColor="#C9A84C" />
          <stop offset="1" stopColor="#9A7A2E" />
        </linearGradient>
        <linearGradient id="gcu-top" x1="0" y1="0" x2="0.9" y2="1">
          <stop offset="0" stopColor="#FBEBBE" />
          <stop offset="0.5" stopColor="#E8C84E" />
          <stop offset="1" stopColor="#C9A84C" />
        </linearGradient>
      </defs>
      {kind === "lira" && (
        <>
          <ellipse cx="48" cy="66" rx="26" ry="4" fill="#0A0E1A" opacity="0.1" />
          <circle cx="48" cy="34" r="28" fill="url(#gcu-face)" />
          <circle
            cx="48"
            cy="34"
            r="28"
            fill="none"
            stroke="#8A6C26"
            strokeOpacity="0.45"
            strokeWidth="1.2"
          />
          <circle
            cx="48"
            cy="34"
            r="22"
            fill="none"
            stroke="#8A6C26"
            strokeOpacity="0.35"
            strokeWidth="1.2"
          />
          <path
            d="M48 21.5l3.4 7.2 7.9.9-5.9 5.3 1.6 7.8-7-3.9-7 3.9 1.6-7.8-5.9-5.3 7.9-.9z"
            fill="#7A5F22"
            opacity="0.55"
          />
          <path
            d="M48 24.5l2.6 5.5 6 .7-4.5 4 1.2 5.9-5.3-3-5.3 3 1.2-5.9-4.5-4 6-.7z"
            fill="#F5E3AE"
            opacity="0.75"
          />
        </>
      )}
      {kind === "half_ounce" && (
        <>
          <ellipse cx="48" cy="63" rx="26" ry="4" fill="#0A0E1A" opacity="0.1" />
          <path d="M20 34h56v18a6 6 0 0 1-6 6H26a6 6 0 0 1-6-6z" fill="url(#gcu-face)" />
          <path d="M26 20h56l-6 14H20z" fill="url(#gcu-top)" />
          <path d="M20 34h56v4H20z" fill="#8A6C26" opacity="0.25" />
        </>
      )}
      {kind === "ounce" && (
        <>
          <ellipse cx="48" cy="64" rx="32" ry="4.2" fill="#0A0E1A" opacity="0.1" />
          <path d="M14 32h68v20a7 7 0 0 1-7 7H21a7 7 0 0 1-7-7z" fill="url(#gcu-face)" />
          <path d="M22 15h60l-8 17H14z" fill="url(#gcu-top)" />
          <path d="M14 32h68v4.5H14z" fill="#8A6C26" opacity="0.25" />
        </>
      )}
      {kind === "half_kilo" && (
        <>
          <ellipse cx="48" cy="66" rx="36" ry="4.4" fill="#0A0E1A" opacity="0.1" />
          <path d="M10 44h76v12a7 7 0 0 1-7 7H17a7 7 0 0 1-7-7z" fill="url(#gcu-face)" />
          <path d="M17 30h70l-7 14H10z" fill="url(#gcu-top)" />
          <path d="M18 40h60l-2 4H20z" fill="url(#gcu-face)" />
          <path d="M22 26h62l-4 8H18z" fill="url(#gcu-top)" />
          <path d="M10 44h76v4H10z" fill="#8A6C26" opacity="0.22" />
        </>
      )}
      {kind === "kilo" && (
        <>
          <ellipse cx="48" cy="67" rx="38" ry="4.4" fill="#0A0E1A" opacity="0.1" />
          <path d="M6 48h84v10a7 7 0 0 1-7 7H13a7 7 0 0 1-7-7z" fill="url(#gcu-face)" />
          <path d="M13 34h84l-7 14H6z" fill="url(#gcu-top)" />
          <path d="M14 44h68l-2 4H16z" fill="url(#gcu-face)" />
          <path d="M19 30h68l-5 10H14z" fill="url(#gcu-top)" />
          <path d="M22 26h60l-3 6H19z" fill="url(#gcu-top)" />
          <path d="M6 48h84v4H6z" fill="#8A6C26" opacity="0.22" />
        </>
      )}
    </svg>
  );
}

function ConvertPage() {
  const { session } = useSession();
  const userId = session?.user.id;
  const { data: wallet } = useWallet(userId);
  const queryClient = useQueryClient();
  const [mode, setMode] = useState<"buy" | "sell">("buy");
  const [holdingId, setHoldingId] = useState("");
  const [amount, setAmount] = useState("");
  const [selectedUnit, setSelectedUnit] = useState<GoldUnitKey | null>(null);
  const [success, setSuccess] = useState<Record<string, unknown> | null>(null);

  const { data: gold } = useQuery(goldQuery);
  const { data: config } = useQuery(configQuery);
  const livePrice = sakPrice(gold, config);

  const { data: catalog } = useQuery({
    queryKey: ["marketplace-catalog-convert"],
    enabled: !!userId,
    queryFn: async () => {
      const res = await marketplaceApi.getCatalog();
      return res.data.data;
    },
  });

  const { data: holdings } = useQuery({
    queryKey: ["my-holdings-convert", userId],
    enabled: !!userId,
    queryFn: async () => {
      const res = await profileApi.holdings();
      const raw = res.data.data;
      return Array.isArray(raw) ? raw : [];
    },
  });

  const price = livePrice ?? (catalog?.price != null ? Number(catalog.price) : null);
  const feePct = catalog?.sell_fee_percent != null ? Number(catalog.sell_fee_percent) : null;
  const availableHoldings = (Array.isArray(holdings) ? holdings : []).filter(
    (h: { status: string }) => h.status !== "sold",
  );

  const sakToGoldRatio =
    config?.sak_to_gold_ratio != null && Number(config.sak_to_gold_ratio) > 0
      ? Number(config.sak_to_gold_ratio)
      : null;

  // Every price on this page comes from the server catalogue, which prices each
  // unit from the live gold quote. The client never computes a price.
  const { data: catalogue } = useQuery({
    queryKey: ["marketplace-gold-units"],
    enabled: !!userId,
    refetchInterval: 60_000,
    queryFn: async () => {
      const res = await marketplaceApi.getGoldUnits();
      return res.data.data;
    },
  });

  const units = useMemo(
    () =>
      (catalogue?.units ?? []).map((unit) => ({
        key: unit.key as GoldUnitKey,
        priceUsd: unit.price_usd != null ? Number(unit.price_usd) : null,
        sakEquivalent: unit.sak_equivalent != null ? Number(unit.sak_equivalent) : null,
        labelKey: GOLD_UNIT_LABELS[unit.key] ?? unit.key,
      })),
    [catalogue],
  );

  const purchaseDiscountPercent = catalogue?.purchase_discount_percent ?? 0;

  const enteredUsd = Math.max(0, Number(amount) || 0);
  const discountUsd = (enteredUsd * purchaseDiscountPercent) / 100;
  const netUsd = enteredUsd - discountUsd;
  const netSak = price != null && price > 0 ? netUsd / price : null;

  const pricedUnits = units.filter(
    (u): u is (typeof units)[number] & { priceUsd: number } => u.priceUsd != null,
  );
  const cheapestUnit =
    pricedUnits.length > 0
      ? pricedUnits.reduce((min, u) => (u.priceUsd < min.priceUsd ? u : min), pricedUnits[0])
      : null;
  const isCovered = cheapestUnit != null && netUsd >= cheapestUnit.priceUsd;

  // Selection falls back to the cheapest covered unit, so there is always a
  // sensible target without an effect syncing state.
  const activeUnit =
    units.find((u) => u.key === selectedUnit && u.priceUsd != null && netUsd >= u.priceUsd) ??
    pricedUnits.find((u) => netUsd >= u.priceUsd);

  const qty = Math.max(0, Number(amount) || 0);
  const sellFee = mode === "sell" && feePct != null ? (qty * (price ?? 0) * feePct) / 100 : 0;
  const sellNetUsd = mode === "sell" && price != null ? qty * price - sellFee : null;

  const maxSell =
    mode === "sell" && holdingId
      ? Math.floor(
          Number(
            (
              availableHoldings.find((h: { id: string }) => h.id === holdingId) as
                { sak_owned: number | string } | undefined
            )?.sak_owned ?? 0,
          ),
        )
      : 0;

  const [buyResult, setBuyResult] = useState<{
    payment_request: { id: string };
  } | null>(null);

  const buyMutation = useMutation({
    mutationFn: async (input: { unit: string; amountUsd: number }) => {
      const res = await marketplaceApi.purchaseGoldUnit(input);
      return res.data.data;
    },
    onSuccess: (result) => {
      setBuyResult({ payment_request: { id: result.payment_request.id } });
      toast.success(
        t("convert.purchasePending", { unit: result.gold_unit.key, sak: result.sak_equivalent }),
      );
      queryClient.invalidateQueries({ queryKey: ["wallet"] });
      queryClient.invalidateQueries({ queryKey: ["marketplace-gold-units"] });
      queryClient.invalidateQueries({ queryKey: ["payment-requests"] });
    },
    onError: (err: unknown) => {
      const e = err as { response?: { data?: { error?: { message?: string } } } };
      const msg = e?.response?.data?.error?.message || (err as Error)?.message || "";
      toast.error(msg || t("convert.purchaseError"));
    },
  });

  const navigate = useNavigate();
  const mutation = useMutation({
    mutationFn: async (): Promise<{ data: { data: Record<string, unknown> } }> =>
      marketplaceApi.convert({
        direction: "sell",
        sakAmount: amount,
        holdingId,
      }),
    onSuccess: (res) => {
      setSuccess(res.data.data ?? res.data);
      toast.success(t("_authenticatedConvert.k18"));
      queryClient.invalidateQueries({ queryKey: ["wallet"] });
      queryClient.invalidateQueries({ queryKey: ["holdings"] });
      queryClient.invalidateQueries({ queryKey: ["payment-requests"] });
    },
    onError: (err: unknown) => {
      const e = err as { response?: { data?: { error?: { message?: string } } } };
      const msg = e?.response?.data?.error?.message || (err as Error)?.message || "";
      toast.error(msg || t("_authenticatedConvert.k22"));
    },
  });

  function submitSell() {
    if (mutation.isPending) return;
    if (!qty || qty <= 0) {
      toast.error(t("_authenticatedConvert.k23"));
      return;
    }
    if (!holdingId) {
      toast.error(t("_authenticatedConvert.k25"));
      return;
    }
    setSuccess(null);
    mutation.mutate();
  }

  const buyCtaLabel =
    enteredUsd <= 0
      ? t("convert.ctaEnterAmount")
      : !isCovered || !activeUnit
        ? t("convert.ctaNotEnough")
        : t("convert.ctaConvert", {
            net: fmtUSD(netUsd),
            unit: t(activeUnit.labelKey),
            sak: fmtNum(activeUnit.sakEquivalent ?? 0, 1),
          });

  return (
    <PortalShell title={t("_authenticatedConvert.k10")}>
      {success ? (
        <SuccessReceipt
          result={success}
          price={price}
          onReset={() => {
            setSuccess(null);
            setAmount("");
          }}
        />
      ) : (
        <>
          <div className="grid gap-4 sm:grid-cols-3">
            <StatsCard
              title={t("_authenticatedConvert.k11")}
              value={price != null ? fmtUSD(price) : "…"}
              subtitle={
                config ? t("convert.m1", { v: fmtNum(config.sak_to_gold_ratio, 4) }) : undefined
              }
              icon={ArrowLeftRight}
              variant="gold"
            />
            <StatsCard
              title={t("_authenticatedConvert.k12")}
              value={wallet ? fmtSAK(Number(wallet.sak_balance), 2) : "…"}
              icon={ShoppingCart}
              variant="info"
            />
            <StatsCard
              title={t("_authenticatedConvert.k13")}
              value={feePct != null ? `${fmtNum(feePct, 2)}%` : "…"}
              subtitle={t("_authenticatedConvert.k14")}
              icon={ArrowLeftRight}
              variant="warning"
            />
          </div>

          <div className="card-luxe mt-6 p-6">
            <div className="mb-6 flex rounded-xl bg-secondary p-1">
              <button
                type="button"
                onClick={() => {
                  setMode("buy");
                  setSuccess(null);
                }}
                className={`flex-1 rounded-lg py-2.5 text-sm font-bold ${mode === "buy" ? "bg-gold-gradient text-primary-foreground" : "text-muted-foreground"}`}
              >
                <ArrowDownToLine className="ms-1 inline h-4 w-4" /> {t("convert.directionBuy")}
              </button>
              <button
                type="button"
                onClick={() => {
                  setMode("sell");
                  setSuccess(null);
                }}
                className={`flex-1 rounded-lg py-2.5 text-sm font-bold ${mode === "sell" ? "bg-gold-gradient text-primary-foreground" : "text-muted-foreground"}`}
              >
                <ArrowUpFromLine className="ms-1 inline h-4 w-4" /> {t("convert.directionSell")}
              </button>
            </div>

            {mode === "buy" ? (
              <>
                <label
                  htmlFor="convert-amount"
                  className="mb-1 block text-xs font-semibold text-muted-foreground"
                >
                  {t("convert.amountUsd")}
                </label>
                <div className="relative">
                  <input
                    id="convert-amount"
                    type="number"
                    min={0}
                    inputMode="decimal"
                    value={amount}
                    onChange={(e) => setAmount(e.target.value)}
                    placeholder="0"
                    className="num w-full rounded-xl border border-border bg-secondary/60 px-4 py-3 pe-16 text-lg font-bold text-foreground outline-none focus:border-gold"
                  />
                  <span className="pointer-events-none absolute inset-y-0 end-4 flex items-center text-xs font-semibold text-muted-foreground">
                    USD
                  </span>
                </div>
                <div className="mt-3 flex flex-wrap items-center gap-2">
                  {QUICK_AMOUNTS.map((value) => (
                    <button
                      key={value}
                      type="button"
                      onClick={() => setAmount(String(value))}
                      className={cn(
                        "num rounded-full border px-3 py-1 text-xs font-semibold",
                        Number(amount) === value
                          ? "border-gold bg-gold/10 text-gold-deep"
                          : "border-border text-muted-foreground",
                      )}
                    >
                      ${fmtNum(value)}
                    </button>
                  ))}
                  <span className="text-xs text-muted-foreground">
                    {t("convert.quickAmountsNote")}
                  </span>
                </div>

                <div className="mt-4 rounded-xl bg-secondary/60 p-4 text-sm">
                  <div className="flex justify-between py-1">
                    <span className="text-muted-foreground">{t("convert.enteredAmount")}</span>
                    <span className="num font-bold text-foreground">{fmtUSD(enteredUsd)}</span>
                  </div>
                  <div className="flex justify-between py-1">
                    <span className="text-muted-foreground">
                      {t("convert.purchaseDiscount")}{" "}
                      <span className="num">{fmtNum(purchaseDiscountPercent, 0)}%</span>
                    </span>
                    <span className="num font-semibold text-destructive">
                      − {fmtUSD(discountUsd)}
                    </span>
                  </div>
                  <div className="flex items-center justify-between border-t border-border/60 py-2">
                    <span className="font-semibold text-foreground">
                      {t("convert.netAfterDiscount")}
                    </span>
                    <span className="flex items-baseline gap-2">
                      <span className="num text-lg font-bold text-gold">{fmtUSD(netUsd)}</span>
                      {netSak != null && (
                        <span className="num text-xs text-muted-foreground">
                          {t("convert.netSak", { v: fmtNum(netSak, 2) })}
                        </span>
                      )}
                    </span>
                  </div>
                </div>

                {cheapestUnit && enteredUsd > 0 && (
                  <div
                    className={cn(
                      "mt-4 flex flex-wrap items-start gap-3 rounded-xl border p-4",
                      isCovered
                        ? "border-success/40 bg-success/10"
                        : "border-warning/40 bg-warning/10",
                    )}
                  >
                    {isCovered ? (
                      <CheckCircle2 className="mt-0.5 h-5 w-5 shrink-0 text-success" />
                    ) : (
                      <AlertTriangle className="mt-0.5 h-5 w-5 shrink-0 text-warning" />
                    )}
                    <div className="min-w-0 flex-1">
                      <p
                        className={cn(
                          "text-sm font-bold",
                          isCovered ? "text-success" : "text-warning",
                        )}
                      >
                        {isCovered
                          ? t("convert.statusEnoughTitle")
                          : t("convert.statusNotEnoughTitle")}
                      </p>
                      <p className="mt-1 text-xs text-muted-foreground">
                        {isCovered
                          ? t("convert.statusEnoughBody", { net: fmtUSD(netUsd) })
                          : t("convert.statusNotEnoughBody", {
                              gap: fmtUSD(cheapestUnit.priceUsd - netUsd),
                              unit: t(cheapestUnit.labelKey),
                            })}
                      </p>
                    </div>
                    {!isCovered && (
                      <Link
                        to="/marketplace"
                        className="rounded-lg border border-border bg-card px-3 py-2 text-xs font-bold text-foreground"
                      >
                        <Store className="ms-1 inline h-3.5 w-3.5" />
                        {t("convert.buyAssetInstead")}
                      </Link>
                    )}
                  </div>
                )}

                <div className="mt-6 flex flex-wrap items-center justify-between gap-2">
                  <p className="text-sm font-bold text-foreground">{t("convert.goldUnitsTitle")}</p>
                  {price != null && sakToGoldRatio != null && (
                    <span className="num text-xs text-muted-foreground">
                      {t("convert.sakPriceNote", {
                        price: fmtUSD(price),
                        g: fmtNum(sakToGoldRatio, 4),
                      })}
                    </span>
                  )}
                </div>

                <div className="mt-3 grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-5">
                  {units.map((unit) => {
                    const covered = unit.priceUsd != null && netUsd >= unit.priceUsd;
                    const isActive = activeUnit?.key === unit.key;
                    return (
                      <button
                        key={unit.key}
                        type="button"
                        disabled={!covered}
                        onClick={() => setSelectedUnit(unit.key)}
                        className={cn(
                          "rounded-xl border p-3 text-center transition",
                          covered
                            ? "border-border bg-card hover:border-gold"
                            : "border-dashed border-border bg-secondary/40 opacity-60",
                          isActive && "border-gold bg-gold/5 ring-1 ring-gold/40",
                        )}
                      >
                        <div className="flex justify-center">
                          <GoldUnitArt kind={unit.key} />
                        </div>
                        <p className="mt-1 text-xs font-bold text-foreground">{t(unit.labelKey)}</p>
                        <p className="num mt-1 text-sm font-bold text-gold">
                          {unit.priceUsd != null ? fmtUSD(unit.priceUsd) : "…"}
                        </p>
                        {unit.sakEquivalent != null && (
                          <p className="num text-[11px] text-muted-foreground">
                            {fmtSAK(unit.sakEquivalent, 1)}
                          </p>
                        )}
                        <span
                          className={cn(
                            "mt-2 inline-flex items-center gap-1 rounded-full px-2 py-0.5 text-[10px] font-bold",
                            covered ? "bg-success/15 text-success" : "bg-warning/15 text-warning",
                          )}
                        >
                          {covered ? (
                            <>
                              <CheckCircle2 className="h-3 w-3" />
                              {t("convert.covered")}
                            </>
                          ) : unit.priceUsd != null ? (
                            t("convert.short", { gap: fmtUSD(unit.priceUsd - netUsd) })
                          ) : (
                            "…"
                          )}
                        </span>
                      </button>
                    );
                  })}
                </div>

                <button
                  type="button"
                  onClick={() => {
                    if (!activeUnit) return;
                    setBuyResult(null);
                    buyMutation.mutate({ unit: activeUnit.key, amountUsd: enteredUsd });
                  }}
                  disabled={buyMutation.isPending || !isCovered || !activeUnit || enteredUsd <= 0}
                  className="bg-gold-gradient mt-6 w-full rounded-xl px-5 py-3 text-sm font-bold text-primary-foreground disabled:opacity-60"
                >
                  {buyMutation.isPending ? t("_authenticatedConvert.k27") : buyCtaLabel}
                </button>
                {buyResult && (
                  <p className="mt-2 text-center text-xs text-muted-foreground">
                    {t("convert.paymentRequestNote", { id: buyResult.payment_request.id })}
                  </p>
                )}

                <button
                  type="button"
                  onClick={() => {
                    setMode("sell");
                    setSuccess(null);
                  }}
                  className="mt-4 w-full text-center text-xs text-muted-foreground underline-offset-4 hover:underline"
                >
                  <ArrowUpFromLine className="ms-1 inline h-3 w-3" />
                  {t("convert.sellSecondaryNote")}
                </button>
              </>
            ) : (
              <>
                <label className="mb-1 block text-xs font-semibold text-muted-foreground">
                  {t("_authenticatedConvert.k3")}
                </label>
                <div className="mb-4">
                  <select
                    value={holdingId}
                    onChange={(e) => setHoldingId(e.target.value)}
                    className="w-full rounded-xl border border-border bg-secondary/60 px-4 py-2.5 text-sm text-foreground outline-none focus:border-gold"
                  >
                    <option value="">{t("_authenticatedConvert.k3")}</option>
                    {availableHoldings.map(
                      (h: {
                        id: string;
                        sak_owned: number | string;
                        land?: { title_ar?: string } | null;
                      }) => (
                        <option key={h.id} value={h.id}>
                          {h.land?.title_ar ?? t("_authenticatedConvert.k26")}{" "}
                          {t("_authenticatedConvert.k10004")} {fmtNum(h.sak_owned, 2)} SAK
                        </option>
                      ),
                    )}
                  </select>
                </div>
                <label className="mb-1 block text-xs font-semibold text-muted-foreground">
                  {t("_authenticatedConvert.k10001")}
                </label>
                <input
                  type="number"
                  min={0}
                  inputMode="numeric"
                  value={amount}
                  onChange={(e) => setAmount(e.target.value)}
                  placeholder="0"
                  className="w-full rounded-xl border border-border bg-secondary/60 px-4 py-2.5 text-sm text-foreground outline-none focus:border-gold"
                />
                {qty > maxSell && holdingId && maxSell > 0 && (
                  <p className="mt-2 text-xs font-semibold text-warning">
                    {t("_authenticatedConvert.k10005")}
                    {fmtNum(maxSell, 2)} SAK).
                  </p>
                )}
                {qty > 0 && price != null && (
                  <div className="mt-4 rounded-xl bg-secondary/60 p-4 text-sm">
                    <div className="flex justify-between py-1">
                      <span className="text-muted-foreground">{t("_authenticatedConvert.k4")}</span>
                      <span className="num font-bold text-foreground">{fmtUSD(qty * price)}</span>
                    </div>
                    <div className="flex justify-between py-1">
                      <span className="text-muted-foreground">
                        {t("_authenticatedConvert.k10006")}
                        {fmtNum(feePct ?? 0, 2)}%)
                      </span>
                      <span className="num font-semibold text-destructive">−{fmtUSD(sellFee)}</span>
                    </div>
                    <div className="flex justify-between border-t border-border/60 py-2">
                      <span className="text-muted-foreground">{t("_authenticatedConvert.k5")}</span>
                      <span className="num font-bold text-gold">
                        {sellNetUsd != null ? fmtUSD(sellNetUsd) : "…"}
                      </span>
                    </div>
                  </div>
                )}

                <button
                  type="button"
                  onClick={submitSell}
                  disabled={mutation.isPending}
                  className="bg-gold-gradient mt-6 w-full rounded-xl px-5 py-3 text-sm font-bold text-primary-foreground disabled:opacity-60"
                >
                  {mutation.isPending
                    ? t("_authenticatedConvert.k27")
                    : t("_authenticatedConvert.k29")}
                </button>
              </>
            )}
          </div>
        </>
      )}
    </PortalShell>
  );
}

function SuccessReceipt({
  result,
  price,
  onReset,
}: {
  result: Record<string, unknown>;
  price: number | null;
  onReset: () => void;
}) {
  const receipt = (result?.receipt ?? {}) as Record<string, unknown>;
  const order = (result?.order ?? {}) as Record<string, unknown>;
  const paymentRequest = (result?.payment_request ?? {}) as Record<string, unknown>;

  const sakQty = (receipt?.sakAmount ??
    order?.sak_quantity ??
    order?.sakQuantity ??
    (result as { sakAmount?: number }).sakAmount ??
    null) as number | string | null;
  const totalUsd = ((receipt?.totalCostSak as number | undefined) ??
    (order?.total_usd as number | undefined) ??
    null) as number | null;

  return (
    <div className="card-luxe p-6 text-center">
      <div className="mx-auto mb-4 flex h-14 w-14 items-center justify-center rounded-full bg-success/15">
        <ArrowLeftRight className="h-7 w-7 text-success" />
      </div>
      <h2 className="text-lg font-bold text-foreground">{t("_authenticatedConvert.k31")}</h2>
      <p className="mt-1 text-sm text-muted-foreground">{t("_authenticatedConvert.k33")}</p>

      <div className="mx-auto mt-6 max-w-sm space-y-2 rounded-xl bg-secondary/60 p-4 text-sm">
        {sakQty != null && (
          <div className="flex justify-between">
            <span className="text-muted-foreground">{t("_authenticatedConvert.k6")}</span>
            <span className="num font-bold text-gold">{fmtSAK(sakQty, 2)}</span>
          </div>
        )}
        {totalUsd != null && (
          <div className="flex justify-between">
            <span className="text-muted-foreground">{t("_authenticatedConvert.k7")}</span>
            <span className="num font-bold text-foreground">{fmtUSD(totalUsd)}</span>
          </div>
        )}
        {price != null && (
          <div className="flex justify-between">
            <span className="text-muted-foreground">{t("_authenticatedConvert.k8")}</span>
            <span className="num font-bold text-foreground">{fmtUSD(price)}</span>
          </div>
        )}
        {paymentRequest && typeof paymentRequest === "object" && "status" in paymentRequest && (
          <div className="flex justify-between">
            <span className="text-muted-foreground">{t("_authenticatedConvert.k9")}</span>
            <span className="num font-bold text-warning">{String(paymentRequest.status)}</span>
          </div>
        )}
      </div>

      {order && typeof order === "object" && "id" in order && (
        <p className="mt-3 text-xs text-muted-foreground">
          {t("_authenticatedConvert.k10007")}{" "}
          <span className="num">{String((order as { id: string }).id)}</span>
        </p>
      )}

      <div className="mt-6 flex flex-wrap justify-center gap-3">
        <Link
          to="/transactions"
          className="bg-gold-gradient rounded-lg px-5 py-2.5 text-sm font-bold text-primary-foreground"
        >
          {t("_authenticatedConvert.k10004")}
        </Link>
        <button
          type="button"
          onClick={onReset}
          className="rounded-lg border border-border bg-secondary px-5 py-2.5 text-sm font-bold text-foreground"
        >
          {t("_authenticatedConvert.k10005")}
        </button>
      </div>
    </div>
  );
}
