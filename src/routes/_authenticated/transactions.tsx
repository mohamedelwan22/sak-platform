import { createFileRoute } from "@tanstack/react-router";
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { useState, useEffect, useCallback } from "react";
import { ReceiptText, Search, X } from "lucide-react";
import { PortalShell } from "@/components/PortalShell";
import { StatusBadge, EmptyState, Spinner, Pagination } from "@/components/shared/ui-kit";
import { useSession } from "@/hooks/useAuth";
import { fmtUSD, fmtNum, fmtDateTime } from "@/lib/format";
import { txLabel } from "@/routes/_authenticated/dashboard";
import { profileApi } from "@/api/profile.api";
import { t } from "@/i18n";

export const Route = createFileRoute("/_authenticated/transactions")({
  component: TransactionsPage,
});

const TYPES: Array<{ key: string; label: string }> = [
  { key: "buy", label: t("_authenticatedTransactions.k11") },
  { key: "sell", label: t("_authenticatedTransactions.k12") },
  { key: "deposit", label: t("_authenticatedTransactions.k13") },
  { key: "withdrawal", label: t("_authenticatedTransactions.k14") },
  { key: "transfer_in", label: t("_authenticatedTransactions.k15") },
  { key: "transfer_out", label: t("_authenticatedTransactions.k16") },
  { key: "adjustment", label: t("_authenticatedTransactions.k17") },
  { key: "profit_distribution", label: t("_authenticatedTransactions.k18") },
];

const DIRECTIONS: Array<{ key: string; label: string }> = [
  { key: "credit", label: t("_authenticatedTransactions.k19") },
  { key: "debit", label: t("_authenticatedTransactions.k20") },
];

const STATUSES: Array<{ key: string; label: string }> = [
  { key: "pending", label: t("_authenticatedTransactions.k21") },
  { key: "completed", label: t("_authenticatedTransactions.k22") },
  { key: "failed", label: t("_authenticatedTransactions.k23") },
  { key: "cancelled", label: t("_authenticatedTransactions.k24") },
];

const QUICK_FILTER_OPTIONS = [
  {
    value: "3months" as const,
    labelKey: "_authenticatedInvestorTransactions.kQuick3Months",
    ariaLabel: "Last 3 months",
  },
  {
    value: "6months" as const,
    labelKey: "_authenticatedInvestorTransactions.kQuick6Months",
    ariaLabel: "Last 6 months",
  },
  {
    value: "12months" as const,
    labelKey: "_authenticatedInvestorTransactions.kQuick12Months",
    ariaLabel: "Last 12 months",
  },
  {
    value: "3years" as const,
    labelKey: "_authenticatedInvestorTransactions.kQuick3Years",
    ariaLabel: "Last 3 years",
  },
] as const;

// Calendar-accurate date boundaries using actual month arithmetic
function useQuickFilterBounds(
  filter: typeof QUICK_FILTER_OPTIONS[number]["value"]
): { startISO: string; endISO: string } {
  const now = new Date();
  // endISO: beginning of the day after today (exclusive upper boundary)
  const endMs = new Date(now.getFullYear(), now.getMonth() + 1, 1, 0, 0, 0, 0).getTime();
  const endISO = new Date(endMs).toISOString();

  let targetMonth: number;
  let targetYear: number;

  switch (filter) {
    case "3months":
      targetMonth = now.getMonth() - 3;
      targetYear = now.getFullYear();
      break;
    case "6months":
      targetMonth = now.getMonth() - 6;
      targetYear = now.getFullYear();
      break;
    case "12months":
      targetMonth = now.getMonth() - 12;
      targetYear = now.getFullYear();
      break;
    case "3years":
      targetMonth = now.getMonth() - 36;
      targetYear = now.getFullYear();
      break;
    default:
      targetMonth = now.getMonth();
      targetYear = now.getFullYear();
  }

  // setMonth handles calendar rollover correctly (Jan 31 → Oct 31, Feb 29 leap → Feb 28)
  const startDate = new Date(targetYear, targetMonth, 1, 0, 0, 0, 0);
  const startISO = startDate.toISOString();

  return { startISO, endISO };
}

function dateToStartOfDayISO(d: Date | null): string {
  if (!d) return "";
  const copy = new Date(d.getTime());
  copy.setUTCHours(0, 0, 0, 0);
  return copy.toISOString();
}

function isoToDate(iso: string | null): Date | null {
  if (!iso) return null;
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return null;
  return d;
}

function isValidCustomRange(start: Date | null, end: Date | null): boolean {
  if (!start || !end) return false;
  return end > start;
}

function TransactionsPage() {
  const { session } = useSession();
  const userId = session?.user.id;

  // Existing filter state
  const [type, setType] = useState("");
  const [direction, setDirection] = useState("");
  const [status, setStatus] = useState("");

  // NEW: Date filter state
  const [quickFilter, setQuickFilter] = useState<string | null>(null);
  const [customStart, setCustomStart] = useState<Date | null>(null);
  const [customEnd, setCustomEnd] = useState<Date | null>(null);
  const [appliedCustomRange, setAppliedCustomRange] = useState(false);
  const [page, setPage] = useState(1);
  const [limit, setLimit] = useState(100);

  // Derived state
  const hasQuickFilter = quickFilter !== null;
  const isCustomRangeApplied = appliedCustomRange && !hasQuickFilter;

  // when quick filter changes, clear custom range
  useEffect(() => {
    if (quickFilter !== null) {
      setCustomStart(null);
      setCustomEnd(null);
      setAppliedCustomRange(false);
    }
  }, [quickFilter]);

  // when custom range changes, clear applied flag
  useEffect(() => {
    if (customStart !== null || customEnd !== null) {
      setAppliedCustomRange(false);
    }
  }, [customStart, customEnd]);

  // when page changes due to filter, reset
  useEffect(() => {
    setPage(1);
  }, [quickFilter, appliedCustomRange, customStart, customEnd]);

  // compute API params
  const apiParams = useCallback(() => {
    let startDate: string | undefined;
    let endDate: string | undefined;

    if (hasQuickFilter && quickFilter !== null) {
      const filterValue: "3months" | "6months" | "12months" | "3years" = quickFilter as "3months" | "6months" | "12months" | "3years";
      const bounds = useQuickFilterBounds(filterValue);
      startDate = bounds.startISO;
      endDate = bounds.endISO;
    } else if (isCustomRangeApplied && customStart !== null && customEnd !== null) {
      startDate = dateToStartOfDayISO(customStart);
      const endExclusive = new Date(customEnd.getTime());
      endExclusive.setUTCDate(endExclusive.getUTCDate() + 1);
      endExclusive.setUTCHours(0, 0, 0, 0);
      endDate = endExclusive.toISOString();
    }

    return {
      type: type || undefined,
      direction: direction || undefined,
      status: status || undefined,
      startDate,
      endDate,
      page: String(page),
      limit: String(limit),
    };
  }, [quickFilter, appliedCustomRange, customStart, customEnd, type, direction, status, page, limit]);

  const { data, isLoading } = useQuery({
    queryKey: [
      "investor-transactions",
      userId,
      quickFilter,
      appliedCustomRange,
      page,
      limit,
      type,
      direction,
      status,
    ],
    queryFn: async () => {
      const params = apiParams();
      const res = await profileApi.transactions(params);
      return res.data;
    },
    // keepPreviousData removed per type constraints
  });

  // API response: { data: Transaction[], total: number }
  const rawData = data ?? { data: [], total: 0 };
  const items = Array.isArray(rawData.data) ? rawData.data : [];
  const total = rawData.total ?? 0;
  const meta = {
    page,
    limit,
    total,
    totalPages: Math.ceil(total / Math.max(limit, 1)),
  };

  // Effect: reset page when filter state changes
  useEffect(() => {
    setPage(1);
  }, [quickFilter, appliedCustomRange, customStart, customEnd]);

  // Effect: apply custom range when clicked
  const handleApplyCustomRange = useCallback(() => {
    if (isValidCustomRange(customStart, customEnd)) {
      setAppliedCustomRange(true);
      setPage(1);
    }
  }, [customStart, customEnd]);

  // page size change
  const pageSizes = [25, 50, 100, 200] as const;
  const handlePageSizeChange = (newLimit: typeof pageSizes[number]) => {
    setLimit(newLimit);
    setPage(1);
  };

  // page change
  const handlePageChange = (newPage: number) => {
    setPage(newPage);
  };

  // filter change handlers
  const handleTypeChange = (value: string) => setType(value);
  const handleDirectionChange = (value: string) => setDirection(value);
  const handleStatusChange = (value: string) => setStatus(value);
  const handleFromChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const dateVal = e.target.value;
    setCustomStart(dateVal ? new Date(dateVal) : null);
    setAppliedCustomRange(false);
  };
  const handleToChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const dateVal = e.target.value;
    setCustomEnd(dateVal ? new Date(dateVal) : null);
    setAppliedCustomRange(false);
  };

  // clear all filters
  const clearAllFilters = useCallback(() => {
    setType("");
    setDirection("");
    setStatus("");
    setCustomStart(null);
    setCustomEnd(null);
    setAppliedCustomRange(false);
    setPage(1);
  }, []);

  // hasFilter derived
  const hasFilter = Boolean(type || direction || status || quickFilter !== null || (customStart !== null && customEnd !== null));

  return (
    <PortalShell title={t("_authenticatedTransactions.k10")}>
      <div className="card-luxe mb-6 p-5">
        {/* Row 1: Type, Status */}
        <div className="grid gap-4 mb-4 sm:grid-cols-2 lg:grid-cols-3">
          <div>
            <label className="mb-1 block text-xs font-semibold text-muted-foreground">
              {t("_authenticatedTransactions.k1")}
            </label>
            <select
              value={type}
              onChange={(e) => handleTypeChange(e.target.value as string)}
              className="w-full rounded-xl border border-border bg-secondary/60 px-3 py-2 text-sm text-foreground outline-none focus:border-gold"
            >
              <option value="">{t("_authenticatedTransactions.k2")}</option>
              {TYPES.map((t) => (
                <option key={t.key} value={t.key}>
                  {t.label}
                </option>
              ))}
            </select>
          </div>
          <div>
            <label className="mb-1 block text-xs font-semibold text-muted-foreground">
              {t("_authenticatedTransactions.k4")}
            </label>
            <select
              value={status}
              onChange={(e) => handleStatusChange(e.target.value as string)}
              className="w-full rounded-xl border border-border bg-secondary/60 px-3 py-2 text-sm text-foreground outline-none focus:border-gold"
            >
              <option value="">{t("_authenticatedTransactions.k5")}</option>
              {STATUSES.map((s) => (
                <option key={s.key} value={s.key}>
                  {s.label}
                </option>
              ))}
            </select>
          </div>
        </div>

        {/* Row 2: Quick Filter Buttons */}
        <div className="grid gap-2 mb-4 sm:grid-cols-4 lg:grid-cols-4">
          {QUICK_FILTER_OPTIONS.map((option) => (
            <button
              key={option.value}
              onClick={() => {
                setQuickFilter(option.value);
                setPage(1);
                setAppliedCustomRange(false);
              }}
              className={`rounded-xl border border-input bg-background px-2.5 py-1.5 text-xs text-foreground outline-none focus:border-gold transition-colors ${
                hasQuickFilter && quickFilter === option.value
                  ? "bg-gold-gradient shadow-gold"
                  : "bg-secondary"
              }`}
              aria-label={t(option.labelKey)}
            >
              {t(option.labelKey)}
            </button>
          ))}
        </div>

        {/* Row 3: Date range + Apply/Clear */}
        <div className="grid gap-3 mb-4 sm:grid-cols-2 lg:grid-cols-3">
          <div>
            <label className="mb-1.5 block text-sm font-semibold text-foreground">
              {t("_authenticatedInvestorTransactions.kStartDateLabel")}
            </label>
            <input
              type="date"
              value={customStart ? customStart.toISOString().split("T")[0] : ""}
              onChange={(e) => handleFromChange(e)}
              className="w-full rounded-xl border border-border bg-secondary/60 px-3 py-2 text-sm text-foreground outline-none focus:border-gold"
              disabled={hasQuickFilter || isLoading}
            />
          </div>
          <div>
            <label className="mb-1.5 block text-sm font-semibold text-foreground">
              {t("_authenticatedInvestorTransactions.kEndDateLabel")}
            </label>
            <input
              type="date"
              value={customEnd ? customEnd.toISOString().split("T")[0] : ""}
              onChange={(e) => handleToChange(e)}
              className="w-full rounded-xl border border-border bg-secondary/60 px-3 py-2 text-sm text-foreground outline-none focus:border-gold"
              disabled={hasQuickFilter || isLoading}
            />
          </div>
          <div className="mt-2 sm:mt-0 sm:col-span-2 lg:col-span-1">
            {customStart !== null && customEnd !== null ? (
              <div>
                {customStart > customEnd ? (
                  <p className="mt-1 text-sm text-destructive">
                    {t("_authenticatedInvestorTransactions.kStartAfterEnd")}
                  </p>
                ) : (
                  <button
                    onClick={() => handleApplyCustomRange()}
                    className="bg-gold-gradient shadow-gold rounded-lg px-3 py-1.5 text-xs font-bold text-primary-foreground"
                  >
                    {t("_authenticatedInvestorTransactions.kApply")}
                  </button>
                )}
              </div>
            ) : null}
          </div>
        </div>

        <div className="mt-3">
          <button
            type="button"
            onClick={clearAllFilters}
            className="w-full rounded-xl border border-border bg-secondary px-4 py-2 text-sm font-bold text-muted-foreground hover:text-foreground"
          >
            <X className="h-4 w-4 me-2" /> {t("_authenticatedTransactions.k10001")}
          </button>
        </div>
      </div>

      {isLoading ? (
        <Spinner />
      ) : items.length === 0 ? (
        <EmptyState
          icon={ReceiptText}
          title={
            hasFilter ? t("_authenticatedTransactions.k25") : t("_authenticatedTransactions.k26")
          }
          description={
            hasFilter ? t("_authenticatedTransactions.k27") : t("_authenticatedTransactions.k28")
          }
        />
      ) : (
        <div className="card-luxe overflow-x-auto !p-0">
          <table className="w-full min-w-180 text-sm">
            <thead>
              <tr className="border-b border-border text-start text-xs text-muted-foreground">
                <th className="px-5 py-3.5 font-semibold">{t("_authenticatedTransactions.k6")}</th>
                <th className="px-5 py-3.5 font-semibold">SAK</th>
                <th className="px-5 py-3.5 font-semibold">USD</th>
                <th className="px-5 py-3.5 font-semibold">{t("_authenticatedTransactions.k7")}</th>
                <th className="px-5 py-3.5 font-semibold">{t("_authenticatedTransactions.k8")}</th>
                <th className="px-5 py-3.5 font-semibold">{t("_authenticatedTransactions.k9")}</th>
              </tr>
            </thead>
            <tbody>
              {items.map(
                (t: {
                  id: string;
                  type: string;
                  direction: string;
                  sak_amount: string | number;
                  usd_amount: string | number;
                  sak_price_at_time?: string | number | null;
                  created_at: string;
                  status: string;
                }) => (
                  <tr
                    key={t.id}
                    className="border-b border-border/50 transition-colors hover:bg-secondary/40"
                  >
                    <td className="px-5 py-3.5 font-semibold text-foreground">
                      {txLabel(t.type)}
                    </td>
                    <td
                      className={`num px-5 py-3.5 font-bold ${t.direction === "credit" ? "text-success" : "text-destructive"}`}
                    >
                      {t.direction === "credit" ? "+" : "−"}
                      {fmtNum(Number(t.sak_amount), 2)}
                    </td>
                    <td className="num px-5 py-3.5 text-muted-foreground">
                      {fmtUSD(Number(t.usd_amount))}
                    </td>
                    <td className="num px-5 py-3.5 text-muted-foreground">
                      {t.sak_price_at_time ? fmtUSD(Number(t.sak_price_at_time)) : "—"}
                    </td>
                    <td className="px-5 py-3.5 text-xs text-muted-foreground">
                      {fmtDateTime(t.created_at)}
                    </td>
                    <td className="px-5 py-3.5">
                      <StatusBadge status={t.status} />
                    </td>
                  </tr>
                ),
              )}
            </tbody>
          </table>

          {meta.total > 0 ? (
            <Pagination
              page={meta.page}
              totalPages={meta.totalPages}
              total={meta.total}
              onPage={(p) => setPage(p)}
            />
          ) : (
            <div className="mt-6 text-muted-foreground">
              {t("_authenticatedTransactions.k26")}
            </div>
          )}

          <div className="mt-3 flex items-center justify-between">
            <span className="text-sm text-muted-foreground">
              Showing{(meta.page - 1) * (meta.limit ?? 100) + 1}-{Math.min(
                meta.page * (meta.limit ?? 100),
                meta.total
              )} of {meta.total} transactions
            </span>
            <span className="text-sm text-muted-foreground">
              Page {meta.page} of {meta.totalPages ?? 1}
            </span>
          </div>
        </div>
      )}
    </PortalShell>
  );
}