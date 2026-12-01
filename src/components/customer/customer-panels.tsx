import { useState } from "react";
import {
  Activity,
  Ban,
  Bell,
  Building2,
  CheckCircle2,
  ClipboardList,
  Coins,
  Download,
  Eye,
  FileText,
  Landmark,
  LifeBuoy,
  Lock,
  MessageSquare,
  PieChart,
  Plus,
  ReceiptText,
  RefreshCw,
  Send,
  ShieldCheck,
  TrendingUp,
  UserRound,
  Wallet,
  XCircle,
} from "lucide-react";
import { StatusBadge, EmptyState, StatsCard } from "@/components/shared/ui-kit";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { fmtDate, fmtDateTime, fmtNum, fmtSAK, fmtUSD } from "@/lib/format";
import { extractErrorMessage } from "@/lib/apiError";
import { t } from "@/i18n";
import type {
  CustomerCertificate,
  CustomerHolding,
  CustomerInvestmentRequest,
  CustomerKyc,
  CustomerNotification,
  CustomerOrder,
  CustomerOverview,
  CustomerPaymentRequest,
  CustomerProfitPayout,
  CustomerSupportTicketDetail,
  CustomerSupportTicketSummary,
  CustomerTransaction,
  CustomerWallet,
} from "@/api/customer.api";
import {
  InfoRow,
  ListPanel,
  MiniStat,
  Panel,
  QueryStateView,
  ReasonDialog,
  TableWrap,
  TextField,
  localizedTitle,
  tdCls,
  thCls,
  useReasonDialog,
  type ListState,
  type QueryState,
} from "./customer-ui";

export type WorkspaceMode = "self" | "admin";

const isAdmin = (mode: WorkspaceMode) => mode === "admin";

/* ── header ────────────────────────────────────────────────────────────────── */

export function CustomerHeader({
  mode,
  overview,
  canManageStatus,
  onStatusChange,
}: {
  mode: WorkspaceMode;
  overview: QueryState<CustomerOverview>;
  canManageStatus?: boolean;
  onStatusChange?: (status: string, reason: string) => Promise<void>;
}) {
  const [statusDialog, setStatusDialog] = useState<string | null>(null);

  if (overview.isLoading && !overview.data) {
    return (
      <div className="card-luxe grid gap-4 p-5 sm:grid-cols-[auto_1fr]">
        <div className="h-16 w-16 animate-pulse rounded-full bg-muted" />
        <div className="space-y-2">
          <div className="h-6 w-48 animate-pulse rounded bg-muted" />
          <div className="h-4 w-64 animate-pulse rounded bg-muted" />
        </div>
      </div>
    );
  }

  if (overview.isError || !overview.data) {
    return (
      <div className="card-luxe p-5">
        <p className="font-semibold text-destructive">{t("adminCustomer.header.loadFailed")}</p>
        <p className="mt-1 text-sm text-muted-foreground">
          {extractErrorMessage(overview.error, t("adminCustomer.error.body"))}
        </p>
        <Button variant="outline" size="sm" className="mt-3" onClick={() => overview.refetch()}>
          <RefreshCw className="h-4 w-4" />
          {t("adminCustomer.retry")}
        </Button>
      </div>
    );
  }

  const { customer, kyc } = overview.data;
  const name = customer.name ?? `${customer.firstName} ${customer.lastName}`.trim();

  return (
    <div className="card-luxe p-5">
      <div className="flex flex-wrap items-start justify-between gap-4">
        <div className="flex min-w-0 items-start gap-4">
          {customer.avatarUrl ? (
            <img
              src={customer.avatarUrl}
              alt={name}
              className="h-16 w-16 rounded-full border border-gold/30 object-cover"
            />
          ) : (
            <div className="flex h-16 w-16 items-center justify-center rounded-full bg-gold/15 text-gold">
              <UserRound className="h-8 w-8" />
            </div>
          )}
          <div className="min-w-0">
            <div className="flex flex-wrap items-center gap-2">
              <h1 className="truncate text-xl font-bold text-foreground">{name}</h1>
              <StatusBadge status={customer.status} />
              <StatusBadge status={kyc.status} />
            </div>
            <p className="num mt-1 text-sm text-muted-foreground">{customer.email}</p>
            <div className="mt-2 flex flex-wrap gap-x-5 gap-y-1 text-xs text-muted-foreground">
              <span>
                {t("adminCustomer.field.accountNumber")}:{" "}
                <span className="num font-semibold text-foreground">{customer.accountNumber}</span>
              </span>
              <span>
                {t("adminCustomer.header.joined")}:{" "}
                <span className="font-semibold text-foreground">{fmtDate(customer.createdAt)}</span>
              </span>
              <span>
                {t("adminCustomer.header.lastLogin")}:{" "}
                <span className="font-semibold text-foreground">
                  {customer.lastLoginAt ? fmtDateTime(customer.lastLoginAt) : t("common.none")}
                </span>
              </span>
            </div>
          </div>
        </div>

        {isAdmin(mode) && canManageStatus && onStatusChange && (
          <div className="flex flex-wrap gap-2">
            {["active", "suspended", "inactive"]
              .filter((status) => status !== customer.status)
              .map((status) => (
                <Button
                  key={status}
                  size="sm"
                  variant={status === "active" ? "default" : "outline"}
                  onClick={() => setStatusDialog(status)}
                >
                  {status === "active" ? (
                    <CheckCircle2 className="h-4 w-4" />
                  ) : status === "suspended" ? (
                    <Ban className="h-4 w-4" />
                  ) : (
                    <Lock className="h-4 w-4" />
                  )}
                  {t(`adminCustomer.statusAction.${status}`)}
                </Button>
              ))}
          </div>
        )}
      </div>

      <ReasonDialog
        open={statusDialog !== null}
        onOpenChange={(open) => !open && setStatusDialog(null)}
        title={
          statusDialog
            ? t("adminCustomer.statusDialog.title", {
                status: t(`adminCustomer.statusAction.${statusDialog}`),
              })
            : ""
        }
        description={t("adminCustomer.statusDialog.hint")}
        required
        confirmLabel={t("common.confirm")}
        destructive={statusDialog === "suspended"}
        onConfirm={async (reason) => {
          if (statusDialog && onStatusChange) await onStatusChange(statusDialog, reason);
        }}
      />
    </div>
  );
}

/* ── 1. overview ───────────────────────────────────────────────────────────── */

export function OverviewPanel({
  state,
  mode = "admin",
}: {
  state: QueryState<CustomerOverview>;
  mode?: WorkspaceMode;
}) {
  return (
    <QueryStateView state={state}>
      {(overview) => {
        const { customer, wallet, financials: f, kyc } = overview;
        return (
          <div className="space-y-5">
            <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-4">
              <StatsCard
                title={t("adminCustomer.overview.walletBalance")}
                value={fmtUSD(f.walletBalance)}
                subtitle={`${t("adminCustomer.overview.available")}: ${fmtUSD(f.availableBalance)}`}
                icon={Wallet}
                variant="gold"
              />
              <StatsCard
                title={t("adminCustomer.overview.portfolioValue")}
                value={fmtUSD(f.portfolioValueUsd)}
                subtitle={`${fmtSAK(f.totalSakOwned, 2)} · ${fmtUSD(f.currentSakPrice)}`}
                icon={PieChart}
                variant="success"
              />
              <StatsCard
                title={t("adminCustomer.overview.invested")}
                value={fmtUSD(f.totalInvestedUsd)}
                subtitle={`${fmtNum(f.holdingsCount)} ${t("adminCustomer.overview.holdings")}`}
                icon={TrendingUp}
                variant="info"
              />
              <StatsCard
                title={t("adminCustomer.overview.profitReceived")}
                value={fmtUSD(f.totalProfitReceivedUsd)}
                icon={Coins}
                variant="gold"
              />
            </div>

            <div className="grid gap-5 lg:grid-cols-2">
              <Panel
                title={t("adminCustomer.overview.identity")}
                actions={<StatusBadge status={kyc.status} />}
              >
                <InfoRow
                  label={t("adminCustomer.field.accountNumber")}
                  value={customer.accountNumber}
                  mono
                />
                <InfoRow label={t("adminCustomer.field.email")} value={customer.email} />
                <InfoRow
                  label={t("adminCustomer.field.emailVerified")}
                  value={customer.emailVerified ? t("common.yes") : t("common.no")}
                />
                <InfoRow
                  label={t("adminCustomer.overview.kycStatus")}
                  value={
                    <span className="flex flex-wrap items-center gap-2">
                      <StatusBadge status={kyc.status} />
                      <span className="text-xs text-muted-foreground">
                        {kyc.submittedAt ? fmtDate(kyc.submittedAt) : t("common.none")}
                      </span>
                    </span>
                  }
                />
                <InfoRow
                  label={t("adminCustomer.overview.role")}
                  value={customer.role?.name ?? t("adminCustomer.field.customer")}
                />
                <InfoRow
                  label={t("adminCustomer.header.joined")}
                  value={fmtDate(customer.createdAt)}
                />
                <InfoRow
                  label={t("adminCustomer.header.lastLogin")}
                  value={
                    customer.lastLoginAt ? fmtDateTime(customer.lastLoginAt) : t("common.none")
                  }
                />
              </Panel>

              <Panel title={t("adminCustomer.overview.contact")}>
                <InfoRow
                  label={t("adminCustomer.field.phone")}
                  value={customer.phone || t("common.none")}
                  mono
                />
                <InfoRow
                  label={t("adminCustomer.field.whatsappNumber")}
                  value={customer.whatsappNumber || t("common.none")}
                  mono
                />
                <InfoRow
                  label={t("adminCustomer.field.country")}
                  value={customer.country?.name ?? customer.countryCode ?? t("common.none")}
                />
                <InfoRow
                  label={t("adminCustomer.field.city")}
                  value={customer.city?.name ?? customer.cityName ?? t("common.none")}
                />
                <InfoRow
                  label={t("adminCustomer.field.governorate")}
                  value={customer.governorate || t("common.none")}
                />
                <InfoRow
                  label={t("adminCustomer.field.streetAddress")}
                  value={customer.streetAddress || t("common.none")}
                />
              </Panel>
            </div>

            <div className="grid gap-5 lg:grid-cols-2">
              <Panel
                title={t("adminCustomer.overview.financialSummary")}
                description={t("adminCustomer.overview.financialNote")}
              >
                <div className="grid grid-cols-2 gap-3 sm:grid-cols-3">
                  <MiniStat
                    label={t("adminCustomer.overview.available")}
                    value={fmtUSD(f.availableBalance)}
                  />
                  <MiniStat
                    label={t("adminCustomer.overview.frozen")}
                    value={fmtUSD(f.frozenBalance)}
                  />
                  <MiniStat
                    label={t("adminCustomer.overview.sakOwned")}
                    value={fmtSAK(f.totalSakOwned, 2)}
                  />
                  <MiniStat
                    label={t("adminCustomer.overview.sakPrice")}
                    value={fmtUSD(f.currentSakPrice)}
                  />
                  <MiniStat
                    label={t("adminCustomer.overview.deposits")}
                    value={fmtUSD(f.totalDepositsUsd)}
                    tone="success"
                  />
                  <MiniStat
                    label={t("adminCustomer.overview.withdrawals")}
                    value={fmtUSD(f.totalWithdrawalsUsd)}
                    tone="warning"
                  />
                </div>
              </Panel>

              <Panel title={t("adminCustomer.overview.workQueue")}>
                <div className="grid grid-cols-2 gap-3">
                  <MiniStat
                    label={t("adminCustomer.overview.pendingPayments")}
                    value={fmtNum(f.pendingPayments)}
                    tone={f.pendingPayments > 0 ? "warning" : "default"}
                  />
                  <MiniStat
                    label={t("adminCustomer.overview.pendingInvestments")}
                    value={fmtNum(f.pendingInvestmentRequests)}
                    tone={f.pendingInvestmentRequests > 0 ? "warning" : "default"}
                  />
                  <MiniStat
                    label={t("adminCustomer.overview.openTickets")}
                    value={fmtNum(f.openSupportTickets)}
                    tone={f.openSupportTickets > 0 ? "danger" : "default"}
                  />
                  <MiniStat
                    label={t("adminCustomer.overview.unreadNotifications")}
                    value={fmtNum(f.unreadNotifications)}
                    tone={f.unreadNotifications > 0 ? "gold" : "default"}
                  />
                </div>
                <div className="mt-3 space-y-1">
                  <InfoRow
                    label={t("adminCustomer.overview.walletStatus")}
                    value={wallet?.status ?? t("adminCustomer.wallet.none")}
                  />
                  <InfoRow
                    label={t("adminCustomer.overview.holdings")}
                    value={fmtNum(f.holdingsCount)}
                    mono
                  />
                </div>
              </Panel>
            </div>
          </div>
        );
      }}
    </QueryStateView>
  );
}

/* ── 2. profile ────────────────────────────────────────────────────────────── */

type EditableKey =
  | "firstName"
  | "lastName"
  | "phone"
  | "whatsappNumber"
  | "countryCode"
  | "cityName"
  | "governorate"
  | "streetAddress"
  | "postalCode"
  | "poBox"
  | "fatherName"
  | "nationality"
  | "jobTitle"
  | "employer"
  | "educationLevel"
  | "fieldOfStudy";

const EDITABLE_FIELDS: { key: EditableKey; labelKey: string }[] = [
  { key: "firstName", labelKey: "adminCustomer.field.firstName" },
  { key: "lastName", labelKey: "adminCustomer.field.lastName" },
  { key: "phone", labelKey: "adminCustomer.field.phone" },
  { key: "whatsappNumber", labelKey: "adminCustomer.field.whatsappNumber" },
  { key: "countryCode", labelKey: "adminCustomer.field.countryCode" },
  { key: "cityName", labelKey: "adminCustomer.field.cityName" },
  { key: "governorate", labelKey: "adminCustomer.field.governorate" },
  { key: "streetAddress", labelKey: "adminCustomer.field.streetAddress" },
  { key: "postalCode", labelKey: "adminCustomer.field.postalCode" },
  { key: "poBox", labelKey: "adminCustomer.field.poBox" },
  { key: "fatherName", labelKey: "adminCustomer.field.fatherName" },
  { key: "nationality", labelKey: "adminCustomer.field.nationality" },
  { key: "jobTitle", labelKey: "adminCustomer.field.jobTitle" },
  { key: "employer", labelKey: "adminCustomer.field.employer" },
  { key: "educationLevel", labelKey: "adminCustomer.field.educationLevel" },
  { key: "fieldOfStudy", labelKey: "adminCustomer.field.fieldOfStudy" },
];

function profileText(value: string | null | undefined): string {
  return value ?? "";
}

export function ProfilePanel({
  mode,
  state,
  canEdit,
  onUpdate,
}: {
  mode: WorkspaceMode;
  state: QueryState<CustomerOverview>;
  canEdit?: boolean;
  onUpdate?: (patch: Record<string, unknown>) => Promise<void>;
}) {
  const [editing, setEditing] = useState(false);
  const [form, setForm] = useState<Record<string, string>>({});
  const [reason, setReason] = useState("");
  const [pending, setPending] = useState(false);
  const [error, setError] = useState<string | null>(null);

  return (
    <QueryStateView state={state}>
      {(overview) => {
        const c = overview.customer;
        const startEdit = () => {
          const next: Record<string, string> = {};
          for (const field of EDITABLE_FIELDS) next[field.key] = profileText(c[field.key]);
          setForm(next);
          setReason("");
          setError(null);
          setEditing(true);
        };
        const save = async () => {
          const patch: Record<string, unknown> = {};
          for (const field of EDITABLE_FIELDS) {
            const original = profileText(c[field.key]);
            const value = form[field.key] ?? "";
            if (value !== original) patch[field.key] = value.trim() || null;
          }
          if (Object.keys(patch).length === 0) {
            setError(t("adminCustomer.profile.noChanges"));
            return;
          }
          if (!reason.trim()) {
            setError(t("adminCustomer.dialog.reasonRequired"));
            return;
          }
          patch.reason = reason.trim();
          setPending(true);
          setError(null);
          try {
            await onUpdate?.(patch);
            setEditing(false);
          } catch (err) {
            setError(extractErrorMessage(err, t("adminCustomer.profile.saveFailed")));
          } finally {
            setPending(false);
          }
        };

        if (editing) {
          return (
            <Panel
              title={t("adminCustomer.profile.editTitle")}
              description={t("adminCustomer.profile.editHint")}
              actions={
                <>
                  <Button
                    size="sm"
                    variant="outline"
                    onClick={() => setEditing(false)}
                    disabled={pending}
                  >
                    {t("common.cancel")}
                  </Button>
                  <Button size="sm" onClick={save} disabled={pending}>
                    {t("common.save")}
                  </Button>
                </>
              }
            >
              <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-3">
                {EDITABLE_FIELDS.map((field) => (
                  <TextField
                    key={field.key}
                    id={`customer-profile-${field.key}`}
                    label={t(field.labelKey)}
                    value={form[field.key] ?? ""}
                    disabled={pending}
                    onChange={(value) => setForm((prev) => ({ ...prev, [field.key]: value }))}
                  />
                ))}
              </div>
              <div className="mt-4 space-y-1">
                <Label htmlFor="customer-profile-reason" className="text-xs text-muted-foreground">
                  {t("adminCustomer.dialog.reason")}
                </Label>
                <Textarea
                  id="customer-profile-reason"
                  value={reason}
                  onChange={(event) => setReason(event.target.value)}
                  placeholder={t("adminCustomer.profile.reasonHint")}
                  maxLength={500}
                  disabled={pending}
                />
              </div>
              {error && <p className="mt-2 text-xs font-semibold text-destructive">{error}</p>}
            </Panel>
          );
        }

        return (
          <div className="space-y-5">
            <div className="flex flex-wrap justify-end gap-2">
              {isAdmin(mode) && canEdit && onUpdate && (
                <Button size="sm" onClick={startEdit}>
                  <FileText className="h-4 w-4" />
                  {t("adminCustomer.profile.edit")}
                </Button>
              )}
            </div>
            <div className="grid gap-5 lg:grid-cols-2">
              <Panel title={t("adminCustomer.profile.identity")}>
                <InfoRow label={t("adminCustomer.field.firstName")} value={c.firstName} />
                <InfoRow label={t("adminCustomer.field.lastName")} value={c.lastName} />
                <InfoRow
                  label={t("adminCustomer.field.fatherName")}
                  value={c.fatherName || t("common.none")}
                />
                <InfoRow
                  label={t("adminCustomer.field.nationality")}
                  value={c.nationality || t("common.none")}
                />
                <InfoRow
                  label={t("adminCustomer.field.dateOfBirth")}
                  value={c.dateOfBirth ? fmtDate(c.dateOfBirth) : t("common.none")}
                />
                <InfoRow
                  label={t("adminCustomer.field.accountNumber")}
                  value={c.accountNumber}
                  mono
                />
                <InfoRow label={t("adminCustomer.field.email")} value={c.email} />
              </Panel>
              <Panel title={t("adminCustomer.profile.contact")}>
                <InfoRow
                  label={t("adminCustomer.field.phone")}
                  value={c.phone || t("common.none")}
                  mono
                />
                <InfoRow
                  label={t("adminCustomer.field.whatsappNumber")}
                  value={c.whatsappNumber || t("common.none")}
                  mono
                />
                <InfoRow
                  label={t("adminCustomer.field.telegram")}
                  value={c.telegramUsername || t("common.none")}
                  mono
                />
                <InfoRow
                  label={t("adminCustomer.field.country")}
                  value={c.country?.name ?? c.countryCode ?? t("common.none")}
                />
                <InfoRow
                  label={t("adminCustomer.field.city")}
                  value={c.city?.name ?? c.cityName ?? t("common.none")}
                />
              </Panel>
              <Panel title={t("adminCustomer.profile.address")}>
                <InfoRow
                  label={t("adminCustomer.field.governorate")}
                  value={c.governorate || t("common.none")}
                />
                <InfoRow
                  label={t("adminCustomer.field.streetAddress")}
                  value={c.streetAddress || t("common.none")}
                />
                <InfoRow
                  label={t("adminCustomer.field.postalCode")}
                  value={c.postalCode || t("common.none")}
                  mono
                />
                <InfoRow
                  label={t("adminCustomer.field.poBox")}
                  value={c.poBox || t("common.none")}
                  mono
                />
              </Panel>
              <Panel title={t("adminCustomer.profile.employment")}>
                <InfoRow
                  label={t("adminCustomer.field.employmentStatus")}
                  value={c.employmentStatus || t("common.none")}
                />
                <InfoRow
                  label={t("adminCustomer.field.jobTitle")}
                  value={c.jobTitle || t("common.none")}
                />
                <InfoRow
                  label={t("adminCustomer.field.employer")}
                  value={c.employer || t("common.none")}
                />
                <InfoRow
                  label={t("adminCustomer.field.educationLevel")}
                  value={c.educationLevel || t("common.none")}
                />
                <InfoRow
                  label={t("adminCustomer.field.fieldOfStudy")}
                  value={c.fieldOfStudy || t("common.none")}
                />
              </Panel>
            </div>
          </div>
        );
      }}
    </QueryStateView>
  );
}

/* ── 3. wallet ─────────────────────────────────────────────────────────────── */

export function WalletPanel({
  state,
  mode = "admin",
}: {
  state: QueryState<CustomerWallet | null>;
  mode?: WorkspaceMode;
}) {
  return (
    <QueryStateView
      state={state}
      isEmpty={state.data === null}
      emptyIcon={Wallet}
      emptyTitle={t("adminCustomer.wallet.none")}
      emptyDescription={t("adminCustomer.wallet.noneHint")}
    >
      {(wallet) =>
        wallet ? (
          <div className="space-y-5">
            <div className="grid gap-3 sm:grid-cols-3">
              <StatsCard
                title={t("adminCustomer.wallet.balance")}
                value={fmtUSD(wallet.balance)}
                icon={Wallet}
                variant="gold"
              />
              <StatsCard
                title={t("adminCustomer.wallet.available")}
                value={fmtUSD(wallet.availableBalance)}
                icon={CheckCircle2}
                variant="success"
              />
              <StatsCard
                title={t("adminCustomer.wallet.frozen")}
                value={fmtUSD(wallet.frozenBalance)}
                icon={Lock}
                variant="warning"
              />
            </div>
            <Panel title={t("adminCustomer.wallet.details")}>
              <InfoRow label={t("adminCustomer.field.walletId")} value={wallet.id} mono />
              <InfoRow label={t("common.status")} value={<StatusBadge status={wallet.status} />} />
              <InfoRow label={t("common.createdAt")} value={fmtDateTime(wallet.createdAt)} />
              <InfoRow label={t("common.updatedAt")} value={fmtDateTime(wallet.updatedAt)} />
              <p className="mt-3 text-xs text-muted-foreground">
                {t("adminCustomer.wallet.readOnlyNote")}
              </p>
            </Panel>
          </div>
        ) : null
      }
    </QueryStateView>
  );
}

/* ── 4. investments ────────────────────────────────────────────────────────── */

export function InvestmentsPanel({
  holdings,
  orders,
  mode = "admin",
}: {
  holdings: ListState<CustomerHolding>;
  orders: ListState<CustomerOrder>;
  mode?: WorkspaceMode;
}) {
  const [tab, setTab] = useState<"holdings" | "orders">("holdings");
  return (
    <Panel
      title={t("adminCustomer.investments.title")}
      actions={
        <div className="flex gap-1 rounded-lg bg-secondary p-1">
          {(["holdings", "orders"] as const).map((key) => (
            <button
              key={key}
              type="button"
              onClick={() => setTab(key)}
              className={`rounded-md px-3 py-1 text-xs font-bold transition ${
                tab === key
                  ? "bg-gold text-primary-foreground"
                  : "text-muted-foreground hover:text-foreground"
              }`}
            >
              {t(`adminCustomer.investments.sub.${key}`)}
            </button>
          ))}
        </div>
      }
    >
      {tab === "holdings" ? (
        <ListPanel
          state={holdings}
          emptyIcon={Building2}
          emptyTitle={t("adminCustomer.investments.empty")}
          emptyDescription={t("adminCustomer.investments.emptyHint")}
        >
          {(rows) => (
            <TableWrap>
              <thead>
                <tr className="border-b border-border/60">
                  <th className={thCls}>{t("adminCustomer.investments.asset")}</th>
                  <th className={thCls}>{t("adminCustomer.investments.sakOwned")}</th>
                  <th className={thCls}>{t("adminCustomer.investments.purchasePrice")}</th>
                  <th className={thCls}>{t("adminCustomer.investments.invested")}</th>
                  <th className={thCls}>{t("adminCustomer.investments.currentValue")}</th>
                  <th className={thCls}>{t("adminCustomer.investments.purchaseDate")}</th>
                  <th className={thCls}>{t("adminCustomer.investments.maturityDate")}</th>
                  <th className={thCls}>{t("common.status")}</th>
                </tr>
              </thead>
              <tbody>
                {rows.map((row) => (
                  <tr key={row.id} className="border-b border-border/30 last:border-0">
                    <td className={tdCls}>
                      <p className="font-semibold">{localizedTitle(row.asset)}</p>
                      <p className="text-xs text-muted-foreground">
                        {row.asset.city}, {row.asset.country}
                      </p>
                    </td>
                    <td className={`${tdCls} num`}>{fmtSAK(row.sakOwned, 2)}</td>
                    <td className={`${tdCls} num`}>{fmtUSD(row.purchasePricePerSakUsd)}</td>
                    <td className={`${tdCls} num`}>{fmtUSD(row.investedUsd)}</td>
                    <td className={`${tdCls} num text-gold`}>{fmtUSD(row.currentValueUsd)}</td>
                    <td className={tdCls}>{fmtDate(row.purchaseDate)}</td>
                    <td className={tdCls}>{fmtDate(row.maturityDate)}</td>
                    <td className={tdCls}>
                      <StatusBadge status={row.status} />
                    </td>
                  </tr>
                ))}
              </tbody>
            </TableWrap>
          )}
        </ListPanel>
      ) : (
        <ListPanel
          state={orders}
          emptyIcon={ReceiptText}
          emptyTitle={t("adminCustomer.orders.empty")}
          emptyDescription={t("adminCustomer.orders.emptyHint")}
        >
          {(rows) => (
            <TableWrap>
              <thead>
                <tr className="border-b border-border/60">
                  <th className={thCls}>{t("adminCustomer.investments.asset")}</th>
                  <th className={thCls}>{t("adminCustomer.orders.type")}</th>
                  <th className={thCls}>{t("adminCustomer.orders.quantity")}</th>
                  <th className={thCls}>{t("adminCustomer.orders.unitPrice")}</th>
                  <th className={thCls}>{t("adminCustomer.orders.total")}</th>
                  <th className={thCls}>{t("common.createdAt")}</th>
                  <th className={thCls}>{t("common.status")}</th>
                </tr>
              </thead>
              <tbody>
                {rows.map((row) => (
                  <tr key={row.id} className="border-b border-border/30 last:border-0">
                    <td className={tdCls}>
                      {row.land ? localizedTitle(row.land) : t("common.none")}
                    </td>
                    <td className={tdCls}>{row.type}</td>
                    <td className={`${tdCls} num`}>{fmtNum(row.sakQuantity, 2)}</td>
                    <td className={`${tdCls} num`}>{fmtUSD(row.unitPriceUsd)}</td>
                    <td className={`${tdCls} num`}>{fmtUSD(row.totalUsd)}</td>
                    <td className={tdCls}>{fmtDateTime(row.createdAt)}</td>
                    <td className={tdCls}>
                      <StatusBadge status={row.status} />
                    </td>
                  </tr>
                ))}
              </tbody>
            </TableWrap>
          )}
        </ListPanel>
      )}
    </Panel>
  );
}

/* ── 5. investment requests ────────────────────────────────────────────────── */

const INVESTMENT_TRANSITIONS: Record<string, string[]> = {
  submitted: ["under_review", "approved", "rejected", "cancelled"],
  under_review: ["approved", "rejected", "cancelled"],
  approved: ["invested", "cancelled", "failed"],
  rejected: [],
  cancelled: [],
  invested: [],
  failed: [],
};

export function InvestmentRequestsPanel({
  mode,
  state,
  canDecide,
  onTransition,
  onConfirmPayment,
  onRejectPayment,
  onViewProof,
}: {
  mode: WorkspaceMode;
  state: ListState<CustomerInvestmentRequest>;
  canDecide?: boolean;
  onTransition?: (requestId: string, status: string, note?: string) => Promise<void>;
  onConfirmPayment?: (requestId: string, note?: string) => Promise<void>;
  onRejectPayment?: (requestId: string, note: string) => Promise<void>;
  onViewProof?: (requestId: string) => void;
}) {
  const transition = useReasonDialog<{ request: CustomerInvestmentRequest; status: string }>();
  const confirmPay = useReasonDialog<CustomerInvestmentRequest>();
  const rejectPay = useReasonDialog<CustomerInvestmentRequest>();
  const admin = isAdmin(mode) && canDecide === true;

  const transitionLabel = (status: string) => t(`adminCustomer.investmentAction.${status}`);

  return (
    <Panel
      title={t("adminCustomer.investmentRequests.title")}
      description={t("adminCustomer.investmentRequests.hint")}
    >
      <ListPanel
        state={state}
        emptyIcon={ClipboardList}
        emptyTitle={t("adminCustomer.investmentRequests.empty")}
        emptyDescription={t("adminCustomer.investmentRequests.emptyHint")}
      >
        {(rows) => (
          <div className="space-y-3">
            {rows.map((request) => {
              const allowed = INVESTMENT_TRANSITIONS[request.status] ?? [];
              const paymentReviewable = ["proof_uploaded", "payment_under_review"].includes(
                request.paymentStatus,
              );
              return (
                <div
                  key={request.id}
                  className="rounded-xl border border-border/60 bg-secondary/20 p-4"
                >
                  <div className="flex flex-wrap items-start justify-between gap-3">
                    <div className="min-w-0">
                      <LinkAsset
                        title={localizedTitle(request.land)}
                        subtitle={`${request.land.city}, ${request.land.country}`}
                      />
                      <div className="mt-2 flex flex-wrap items-center gap-2">
                        <StatusBadge status={request.status} />
                        <StatusBadge status={request.paymentStatus} />
                        {request.source && (
                          <span className="rounded-full bg-muted px-2 py-0.5 text-xs text-muted-foreground">
                            {request.source}
                          </span>
                        )}
                      </div>
                    </div>
                    <div className="text-end">
                      <p className="num text-lg font-bold text-gold">{fmtUSD(request.amountUsd)}</p>
                      <p className="num text-xs text-muted-foreground">
                        {request.units != null ? fmtNum(request.units, 2) : t("common.none")} SAK
                      </p>
                    </div>
                  </div>

                  <div className="mt-3 grid gap-x-6 gap-y-1 sm:grid-cols-2">
                    <InfoRow
                      label={t("adminCustomer.investmentRequests.unitPrice")}
                      value={
                        request.unitPriceSakSnapshot != null
                          ? fmtUSD(request.unitPriceSakSnapshot)
                          : t("common.none")
                      }
                      mono
                    />
                    <InfoRow
                      label={t("adminCustomer.investmentRequests.broker")}
                      value={request.broker?.displayName ?? t("common.none")}
                    />
                    <InfoRow
                      label={t("adminCustomer.investmentRequests.paymentMethod")}
                      value={request.paymentMethod || t("common.none")}
                    />
                    <InfoRow
                      label={t("adminCustomer.investmentRequests.createdAt")}
                      value={fmtDateTime(request.createdAt)}
                    />
                    {request.reviewNote && (
                      <InfoRow
                        label={t("adminCustomer.investmentRequests.reviewNote")}
                        value={request.reviewNote}
                      />
                    )}
                    {request.rejectionReason && (
                      <InfoRow
                        label={t("adminCustomer.investmentRequests.rejectionReason")}
                        value={request.rejectionReason}
                      />
                    )}
                    {request.paymentNote && (
                      <InfoRow
                        label={t("adminCustomer.investmentRequests.paymentNote")}
                        value={request.paymentNote}
                      />
                    )}
                  </div>

                  {(request.hasPaymentProof || admin) && (
                    <div className="mt-3 flex flex-wrap gap-2">
                      {request.hasPaymentProof && onViewProof && (
                        <Button size="sm" variant="outline" onClick={() => onViewProof(request.id)}>
                          <Eye className="h-4 w-4" />
                          {t("adminCustomer.investmentRequests.viewProof")}
                        </Button>
                      )}
                      {admin && paymentReviewable && onConfirmPayment && (
                        <Button size="sm" onClick={() => confirmPay.open(request)}>
                          <CheckCircle2 className="h-4 w-4" />
                          {t("adminCustomer.investmentRequests.confirmPayment")}
                        </Button>
                      )}
                      {admin && paymentReviewable && onRejectPayment && (
                        <Button
                          size="sm"
                          variant="destructive"
                          onClick={() => rejectPay.open(request)}
                        >
                          <XCircle className="h-4 w-4" />
                          {t("adminCustomer.investmentRequests.rejectPayment")}
                        </Button>
                      )}
                      {admin &&
                        onTransition &&
                        allowed.map((status) => {
                          const needsConfirmedPayment =
                            status === "approved" && request.paymentStatus !== "payment_confirmed";
                          return (
                            <Button
                              key={status}
                              size="sm"
                              variant={
                                status === "rejected" ||
                                status === "cancelled" ||
                                status === "failed"
                                  ? "outline"
                                  : "secondary"
                              }
                              disabled={needsConfirmedPayment}
                              title={
                                needsConfirmedPayment
                                  ? t("adminCustomer.investmentRequests.paymentFirst")
                                  : undefined
                              }
                              onClick={() => transition.open({ request, status })}
                            >
                              {transitionLabel(status)}
                            </Button>
                          );
                        })}
                    </div>
                  )}
                </div>
              );
            })}
          </div>
        )}
      </ListPanel>

      {transition.target && onTransition && (
        <ReasonDialog
          open={transition.isOpen}
          onOpenChange={(open) => !open && transition.close()}
          title={t("adminCustomer.investmentRequests.decisionTitle", {
            action: transitionLabel(transition.target.status),
          })}
          description={t("adminCustomer.investmentRequests.decisionHint")}
          required={transition.target.status === "rejected"}
          confirmLabel={transitionLabel(transition.target.status)}
          destructive={["rejected", "cancelled", "failed"].includes(transition.target.status)}
          onConfirm={async (note) => {
            if (transition.target) {
              await onTransition(
                transition.target.request.id,
                transition.target.status,
                note || undefined,
              );
            }
          }}
        />
      )}

      {confirmPay.target && onConfirmPayment && (
        <ReasonDialog
          open={confirmPay.isOpen}
          onOpenChange={(open) => !open && confirmPay.close()}
          title={t("adminCustomer.investmentRequests.confirmPaymentTitle")}
          description={t("adminCustomer.investmentRequests.confirmPaymentHint")}
          confirmLabel={t("adminCustomer.investmentRequests.confirmPayment")}
          onConfirm={async (note) => {
            if (confirmPay.target) await onConfirmPayment(confirmPay.target.id, note || undefined);
          }}
        />
      )}

      {rejectPay.target && onRejectPayment && (
        <ReasonDialog
          open={rejectPay.isOpen}
          onOpenChange={(open) => !open && rejectPay.close()}
          title={t("adminCustomer.investmentRequests.rejectPaymentTitle")}
          description={t("adminCustomer.investmentRequests.rejectPaymentHint")}
          required
          destructive
          confirmLabel={t("adminCustomer.investmentRequests.rejectPayment")}
          onConfirm={async (note) => {
            if (rejectPay.target) await onRejectPayment(rejectPay.target.id, note);
          }}
        />
      )}
    </Panel>
  );
}

function LinkAsset({ title, subtitle }: { title: string; subtitle?: string }) {
  return (
    <div>
      <p className="font-semibold text-foreground">{title}</p>
      {subtitle && <p className="text-xs text-muted-foreground">{subtitle}</p>}
    </div>
  );
}

/* ── 6. transactions ───────────────────────────────────────────────────────── */

export function TransactionsPanel({
  state,
  filters,
  onFiltersChange,
  mode = "admin",
}: {
  state: ListState<CustomerTransaction>;
  filters: { type: string; status: string };
  onFiltersChange: (next: { type: string; status: string }) => void;
  mode?: WorkspaceMode;
}) {
  return (
    <Panel
      title={t("adminCustomer.transactions.title")}
      actions={
        <div className="flex flex-wrap gap-2">
          <select
            className="h-9 rounded-md border border-input bg-transparent px-3 text-sm"
            value={filters.type}
            onChange={(event) => onFiltersChange({ ...filters, type: event.target.value })}
          >
            <option value="">{t("adminCustomer.transactions.allTypes")}</option>
            {[
              "deposit",
              "withdrawal",
              "buy",
              "sell",
              "transfer_in",
              "transfer_out",
              "adjustment",
            ].map((value) => (
              <option key={value} value={value}>
                {t(`adminCustomer.transactionType.${value}`)}
              </option>
            ))}
          </select>
          <select
            className="h-9 rounded-md border border-input bg-transparent px-3 text-sm"
            value={filters.status}
            onChange={(event) => onFiltersChange({ ...filters, status: event.target.value })}
          >
            <option value="">{t("adminCustomer.transactions.allStatuses")}</option>
            {["pending", "approved", "rejected", "completed", "failed", "cancelled"].map(
              (value) => (
                <option key={value} value={value}>
                  {t(`status.${value}`)}
                </option>
              ),
            )}
          </select>
        </div>
      }
    >
      <ListPanel
        state={state}
        emptyIcon={ReceiptText}
        emptyTitle={t("adminCustomer.transactions.empty")}
        emptyDescription={t("adminCustomer.transactions.emptyHint")}
      >
        {(rows) => (
          <TableWrap>
            <thead>
              <tr className="border-b border-border/60">
                <th className={thCls}>{t("common.createdAt")}</th>
                <th className={thCls}>{t("adminCustomer.transactions.type")}</th>
                <th className={thCls}>{t("adminCustomer.transactions.amount")}</th>
                <th className={thCls}>{t("adminCustomer.transactions.value")}</th>
                <th className={thCls}>{t("adminCustomer.transactions.fees")}</th>
                <th className={thCls}>{t("common.status")}</th>
                <th className={thCls}>{t("adminCustomer.transactions.description")}</th>
              </tr>
            </thead>
            <tbody>
              {rows.map((row) => (
                <tr key={row.id} className="border-b border-border/30 last:border-0">
                  <td className={tdCls}>{fmtDateTime(row.createdAt)}</td>
                  <td className={tdCls}>
                    <p className="font-semibold">
                      {t(`adminCustomer.transactionType.${row.type}`)}
                    </p>
                    <p className="text-xs text-muted-foreground">{row.direction}</p>
                  </td>
                  <td className={`${tdCls} num`}>
                    {fmtNum(row.amount, 2)} {row.unit}
                  </td>
                  <td className={`${tdCls} num`}>
                    {row.usdAmount != null
                      ? fmtUSD(row.usdAmount)
                      : row.sakAmount != null
                        ? fmtSAK(row.sakAmount)
                        : t("common.none")}
                  </td>
                  <td className={`${tdCls} num`}>
                    {row.feesUsd != null
                      ? fmtUSD(row.feesUsd)
                      : row.feesSak != null
                        ? fmtSAK(row.feesSak)
                        : t("common.none")}
                  </td>
                  <td className={tdCls}>
                    <StatusBadge status={row.status} />
                  </td>
                  <td className={`${tdCls} max-w-[16rem]`}>
                    <p className="truncate" title={row.description ?? ""}>
                      {row.description || row.referenceId || t("common.none")}
                    </p>
                  </td>
                </tr>
              ))}
            </tbody>
          </TableWrap>
        )}
      </ListPanel>
    </Panel>
  );
}

/* ── 7. deposits & withdrawals ─────────────────────────────────────────────── */

export function PaymentsPanel({
  mode,
  state,
  canDecide,
  filters,
  onFiltersChange,
  onApprove,
  onReject,
  onViewProof,
}: {
  mode: WorkspaceMode;
  state: ListState<CustomerPaymentRequest>;
  canDecide?: boolean;
  filters: { type: string; status: string };
  onFiltersChange: (next: { type: string; status: string }) => void;
  onApprove?: (paymentId: string, reason?: string) => Promise<void>;
  onReject?: (paymentId: string, reason: string) => Promise<void>;
  onViewProof?: (paymentId: string) => void;
}) {
  const approve = useReasonDialog<CustomerPaymentRequest>();
  const reject = useReasonDialog<CustomerPaymentRequest>();
  const admin = isAdmin(mode) && canDecide === true;

  return (
    <Panel
      title={t("adminCustomer.payments.title")}
      actions={
        <div className="flex flex-wrap gap-2">
          <select
            className="h-9 rounded-md border border-input bg-transparent px-3 text-sm"
            value={filters.type}
            onChange={(event) => onFiltersChange({ ...filters, type: event.target.value })}
          >
            <option value="">{t("adminCustomer.payments.allTypes")}</option>
            <option value="deposit">{t("adminCustomer.payments.deposit")}</option>
            <option value="withdrawal">{t("adminCustomer.payments.withdrawal")}</option>
          </select>
          <select
            className="h-9 rounded-md border border-input bg-transparent px-3 text-sm"
            value={filters.status}
            onChange={(event) => onFiltersChange({ ...filters, status: event.target.value })}
          >
            <option value="">{t("adminCustomer.payments.allStatuses")}</option>
            {["pending", "approved", "rejected", "completed", "failed", "cancelled"].map(
              (value) => (
                <option key={value} value={value}>
                  {t(`status.${value}`)}
                </option>
              ),
            )}
          </select>
        </div>
      }
    >
      <ListPanel
        state={state}
        emptyIcon={Landmark}
        emptyTitle={t("adminCustomer.payments.empty")}
        emptyDescription={t("adminCustomer.payments.emptyHint")}
      >
        {(rows) => (
          <TableWrap>
            <thead>
              <tr className="border-b border-border/60">
                <th className={thCls}>{t("common.createdAt")}</th>
                <th className={thCls}>{t("adminCustomer.payments.type")}</th>
                <th className={thCls}>{t("adminCustomer.payments.amount")}</th>
                <th className={thCls}>{t("adminCustomer.payments.method")}</th>
                <th className={thCls}>{t("common.status")}</th>
                <th className={thCls}>{t("adminCustomer.payments.reviewer")}</th>
                <th className={thCls}>{t("common.actions")}</th>
              </tr>
            </thead>
            <tbody>
              {rows.map((row) => (
                <tr key={row.id} className="border-b border-border/30 last:border-0">
                  <td className={tdCls}>{fmtDateTime(row.createdAt)}</td>
                  <td className={tdCls}>{t(`adminCustomer.paymentType.${row.type}`)}</td>
                  <td className={`${tdCls} num`}>
                    {fmtNum(row.amount, 2)} {row.currency}
                    {row.sakAmount != null && (
                      <p className="text-xs text-muted-foreground">{fmtSAK(row.sakAmount)}</p>
                    )}
                  </td>
                  <td className={tdCls}>
                    {row.paymentMethod?.type ?? row.method ?? t("common.none")}
                  </td>
                  <td className={tdCls}>
                    <StatusBadge status={row.status} />
                    {row.rejectionReason && (
                      <p className="mt-1 max-w-[12rem] text-xs text-destructive">
                        {row.rejectionReason}
                      </p>
                    )}
                  </td>
                  <td className={tdCls}>
                    {row.reviewer ? (
                      <>
                        <p className="font-semibold">{row.reviewer.name}</p>
                        <p className="text-xs text-muted-foreground">
                          {fmtDateTime(row.reviewedAt)}
                        </p>
                      </>
                    ) : (
                      t("common.none")
                    )}
                  </td>
                  <td className={tdCls}>
                    <div className="flex flex-wrap gap-1">
                      {row.hasProof && onViewProof && (
                        <Button size="sm" variant="outline" onClick={() => onViewProof(row.id)}>
                          <Eye className="h-3.5 w-3.5" />
                          {t("adminCustomer.payments.viewProof")}
                        </Button>
                      )}
                      {admin && row.status === "pending" && onApprove && (
                        <Button size="sm" onClick={() => approve.open(row)}>
                          {t("adminCustomer.payments.approve")}
                        </Button>
                      )}
                      {admin && row.status === "pending" && onReject && (
                        <Button size="sm" variant="destructive" onClick={() => reject.open(row)}>
                          {t("adminCustomer.payments.reject")}
                        </Button>
                      )}
                    </div>
                  </td>
                </tr>
              ))}
            </tbody>
          </TableWrap>
        )}
      </ListPanel>

      {approve.target && onApprove && (
        <ReasonDialog
          open={approve.isOpen}
          onOpenChange={(open) => !open && approve.close()}
          title={t("adminCustomer.payments.approveTitle")}
          description={t("adminCustomer.payments.approveHint")}
          confirmLabel={t("adminCustomer.payments.approve")}
          onConfirm={async (reason) => {
            if (approve.target) await onApprove(approve.target.id, reason || undefined);
          }}
        />
      )}
      {reject.target && onReject && (
        <ReasonDialog
          open={reject.isOpen}
          onOpenChange={(open) => !open && reject.close()}
          title={t("adminCustomer.payments.rejectTitle")}
          description={t("adminCustomer.payments.rejectHint")}
          required
          destructive
          confirmLabel={t("adminCustomer.payments.reject")}
          onConfirm={async (reason) => {
            if (reject.target) await onReject(reject.target.id, reason);
          }}
        />
      )}
    </Panel>
  );
}

/* ── 8. KYC ────────────────────────────────────────────────────────────────── */

export function KycPanel({
  mode,
  state,
  canDecide,
  onApprove,
  onReject,
  onViewDocument,
}: {
  mode: WorkspaceMode;
  state: ListState<CustomerKyc>;
  canDecide?: boolean;
  onApprove?: (kycId: string, reason?: string) => Promise<void>;
  onReject?: (kycId: string, reason: string) => Promise<void>;
  onViewDocument?: (kycId: string, kind: "front" | "back" | "selfie") => void;
}) {
  const approve = useReasonDialog<CustomerKyc>();
  const reject = useReasonDialog<CustomerKyc>();
  const admin = isAdmin(mode) && canDecide === true;

  return (
    <Panel title={t("adminCustomer.kyc.title")} description={t("adminCustomer.kyc.hint")}>
      <ListPanel
        state={state}
        emptyIcon={ShieldCheck}
        emptyTitle={t("adminCustomer.kyc.empty")}
        emptyDescription={t("adminCustomer.kyc.emptyHint")}
      >
        {(rows) => (
          <div className="space-y-3">
            {rows.map((row) => {
              const pending = row.status === "pending" || row.status === "under_review";
              return (
                <div
                  key={row.id}
                  className="rounded-xl border border-border/60 bg-secondary/20 p-4"
                >
                  <div className="flex flex-wrap items-start justify-between gap-3">
                    <div>
                      <p className="font-semibold text-foreground">{row.documentType}</p>
                      <p className="text-xs text-muted-foreground">
                        {t("adminCustomer.kyc.submittedAt")}: {fmtDateTime(row.createdAt)}
                      </p>
                    </div>
                    <StatusBadge status={row.status} />
                  </div>
                  <div className="mt-3 grid gap-x-6 gap-y-1 sm:grid-cols-2">
                    <InfoRow
                      label={t("adminCustomer.kyc.reviewedAt")}
                      value={row.reviewedAt ? fmtDateTime(row.reviewedAt) : t("common.none")}
                    />
                    <InfoRow
                      label={t("adminCustomer.kyc.reviewer")}
                      value={row.reviewer?.name ?? t("common.none")}
                    />
                    {row.adminNotes && (
                      <InfoRow label={t("adminCustomer.kyc.notes")} value={row.adminNotes} />
                    )}
                  </div>
                  <div className="mt-3 flex flex-wrap gap-2">
                    {(["front", "back", "selfie"] as const)
                      .filter((kind) => row.documents[kind])
                      .map((kind) => (
                        <Button
                          key={kind}
                          size="sm"
                          variant="outline"
                          onClick={() => onViewDocument?.(row.id, kind)}
                        >
                          <Eye className="h-4 w-4" />
                          {t(`adminCustomer.kyc.document.${kind}`)}
                        </Button>
                      ))}
                    {admin && pending && onApprove && (
                      <Button size="sm" onClick={() => approve.open(row)}>
                        <CheckCircle2 className="h-4 w-4" />
                        {t("adminCustomer.kyc.approve")}
                      </Button>
                    )}
                    {admin && pending && onReject && (
                      <Button size="sm" variant="destructive" onClick={() => reject.open(row)}>
                        <XCircle className="h-4 w-4" />
                        {t("adminCustomer.kyc.reject")}
                      </Button>
                    )}
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </ListPanel>

      {approve.target && onApprove && (
        <ReasonDialog
          open={approve.isOpen}
          onOpenChange={(open) => !open && approve.close()}
          title={t("adminCustomer.kyc.approveTitle")}
          description={t("adminCustomer.kyc.approveHint")}
          confirmLabel={t("adminCustomer.kyc.approve")}
          onConfirm={async (reason) => {
            if (approve.target) await onApprove(approve.target.id, reason || undefined);
          }}
        />
      )}
      {reject.target && onReject && (
        <ReasonDialog
          open={reject.isOpen}
          onOpenChange={(open) => !open && reject.close()}
          title={t("adminCustomer.kyc.rejectTitle")}
          description={t("adminCustomer.kyc.rejectHint")}
          required
          destructive
          confirmLabel={t("adminCustomer.kyc.reject")}
          onConfirm={async (reason) => {
            if (reject.target) await onReject(reject.target.id, reason);
          }}
        />
      )}
    </Panel>
  );
}

/* ── 9. profit distributions ───────────────────────────────────────────────── */

export function ProfitsPanel({
  state,
  mode = "admin",
}: {
  state: ListState<CustomerProfitPayout>;
  mode?: WorkspaceMode;
}) {
  return (
    <Panel title={t("adminCustomer.profits.title")} description={t("adminCustomer.profits.hint")}>
      <ListPanel
        state={state}
        emptyIcon={Coins}
        emptyTitle={t("adminCustomer.profits.empty")}
        emptyDescription={t("adminCustomer.profits.emptyHint")}
      >
        {(rows) => (
          <TableWrap>
            <thead>
              <tr className="border-b border-border/60">
                <th className={thCls}>{t("adminCustomer.profits.asset")}</th>
                <th className={thCls}>{t("adminCustomer.profits.period")}</th>
                <th className={thCls}>{t("adminCustomer.profits.share")}</th>
                <th className={thCls}>{t("adminCustomer.profits.payoutUsd")}</th>
                <th className={thCls}>{t("adminCustomer.profits.payoutSak")}</th>
                <th className={thCls}>{t("common.status")}</th>
              </tr>
            </thead>
            <tbody>
              {rows.map((row) => (
                <tr key={row.id} className="border-b border-border/30 last:border-0">
                  <td className={tdCls}>{localizedTitle(row.distribution.land)}</td>
                  <td className={tdCls}>
                    {fmtDate(row.distribution.periodStart)} — {fmtDate(row.distribution.periodEnd)}
                  </td>
                  <td className={`${tdCls} num`}>{fmtNum(row.ownershipPercent, 2)}%</td>
                  <td className={`${tdCls} num text-gold`}>{fmtUSD(row.payoutUsd)}</td>
                  <td className={`${tdCls} num`}>{fmtSAK(row.payoutSak, 2)}</td>
                  <td className={tdCls}>
                    <StatusBadge status={row.status} />
                  </td>
                </tr>
              ))}
            </tbody>
          </TableWrap>
        )}
      </ListPanel>
    </Panel>
  );
}

/* ── 10. notifications ─────────────────────────────────────────────────────── */

const NOTIFICATION_TYPES = [
  "system",
  "transaction",
  "kyc",
  "investment",
  "wallet",
  "profit",
  "affiliate",
  "security",
  "broadcast",
] as const;

export function NotificationsPanel({
  mode,
  state,
  canSend,
  filter,
  onFilterChange,
  onSend,
}: {
  mode: WorkspaceMode;
  state: ListState<CustomerNotification>;
  canSend?: boolean;
  filter: "all" | "read" | "unread";
  onFilterChange: (filter: "all" | "read" | "unread") => void;
  onSend?: (input: {
    title: string;
    message: string;
    type: string;
    reason: string;
  }) => Promise<void>;
}) {
  const [dialogOpen, setDialogOpen] = useState(false);
  const [form, setForm] = useState({ title: "", message: "", type: "system", reason: "" });
  const [pending, setPending] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const send = async () => {
    if (!form.title.trim() || !form.message.trim()) {
      setError(t("adminCustomer.notifications.requiredFields"));
      return;
    }
    if (!form.reason.trim()) {
      setError(t("adminCustomer.dialog.reasonRequired"));
      return;
    }
    setPending(true);
    setError(null);
    try {
      await onSend?.({
        title: form.title.trim(),
        message: form.message.trim(),
        type: form.type,
        reason: form.reason.trim(),
      });
      setDialogOpen(false);
      setForm({ title: "", message: "", type: "system", reason: "" });
    } catch (err) {
      setError(extractErrorMessage(err, t("adminCustomer.notifications.sendFailed")));
    } finally {
      setPending(false);
    }
  };

  return (
    <Panel
      title={t("adminCustomer.notifications.title")}
      actions={
        <>
          <select
            className="h-9 rounded-md border border-input bg-transparent px-3 text-sm"
            value={filter}
            onChange={(event) => onFilterChange(event.target.value as "all" | "read" | "unread")}
          >
            <option value="all">{t("common.all")}</option>
            <option value="unread">{t("adminCustomer.notifications.unread")}</option>
            <option value="read">{t("adminCustomer.notifications.read")}</option>
          </select>
          {isAdmin(mode) && canSend && onSend && (
            <Button size="sm" onClick={() => setDialogOpen(true)}>
              <Plus className="h-4 w-4" />
              {t("adminCustomer.notifications.send")}
            </Button>
          )}
        </>
      }
    >
      <ListPanel
        state={state}
        emptyIcon={Bell}
        emptyTitle={t("adminCustomer.notifications.empty")}
        emptyDescription={t("adminCustomer.notifications.emptyHint")}
      >
        {(rows) => (
          <div className="space-y-2">
            {rows.map((row) => (
              <div
                key={row.id}
                className={`rounded-xl border p-3 ${
                  row.isRead ? "border-border/50 bg-secondary/10" : "border-gold/30 bg-gold/5"
                }`}
              >
                <div className="flex flex-wrap items-start justify-between gap-2">
                  <div className="min-w-0">
                    <p className="font-semibold text-foreground">{row.title}</p>
                    <p className="mt-0.5 text-sm text-muted-foreground">{row.message}</p>
                  </div>
                  <div className="flex flex-col items-end gap-1">
                    <span className="rounded-full bg-muted px-2 py-0.5 text-xs text-muted-foreground">
                      {t(`adminCustomer.notificationType.${row.type}`)}
                    </span>
                    {!row.isRead && (
                      <span className="text-xs font-semibold text-gold">
                        {t("adminCustomer.notifications.unread")}
                      </span>
                    )}
                  </div>
                </div>
                <p className="mt-2 text-xs text-muted-foreground">{fmtDateTime(row.createdAt)}</p>
              </div>
            ))}
          </div>
        )}
      </ListPanel>

      <Dialog open={dialogOpen} onOpenChange={(open) => !pending && setDialogOpen(open)}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>{t("adminCustomer.notifications.sendTitle")}</DialogTitle>
            <DialogDescription>{t("adminCustomer.notifications.sendHint")}</DialogDescription>
          </DialogHeader>
          <div className="space-y-3">
            <div className="space-y-1">
              <Label htmlFor="notification-title" className="text-xs text-muted-foreground">
                {t("adminCustomer.notifications.titleField")}
              </Label>
              <Input
                id="notification-title"
                value={form.title}
                maxLength={255}
                disabled={pending}
                onChange={(event) => setForm((prev) => ({ ...prev, title: event.target.value }))}
              />
            </div>
            <div className="space-y-1">
              <Label htmlFor="notification-message" className="text-xs text-muted-foreground">
                {t("adminCustomer.notifications.messageField")}
              </Label>
              <Textarea
                id="notification-message"
                value={form.message}
                disabled={pending}
                onChange={(event) => setForm((prev) => ({ ...prev, message: event.target.value }))}
              />
            </div>
            <div className="space-y-1">
              <Label htmlFor="notification-type" className="text-xs text-muted-foreground">
                {t("adminCustomer.notifications.typeField")}
              </Label>
              <select
                id="notification-type"
                className="h-9 w-full rounded-md border border-input bg-transparent px-3 text-sm"
                value={form.type}
                disabled={pending}
                onChange={(event) => setForm((prev) => ({ ...prev, type: event.target.value }))}
              >
                {NOTIFICATION_TYPES.map((type) => (
                  <option key={type} value={type}>
                    {t(`adminCustomer.notificationType.${type}`)}
                  </option>
                ))}
              </select>
            </div>
            <div className="space-y-1">
              <Label htmlFor="notification-reason" className="text-xs text-muted-foreground">
                {t("adminCustomer.dialog.reason")}
              </Label>
              <Textarea
                id="notification-reason"
                value={form.reason}
                disabled={pending}
                maxLength={500}
                onChange={(event) => setForm((prev) => ({ ...prev, reason: event.target.value }))}
              />
            </div>
            {error && <p className="text-xs font-semibold text-destructive">{error}</p>}
          </div>
          <DialogFooter>
            <Button variant="outline" onClick={() => setDialogOpen(false)} disabled={pending}>
              {t("common.cancel")}
            </Button>
            <Button onClick={send} disabled={pending}>
              <Send className="h-4 w-4" />
              {t("adminCustomer.notifications.send")}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </Panel>
  );
}

/* ── 11. support ───────────────────────────────────────────────────────────── */

const SUPPORT_TRANSITIONS: Record<string, string[]> = {
  open: ["in_progress", "waiting_for_investor", "resolved", "closed"],
  in_progress: ["waiting_for_investor", "resolved", "closed", "open"],
  waiting_for_investor: ["in_progress", "resolved", "closed", "open"],
  resolved: ["closed", "open"],
  closed: ["open"],
};

function TicketStatusBadge({ status }: { status: string }) {
  const key = `status.ticket_${status}`;
  return (
    <span className="inline-flex items-center rounded-full bg-secondary px-2.5 py-0.5 text-xs font-semibold text-foreground">
      {t(key)}
    </span>
  );
}

export function SupportPanel({
  mode,
  state,
  selectedId,
  detail,
  canAct,
  onSelect,
  onReply,
  onStatusChange,
}: {
  mode: WorkspaceMode;
  state: ListState<CustomerSupportTicketSummary>;
  selectedId: string | null;
  detail: QueryState<CustomerSupportTicketDetail> | null;
  canAct?: boolean;
  onSelect: (ticketId: string) => void;
  onReply?: (ticketId: string, message: string) => Promise<void>;
  onStatusChange?: (ticketId: string, status: string, reason: string) => Promise<void>;
}) {
  const [reply, setReply] = useState("");
  const [replyPending, setReplyPending] = useState(false);
  const [replyError, setReplyError] = useState<string | null>(null);
  const [statusDialog, setStatusDialog] = useState<string | null>(null);
  const admin = isAdmin(mode) && canAct === true;

  const submitReply = async () => {
    if (!selectedId || !reply.trim()) return;
    setReplyPending(true);
    setReplyError(null);
    try {
      await onReply?.(selectedId, reply.trim());
      setReply("");
    } catch (err) {
      setReplyError(extractErrorMessage(err, t("adminCustomer.support.replyFailed")));
    } finally {
      setReplyPending(false);
    }
  };

  return (
    <div className="grid gap-5 xl:grid-cols-[minmax(0,22rem)_1fr]">
      <Panel title={t("adminCustomer.support.tickets")}>
        <ListPanel
          state={state}
          emptyIcon={LifeBuoy}
          emptyTitle={t("adminCustomer.support.empty")}
          emptyDescription={t("adminCustomer.support.emptyHint")}
        >
          {(rows) => (
            <div className="space-y-2">
              {rows.map((ticket) => (
                <button
                  key={ticket.id}
                  type="button"
                  onClick={() => onSelect(ticket.id)}
                  className={`w-full rounded-xl border p-3 text-start transition ${
                    selectedId === ticket.id
                      ? "border-gold/50 bg-gold/10"
                      : "border-border/60 bg-secondary/20 hover:border-gold/30"
                  }`}
                >
                  <div className="flex items-start justify-between gap-2">
                    <p className="line-clamp-2 font-semibold text-foreground">{ticket.subject}</p>
                    <TicketStatusBadge status={ticket.status} />
                  </div>
                  <p className="num mt-1 text-xs text-muted-foreground">{ticket.ticket_number}</p>
                  <p className="mt-1 text-xs text-muted-foreground">
                    <MessageSquare className="me-1 inline h-3 w-3" />
                    {fmtNum(ticket.message_count)} ·{" "}
                    {fmtDateTime(ticket.last_message_at ?? ticket.created_at)}
                  </p>
                </button>
              ))}
            </div>
          )}
        </ListPanel>
      </Panel>

      <Panel title={t("adminCustomer.support.conversation")}>
        {!selectedId && (
          <EmptyState
            icon={LifeBuoy}
            title={t("adminCustomer.support.select")}
            description={t("adminCustomer.support.selectHint")}
          />
        )}
        {selectedId && detail && (
          <QueryStateView state={detail}>
            {(ticket) => (
              <div className="space-y-4">
                <div className="flex flex-wrap items-start justify-between gap-2">
                  <div>
                    <p className="font-semibold text-foreground">{ticket.subject}</p>
                    <p className="num text-xs text-muted-foreground">{ticket.ticket_number}</p>
                  </div>
                  <div className="flex flex-wrap items-center gap-2">
                    <TicketStatusBadge status={ticket.status} />
                    <span className="rounded-full bg-muted px-2 py-0.5 text-xs text-muted-foreground">
                      {t(`priority.${ticket.priority}`)}
                    </span>
                    <span className="rounded-full bg-muted px-2 py-0.5 text-xs text-muted-foreground">
                      {t(`ticketCategory.${ticket.category}`)}
                    </span>
                  </div>
                </div>

                <div className="max-h-[26rem] space-y-3 overflow-y-auto pe-1">
                  {ticket.messages.map((message) => {
                    const staff =
                      message.sender_role === "admin" || message.sender_role === "super_admin";
                    return (
                      <div
                        key={message.id}
                        className={`rounded-xl border p-3 ${
                          staff ? "border-gold/30 bg-gold/5" : "border-border/60 bg-secondary/20"
                        }`}
                      >
                        <div className="flex flex-wrap items-center justify-between gap-2">
                          <p className="text-xs font-semibold text-foreground">
                            {message.sender?.name ?? message.sender_role}
                            <span className="ms-2 font-normal text-muted-foreground">
                              {message.sender_role}
                            </span>
                          </p>
                          <p className="text-xs text-muted-foreground">
                            {fmtDateTime(message.created_at)}
                          </p>
                        </div>
                        <p className="mt-2 whitespace-pre-wrap text-sm text-foreground">
                          {message.body}
                        </p>
                        {message.attachments.length > 0 && (
                          <ul className="mt-2 space-y-1">
                            {message.attachments.map((attachment) => (
                              <li key={attachment.id} className="text-xs text-muted-foreground">
                                <FileText className="me-1 inline h-3 w-3" />
                                {attachment.file_name}
                              </li>
                            ))}
                          </ul>
                        )}
                      </div>
                    );
                  })}
                </div>

                {ticket.status !== "closed" && onReply && admin && (
                  <div className="space-y-2">
                    <Textarea
                      value={reply}
                      onChange={(event) => setReply(event.target.value)}
                      placeholder={t("adminCustomer.support.replyPlaceholder")}
                      maxLength={8000}
                      disabled={replyPending}
                    />
                    {replyError && (
                      <p className="text-xs font-semibold text-destructive">{replyError}</p>
                    )}
                    <div className="flex justify-end">
                      <Button
                        size="sm"
                        onClick={submitReply}
                        disabled={replyPending || !reply.trim()}
                      >
                        <Send className="h-4 w-4" />
                        {t("adminCustomer.support.sendReply")}
                      </Button>
                    </div>
                  </div>
                )}

                {admin && onStatusChange && (
                  <div className="flex flex-wrap gap-2 border-t border-border/40 pt-3">
                    {(SUPPORT_TRANSITIONS[ticket.status] ?? []).map((status) => (
                      <Button
                        key={status}
                        size="sm"
                        variant="outline"
                        onClick={() => setStatusDialog(status)}
                      >
                        {t("adminCustomer.support.setStatus", {
                          status: t(`status.ticket_${status}`),
                        })}
                      </Button>
                    ))}
                  </div>
                )}
              </div>
            )}
          </QueryStateView>
        )}

        {selectedId && onStatusChange && (
          <ReasonDialog
            open={statusDialog !== null}
            onOpenChange={(open) => !open && setStatusDialog(null)}
            title={
              statusDialog
                ? t("adminCustomer.support.statusTitle", {
                    status: t(`status.ticket_${statusDialog}`),
                  })
                : ""
            }
            description={t("adminCustomer.support.statusHint")}
            reasonLabel={t("adminCustomer.dialog.reason")}
            confirmLabel={t("common.confirm")}
            onConfirm={async (reason) => {
              if (selectedId && statusDialog)
                await onStatusChange(selectedId, statusDialog, reason);
            }}
          />
        )}
      </Panel>
    </div>
  );
}

/* ── 12. documents ─────────────────────────────────────────────────────────── */

export function DocumentsPanel({
  state,
  onDownload,
  mode = "admin",
}: {
  state: ListState<CustomerCertificate>;
  onDownload?: (url: string) => void;
  mode?: WorkspaceMode;
}) {
  return (
    <Panel
      title={t("adminCustomer.documents.title")}
      description={t("adminCustomer.documents.hint")}
    >
      <ListPanel
        state={state}
        emptyIcon={FileText}
        emptyTitle={t("adminCustomer.documents.empty")}
        emptyDescription={t("adminCustomer.documents.emptyHint")}
      >
        {(rows) => (
          <div className="space-y-2">
            {rows.map((row) => (
              <div
                key={row.id}
                className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-border/60 bg-secondary/20 p-3"
              >
                <div className="min-w-0">
                  <p className="font-semibold text-foreground">
                    {t("adminCustomer.documents.certificate")} · {localizedTitle(row.holding.land)}
                  </p>
                  <p className="num text-xs text-muted-foreground">
                    {fmtSAK(row.holding.sakOwned, 2)} · {fmtDate(row.generatedAt)}
                  </p>
                </div>
                <Button size="sm" variant="outline" onClick={() => onDownload?.(row.downloadUrl)}>
                  <Download className="h-4 w-4" />
                  {t("adminCustomer.documents.download")}
                </Button>
              </div>
            ))}
          </div>
        )}
      </ListPanel>
    </Panel>
  );
}

/* ── 13. activity log ──────────────────────────────────────────────────────── */

export function ActivityPanel({
  state,
  filters,
  onFiltersChange,
  mode = "admin",
}: {
  state: ListState<{
    id: string;
    actorEmail: string;
    actorRole: string | null;
    action: string;
    entityType: string;
    entityId: string;
    oldValues: Record<string, unknown> | null;
    newValues: Record<string, unknown> | null;
    details: Record<string, unknown> | null;
    success: boolean;
    ipAddress: string | null;
    createdAt: string;
  }>;
  filters: { entityType: string };
  onFiltersChange: (next: { entityType: string }) => void;
  mode?: WorkspaceMode;
}) {
  return (
    <Panel
      title={t("adminCustomer.activity.title")}
      description={t("adminCustomer.activity.hint")}
      actions={
        <select
          className="h-9 rounded-md border border-input bg-transparent px-3 text-sm"
          value={filters.entityType}
          onChange={(event) => onFiltersChange({ entityType: event.target.value })}
        >
          <option value="">{t("adminCustomer.activity.allEntities")}</option>
          {[
            "user",
            "wallet",
            "holding",
            "transaction",
            "payment_request",
            "investment_request",
            "kyc_submission",
            "notification",
            "support_ticket",
            "certificate",
            "order",
          ].map((value) => (
            <option key={value} value={value}>
              {t(`adminCustomer.entity.${value}`)}
            </option>
          ))}
        </select>
      }
    >
      <ListPanel
        state={state}
        emptyIcon={Activity}
        emptyTitle={t("adminCustomer.activity.empty")}
        emptyDescription={t("adminCustomer.activity.emptyHint")}
      >
        {(rows) => (
          <div className="space-y-2">
            {rows.map((row) => (
              <div key={row.id} className="rounded-xl border border-border/60 bg-secondary/20 p-3">
                <div className="flex flex-wrap items-start justify-between gap-2">
                  <div className="min-w-0">
                    <div className="flex flex-wrap items-center gap-2">
                      <span className="font-semibold text-foreground">{row.action}</span>
                      {row.success ? (
                        <CheckCircle2 className="h-4 w-4 text-success" />
                      ) : (
                        <XCircle className="h-4 w-4 text-destructive" />
                      )}
                    </div>
                    <p className="mt-1 text-xs text-muted-foreground">
                      {row.actorEmail} · {row.actorRole ?? t("common.none")} · {row.entityType}
                    </p>
                  </div>
                  <p className="text-xs text-muted-foreground">{fmtDateTime(row.createdAt)}</p>
                </div>
                {(row.details || row.oldValues || row.newValues) && (
                  <details className="mt-2">
                    <summary className="cursor-pointer text-xs font-semibold text-gold">
                      {t("adminCustomer.activity.details")}
                    </summary>
                    <pre
                      dir="ltr"
                      className="mt-2 max-h-48 overflow-auto rounded-lg bg-background/60 p-2 text-[11px] text-muted-foreground"
                    >
                      {JSON.stringify(
                        {
                          details: row.details,
                          oldValues: row.oldValues,
                          newValues: row.newValues,
                        },
                        null,
                        2,
                      )}
                    </pre>
                  </details>
                )}
              </div>
            ))}
          </div>
        )}
      </ListPanel>
    </Panel>
  );
}
