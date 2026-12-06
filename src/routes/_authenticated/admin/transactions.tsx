import { createFileRoute } from "@tanstack/react-router";
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { useState, useEffect, useCallback } from "react";
import { toast } from "sonner";
import type { AxiosError } from "axios";
import { PortalShell } from "@/components/PortalShell";
import { EmptyState, Spinner, StatusBadge, Pagination } from "@/components/shared/ui-kit";
import { transactionsApi } from "@/api/transactions.api";
import { Transaction } from "@/types/common";
import { adminExportCsv } from "@/lib/admin.functions";
import { fmtSAK, fmtDateTime } from "@/lib/format";
import { t } from "@/i18n";

export const Route = createFileRoute("/_authenticated/admin/transactions")({
  component: AdminTransactionsPage,
});

type TransactionForm = {
  walletId: string;
  type: string;
  amount: string;
  description: string;
};

const emptyForm: TransactionForm = {
  walletId: "",
  type: "deposit",
  amount: "",
  description: "",
};

const TYPE_LABELS: Record<string, string> = {
  deposit: t("_authenticatedAdminTransactions.k39"),
  withdrawal: t("_authenticatedAdminTransactions.k40"),
  transfer_in: t("_authenticatedAdminTransactions.k41"),
  transfer_out: t("_authenticatedAdminTransactions.k42"),
  adjustment: t("_authenticatedAdminTransactions.k43"),
  buy: t("_authenticatedAdminTransactions.k44"),
  sell: t("_authenticatedAdminTransactions.k45"),
};

const STATUS_LABELS: Record<string, string> = {
  pending: t("_authenticatedAdminTransactions.k46"),
  approved: t("_authenticatedAdminTransactions.k47"),
  rejected: t("_authenticatedAdminTransactions.k48"),
  completed: t("_authenticatedAdminTransactions.k49"),
};

const QUICK_FILTER_OPTIONS = [
  {
    value: "3months" as const,
    labelKey: "_authenticatedAdminTransactions.kQuick3Months",
    ariaLabel: "Last 3 months",
  },
  {
    value: "6months" as const,
    labelKey: "_authenticatedAdminTransactions.kQuick6Months",
    ariaLabel: "Last 6 months",
  },
  {
    value: "12months" as const,
    labelKey: "_authenticatedAdminTransactions.kQuick12Months",
    ariaLabel: "Last 12 months",
  },
  {
    value: "3years" as const,
    labelKey: "_authenticatedAdminTransactions.kQuick3Years",
    ariaLabel: "Last 3 years",
  },
] as const;

function useQuickFilterBounds(
  filter: typeof QUICK_FILTER_OPTIONS[number]["value"]
): { startISO: string; endISO: string } {
  const now = new Date();
  // endISO: beginning of tomorrow (exclusive upper boundary)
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

function AdminTransactionsPage() {
  const queryClient = useQueryClient();
  const [form, setForm] = useState<TransactionForm | null>(null);
  const [search, setSearch] = useState("");
  const [typeFilter, setTypeFilter] = useState("");
  const [statusFilter, setStatusFilter] = useState("");
  const [rejectId, setRejectId] = useState<string | null>(null);
  const [rejectReason, setRejectReason] = useState("");

  // Date filter state
  const [quickFilter, setQuickFilter] = useState<string | null>(null);
  const [customStart, setCustomStart] = useState<Date | null>(null);
  const [customEnd, setCustomEnd] = useState<Date | null>(null);
  const [page, setPage] = useState(1);
  const [limit, setLimit] = useState(100);
  const [appliedCustomRange, setAppliedCustomRange] = useState(false);

  // Derived state
  const hasQuickFilter = quickFilter !== null;
  const isCustomRangeApplied = appliedCustomRange && !hasQuickFilter;

  // Effect: when quick filter changes, clear custom range and reset page
  useEffect(() => {
    if (quickFilter !== null) {
      setCustomStart(null);
      setCustomEnd(null);
      setAppliedCustomRange(false);
      setPage(1);
    }
  }, [quickFilter]);

  // Effect: when custom range changes, clear applied flag
  useEffect(() => {
    if (customStart !== null || customEnd !== null) {
      setAppliedCustomRange(false);
    }
  }, [customStart, customEnd]);

  // Compute API parameters
  const apiParams = useCallback(() => {
    let startDate: string | undefined;
    let endDate: string | undefined;

    if (hasQuickFilter) {
      // Type guard: quickFilter is guaranteed to be a valid filter value here
      const filterValue: "3months" | "6months" | "12months" | "3years" = quickFilter as "3months" | "6months" | "12months" | "3years";
      const bounds = useQuickFilterBounds(filterValue);
      startDate = bounds.startISO;
      endDate = bounds.endISO;
    } else if (appliedCustomRange && customStart !== null && customEnd !== null) {
      // Custom range: inclusive start (start of day), exclusive end (start of day after end)
      startDate = dateToStartOfDayISO(customStart);
      const endExclusive = new Date(customEnd.getTime());
      endExclusive.setUTCDate(endExclusive.getUTCDate() + 1);
      endExclusive.setUTCHours(0, 0, 0, 0);
      endDate = endExclusive.toISOString();
    }

    return {
      limit,
      page,
      sortBy: "createdAt",
      sortOrder: "desc" as const,
      startDate,
      endDate,
      type: typeFilter || undefined,
      status: statusFilter || undefined,
      search: search || undefined,
    };
  }, [quickFilter, appliedCustomRange, customStart, customEnd, typeFilter, statusFilter, search, page, limit]);

  // TanStack Query - note: keepPreviousData removed per type constraints
  const { data, isLoading, isError } = useQuery({
    queryKey: [
      "admin-transactions",
      search,
      typeFilter,
      statusFilter,
      quickFilter,
      appliedCustomRange,
      page,
      limit,
    ],
    queryFn: async () => {
      const params = apiParams();
      const res = await transactionsApi.list(params);
      return res.data as { success: boolean; data: { data: Transaction[]; total: number; page: number; limit: number; totalPages: number }; timestamp: string };
    },
  });

  // API response: { success: boolean; data: PaginatedList<Transaction>; timestamp: string }
  // PaginatedList: { data: T[], total: number, page: number, limit: number, totalPages: number, ... }
  const rawData = data?.data ?? { data: [], total: 0, page: 1, limit: 100, totalPages: 1 } as const;
  const pagination = {
    page: rawData.page,
    totalPages: rawData.totalPages,
    total: rawData.total,
    limit: rawData.limit,
  };
  const items = rawData.data ?? [];

  const handleExport = async () => {
    const blob = await adminExportCsv("transactions");
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = "transactions.csv";
    a.click();
    URL.revokeObjectURL(url);
  };

  // Mutations
  const create = useMutation({
    mutationFn: async (f: TransactionForm) => {
      await transactionsApi.create({
        walletId: f.walletId,
        type: f.type,
        amount: Number(f.amount),
        description: f.description || undefined,
      });
    },
    onSuccess: () => {
      toast.success(t("_authenticatedAdminTransactions.k51"));
      setForm(null);
      queryClient.invalidateQueries({ queryKey: ["admin-transactions"] });
    },
    onError: (e: AxiosError) => toast.error(extractError(e)),
  });

  const approve = useMutation({
    mutationFn: async (id: string) => {
      await transactionsApi.approve(id);
    },
    onSuccess: () => {
      toast.success(t("_authenticatedAdminTransactions.k52"));
      queryClient.invalidateQueries({ queryKey: ["admin-transactions"] });
    },
    onError: (e: AxiosError) => toast.error(extractError(e)),
  });

  const reject = useMutation({
    mutationFn: async ({ id, reason }: { id: string; reason: string }) => {
      await transactionsApi.reject(id, { rejectionReason: reason });
    },
    onSuccess: () => {
      toast.success(t("_authenticatedAdminTransactions.k53"));
      setRejectId(null);
      setRejectReason("");
      queryClient.invalidateQueries({ queryKey: ["admin-transactions"] });
    },
    onError: (e: AxiosError) => toast.error(extractError(e)),
  });

  const remove = useMutation({
    mutationFn: async (id: string) => {
      await transactionsApi.delete(id);
    },
    onSuccess: () => {
      toast.success(t("_authenticatedAdminTransactions.k54"));
      queryClient.invalidateQueries({ queryKey: ["admin-transactions"] });
    },
    onError: (e: AxiosError) => toast.error(extractError(e)),
  });

  const pageSizes = [25, 50, 100, 200] as const;
  const handlePageSizeChange = (newLimit: typeof pageSizes[number]) => {
    setLimit(newLimit);
    setPage(1);
  };

  const handlePageChange = (newPage: number) => {
    setPage(newPage);
  };

  function extractError(e: unknown): string {
    if (
      e &&
      typeof e === "object" &&
      "response" in e &&
      e.response &&
      typeof e.response === "object" &&
      "data" in e.response &&
      e.response.data &&
      typeof e.response.data === "object" &&
      "error" in e.response.data &&
      e.response.data.error &&
      typeof e.response.data.error === "object" &&
      "message" in e.response.data.error
    ) {
      return String((e.response.data as { error: { message: string } }).error.message);
    }
    if (e instanceof Error) return e.message;
    return t("_authenticatedAdminTransactions.k50");
  }

  return (
    <PortalShell title={t("_authenticatedAdminTransactions.k29")}>
      <div className="mb-6 flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div className="flex flex-wrap gap-3">
          {/* Transaction Type Filter */}
          <select
            value={typeFilter}
            onChange={(e) => setTypeFilter(e.target.value as string)}
            className="rounded-xl border border-input bg-background px-3.5 py-2.5 text-sm text-foreground outline-none focus:border-gold"
          >
            <option value="">{t("_authenticatedAdminTransactions.k1")}</option>
            <option value="deposit">{t("_authenticatedAdminTransactions.k2")}</option>
            <option value="withdrawal">{t("_authenticatedAdminTransactions.k3")}</option>
            <option value="transfer_in">{t("_authenticatedAdminTransactions.k4")}</option>
            <option value="transfer_out">{t("_authenticatedAdminTransactions.k5")}</option>
            <option value="adjustment">{t("_authenticatedAdminTransactions.k6")}</option>
            <option value="buy">{t("_authenticatedAdminTransactions.k7")}</option>
            <option value="sell">{t("_authenticatedAdminTransactions.k8")}</option>
          </select>

          {/* Transaction Status Filter */}
          <select
            value={statusFilter}
            onChange={(e) => setStatusFilter(e.target.value as string)}
            className="rounded-xl border border-input bg-background px-3.5 py-2.5 text-sm text-foreground outline-none focus:border-gold"
          >
            <option value="">{t("_authenticatedAdminTransactions.k9")}</option>
            <option value="pending">{t("_authenticatedAdminTransactions.k10")}</option>
            <option value="approved">{t("_authenticatedAdminTransactions.k11")}</option>
            <option value="rejected">{t("_authenticatedAdminTransactions.k12")}</option>
            <option value="completed">{t("_authenticatedAdminTransactions.k13")}</option>
          </select>

          {/* Search Input */}
          <input
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder={t("_authenticatedAdminTransactions.k30")}
            className="w-full max-w-xs rounded-xl border border-input bg-background px-3.5 py-2.5 text-sm text-foreground outline-none focus:border-gold sm:max-w-sm"
          />

          {/* Quick Filter Buttons - always visible, one active at a time */}
          <div className="mt-2 flex flex-wrap gap-2">
            {QUICK_FILTER_OPTIONS.map((option) => (
              <button
                key={option.value}
                onClick={() => {
                  setQuickFilter(option.value);
                  setPage(1);
                  setAppliedCustomRange(false);
                }}
                className={`rounded-xl border border-input bg-background px-3.5 py-2.5 text-sm text-foreground outline-none focus:border-gold transition-colors ${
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

          {/* Custom Date Range - always visible, disabled when quick filter active */}
          <div className="mt-2 flex flex-wrap gap-2">
            <div className="flex-1">
              <label className="mb-1.5 block text-sm font-semibold text-foreground">
                {t("_authenticatedAdminTransactions.kStartDateLabel")}
              </label>
              <input
                type="date"
                value={customStart ? customStart.toISOString().split("T")[0] : ""}
                onChange={(e) => {
                  const dateVal = e.target.value as string;
                  setCustomStart(dateVal ? new Date(dateVal) : null);
                  setAppliedCustomRange(false);
                }}
                className="w-full rounded-xl border border-input bg-background px-3.5 py-2.5 text-sm text-foreground outline-none focus:border-gold"
                disabled={hasQuickFilter || isLoading}
              />
            </div>
            <div className="flex-1">
              <label className="mb-1.5 block text-sm font-semibold text-foreground">
                {t("_authenticatedAdminTransactions.kEndDateLabel")}
              </label>
              <input
                type="date"
                value={customEnd ? customEnd.toISOString().split("T")[0] : ""}
                onChange={(e) => {
                  const dateVal = e.target.value as string;
                  setCustomEnd(dateVal ? new Date(dateVal) : null);
                  setAppliedCustomRange(false);
                }}
                className="w-full rounded-xl border border-input bg-background px-3.5 py-2.5 text-sm text-foreground outline-none focus:border-gold"
                disabled={hasQuickFilter || isLoading}
              />
            </div>
          </div>

          {/* Apply button for custom range */}
          {customStart !== null && customEnd !== null ? (
            <div className="mt-2">
              {customStart > customEnd ? (
                <p className="mt-1 text-sm text-destructive">
                  {t("_authenticatedAdminTransactions.kStartAfterEnd")}
                </p>
              ) : (
                <button
                  onClick={() => {
                    setAppliedCustomRange(true);
                    setPage(1);
                  }}
                  className="bg-gold-gradient shadow-gold rounded-lg px-4 py-2.5 text-sm font-bold text-primary-foreground mt-1"
                >
                  {t("_authenticatedAdminTransactions.kApply")}
                </button>
              )}
            </div>
          ) : null}
        </div>

        <div className="flex items-center gap-3">
          <button
            onClick={handleExport}
            className="rounded-lg border border-input bg-secondary px-4 py-2.5 text-sm font-bold text-foreground hover:bg-secondary/80"
          >
            {t("_authenticatedAdminTransactions.k10000")}
          </button>
          <button
            onClick={() => setForm(emptyForm)}
            className="bg-gold-gradient shadow-gold rounded-lg px-5 py-2.5 text-sm font-bold text-primary-foreground"
          >
            {t("_authenticatedAdminTransactions.k10001")}
          </button>
        </div>
      </div>

      {isLoading ? (
        <Spinner />
      ) : items.length === 0 ? (
        <EmptyState title={t("_authenticatedAdminTransactions.k38")} />
      ) : (
        <div className="card-luxe overflow-x-auto !p-0">
          <table className="w-full min-w-180 text-sm">
            <thead>
              <tr className="border-b border-border text-start text-xs text-muted-foreground">
                <th className="px-5 py-3.5 font-semibold">
                  {t("_authenticatedAdminTransactions.k23")}
                </th>
                <th className="px-5 py-3.5 font-semibold">
                  {t("_authenticatedAdminTransactions.k24")}
                </th>
                <th className="px-5 py-3.5 font-semibold">
                  {t("_authenticatedAdminTransactions.k25")}
                </th>
                <th className="px-5 py-3.5 font-semibold">
                  {t("_authenticatedAdminTransactions.k26")}
                </th>
                <th className="px-5 py-3.5 font-semibold">
                  {t("_authenticatedAdminTransactions.k27")}
                </th>
                <th className="px-5 py-3.5 font-semibold">
                  {t("_authenticatedAdminTransactions.k28")}
                </th>
                <th className="px-5 py-3.5 font-semibold"></th>
              </tr>
            </thead>
            <tbody>
              {items.map((tx: Transaction) => {
                // Type assertion for table cells
                const ttx = tx;
                return (
                  <tr key={tx.id} className="border-b border-border/50 hover:bg-secondary/40">
                    <td className="px-5 py-3.5 font-semibold text-foreground">
                      {ttx.wallet?.user
                        ? `${ttx.wallet.user.firstName} ${ttx.wallet.user.lastName}`
                        : "—"}
                    </td>
                    <td className="px-5 py-3.5 text-muted-foreground">
                      {TYPE_LABELS[ttx.type] ?? ttx.type}
                    </td>
                    <td className="num px-5 py-3.5 text-foreground">{fmtSAK(Number(ttx.amount))}</td>
                    <td className="px-5 py-3.5">
                      <StatusBadge status={ttx.status} />
                    </td>
                    <td className="px-5 py-3.5 text-muted-foreground max-w-40 truncate">
                      {ttx.description ?? "—"}
                    </td>
                    <td className="px-5 py-3.5 text-muted-foreground">
                      {fmtDateTime(String(ttx.createdAt))}
                    </td>
                    <td className="px-5 py-3.5">
                      <div className="flex gap-2">
                        {ttx.status === "pending" && (
                          <>
                            <button
                              onClick={() => approve.mutate(tx.id)}
                              disabled={approve.isPending}
                              className="text-xs font-bold text-success hover:underline disabled:opacity-50"
                            >
                              {t("_authenticatedAdminTransactions.k10004")}
                            </button>
                            <button
                              onClick={() => setRejectId(tx.id)}
                              className="text-xs font-bold text-destructive hover:underline"
                            >
                              {t("_authenticatedAdminTransactions.k10005")}
                            </button>
                          </>
                        )}
                      </div>
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>

          {/* Pagination */}
          {pagination ? (
            <Pagination
              page={pagination.page}
              totalPages={pagination.totalPages}
              total={pagination.total}
              onPage={(p) => setPage(p)}
            />
          ) : (
            <div className="mt-6 text-muted-foreground">
              {t("_authenticatedAdminTransactions.k38")}
            </div>
          )}

          <div className="mt-3 flex items-center justify-between">
            <span className="text-sm text-muted-foreground">
              Showing{" "}
              {(pagination?.page - 1) * (pagination?.limit ?? 100) + 1}-{Math.min(
                (pagination?.page ?? 1) * (pagination?.limit ?? 100),
                pagination?.total ?? 0
              )} of{" "}
              {pagination?.total ?? 0} transactions
            </span>
            <span className="text-sm text-muted-foreground">
              Page {pagination?.page} of {pagination?.totalPages ?? 1}
            </span>
          </div>
        </div>
      )}
    </PortalShell>
  );
}

// Legacy inline styles
const inp =
  "w-full rounded-xl border border-input bg-background px-3.5 py-2.5 text-sm text-foreground outline-none focus:border-gold";

function Field({ label, children }: { label: string; children: React.ReactNode }) {
  return (
    <div>
      <label className="mb-1.5 block text-sm font-semibold text-foreground">{label}</label>
      {children}
    </div>
  );
}