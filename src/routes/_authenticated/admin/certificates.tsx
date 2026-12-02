import { createFileRoute } from "@tanstack/react-router";
import { useMemo, useState } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { toast } from "sonner";
import {
  Award,
  FileText,
  Search,
  Plus,
  ArrowLeftRight,
  Download,
  Eye,
  RefreshCw,
  CheckCircle2,
  Users,
} from "lucide-react";
import { PortalShell } from "@/components/PortalShell";
import {
  EmptyState,
  Pagination,
  Spinner,
  StatsCard,
  StatusBadge,
} from "@/components/shared/ui-kit";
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
import {
  adminCertificatesApi,
  openCertificateDocument,
  type Certificate,
  type CertificateStatus,
  type EligibleHolding,
  type RecipientInvestor,
} from "@/api/certificates.api";
import { fmtDate, fmtNum } from "@/lib/format";
import { t } from "@/i18n";

export const Route = createFileRoute("/_authenticated/admin/certificates")({
  ssr: false,
  component: AdminCertificatesPage,
});

const STATUS_OPTIONS: CertificateStatus[] = [
  "draft",
  "active",
  "transferred",
  "superseded",
  "revoked",
  "archived",
];

function AdminCertificatesPage() {
  const [search, setSearch] = useState("");
  const [status, setStatus] = useState("");
  const [type, setType] = useState("");
  const [page, setPage] = useState(1);
  const [issueOpen, setIssueOpen] = useState(false);
  const [detailId, setDetailId] = useState<string | null>(null);

  const { data: stats } = useQuery({
    queryKey: ["admin", "certificates", "stats"],
    queryFn: () => adminCertificatesApi.stats(),
  });

  const { data: list, isLoading } = useQuery({
    queryKey: ["admin", "certificates", { search, status, type, page }],
    queryFn: () =>
      adminCertificatesApi.list({
        search: search || undefined,
        status: status || undefined,
        type: type || undefined,
        page,
        limit: 20,
      }),
  });

  const rows = list?.rows ?? [];

  return (
    <PortalShell title={t("adminCertificates.title")}>
      <div className="mb-6 flex flex-wrap items-start justify-between gap-3">
        <div>
          <h2 className="flex items-center gap-2 text-xl font-bold text-foreground">
            <Award className="h-5 w-5 text-gold" />
            {t("adminCertificates.title")}
          </h2>
          <p className="mt-1 max-w-2xl text-sm text-muted-foreground">
            {t("adminCertificates.subtitle")}
          </p>
        </div>
        <Button onClick={() => setIssueOpen(true)} className="gap-2">
          <Plus className="h-4 w-4" />
          {t("adminCertificates.issue")}
        </Button>
      </div>

      <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
        <StatsCard
          title={t("adminCertificates.statsTotal")}
          value={stats ? fmtNum(stats.total) : "…"}
          icon={FileText}
          variant="gold"
        />
        <StatsCard
          title={t("adminCertificates.statsActive")}
          value={stats ? fmtNum(stats.activeOwnership) : "…"}
          icon={CheckCircle2}
          variant="success"
        />
        <StatsCard
          title={t("adminCertificates.statsTransferred")}
          value={stats ? fmtNum(stats.transferred) : "…"}
          icon={ArrowLeftRight}
          variant="info"
        />
        <StatsCard
          title={t("adminCertificates.statsAssignments")}
          value={stats ? fmtNum(stats.assignments) : "…"}
          icon={Users}
          variant="warning"
        />
      </div>

      <div className="mt-4 grid gap-4 sm:grid-cols-3">
        <div className="card-luxe px-4 py-3">
          <p className="text-xs font-semibold text-muted-foreground">
            {t("adminCertificates.statsFull")}
          </p>
          <p className="num mt-1 text-xl font-bold text-foreground">
            {stats ? fmtNum(stats.fullTransfers) : "…"}
          </p>
        </div>
        <div className="card-luxe px-4 py-3">
          <p className="text-xs font-semibold text-muted-foreground">
            {t("adminCertificates.statsPartial")}
          </p>
          <p className="num mt-1 text-xl font-bold text-foreground">
            {stats ? fmtNum(stats.partialTransfers) : "…"}
          </p>
        </div>
        <div className="card-luxe px-4 py-3">
          <p className="text-xs font-semibold text-muted-foreground">
            {t("adminCertificates.statsRecent")}
          </p>
          <p className="num mt-1 text-xl font-bold text-foreground">
            {stats ? fmtNum(stats.recentlyIssued) : "…"}
          </p>
        </div>
      </div>

      <div className="mt-6 card-luxe p-4">
        <div className="flex flex-col gap-3 lg:flex-row lg:items-center">
          <div className="relative flex-1">
            <Search className="pointer-events-none absolute start-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
            <Input
              value={search}
              onChange={(e) => {
                setSearch(e.target.value);
                setPage(1);
              }}
              placeholder={t("adminCertificates.searchPlaceholder")}
              className="ps-9"
            />
          </div>
          <select
            value={status}
            onChange={(e) => {
              setStatus(e.target.value);
              setPage(1);
            }}
            className="h-10 rounded-md border border-input bg-background px-3 text-sm"
            aria-label={t("certificates.status")}
          >
            <option value="">{t("certificates.allStatuses")}</option>
            {STATUS_OPTIONS.map((s) => (
              <option key={s} value={s}>
                {t(`adminCertificates.status${s.charAt(0).toUpperCase()}${s.slice(1)}`)}
              </option>
            ))}
          </select>
          <select
            value={type}
            onChange={(e) => {
              setType(e.target.value);
              setPage(1);
            }}
            className="h-10 rounded-md border border-input bg-background px-3 text-sm"
            aria-label={t("certificates.type")}
          >
            <option value="">{t("certificates.allTypes")}</option>
            <option value="ownership">{t("certificates.ownership")}</option>
            <option value="assignment">{t("certificates.assignment")}</option>
          </select>
        </div>

        <div className="mt-4 overflow-x-auto">
          {isLoading ? (
            <Spinner className="py-12" />
          ) : rows.length === 0 ? (
            <EmptyState
              title={t("adminCertificates.noCertificates")}
              description={t("adminCertificates.noCertificatesHint")}
            />
          ) : (
            <table className="w-full min-w-[860px] text-sm">
              <thead>
                <tr className="border-b border-border/60 text-start text-xs uppercase tracking-wider text-muted-foreground">
                  <th className="px-3 py-3 text-start">{t("certificates.certificateNumber")}</th>
                  <th className="px-3 py-3 text-start">{t("certificates.type")}</th>
                  <th className="px-3 py-3 text-start">{t("certificates.asset")}</th>
                  <th className="px-3 py-3 text-start">{t("certificates.sakOwned")}</th>
                  <th className="px-3 py-3 text-start">{t("certificates.issuedAt")}</th>
                  <th className="px-3 py-3 text-start">{t("certificates.status")}</th>
                  <th className="px-3 py-3 text-end">{t("adminCertificates.actions")}</th>
                </tr>
              </thead>
              <tbody>
                {rows.map((row) => (
                  <tr key={row.id} className="border-b border-border/40 hover:bg-secondary/30">
                    <td className="px-3 py-3 font-mono text-xs">{row.certificateNumber ?? "—"}</td>
                    <td className="px-3 py-3">
                      {row.type === "assignment"
                        ? t("certificates.assignment")
                        : t("certificates.ownership")}
                    </td>
                    <td className="px-3 py-3">{row.holding.land.titleEn}</td>
                    <td className="num px-3 py-3">{fmtNum(row.holding.sakOwned, 2)}</td>
                    <td className="px-3 py-3">{fmtDate(row.issuedAt ?? row.createdAt)}</td>
                    <td className="px-3 py-3">
                      <StatusBadge status={row.status} />
                    </td>
                    <td className="px-3 py-3">
                      <div className="flex justify-end gap-1">
                        <Button
                          variant="ghost"
                          size="sm"
                          onClick={() => setDetailId(row.id)}
                          aria-label={t("certificates.details")}
                        >
                          <Eye className="h-4 w-4" />
                        </Button>
                        <Button
                          variant="ghost"
                          size="sm"
                          onClick={() =>
                            openCertificateDocument(
                              () => adminCertificatesApi.download(row.id),
                              `${row.certificateNumber ?? row.id}.pdf`,
                            ).catch(() => toast.error(t("adminCertificates.openFailed")))
                          }
                          aria-label={t("adminCertificates.download")}
                        >
                          <Download className="h-4 w-4" />
                        </Button>
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          )}
        </div>

        {list && list.total > 0 && (
          <Pagination
            page={list.page}
            totalPages={Math.max(1, Math.ceil(list.total / list.limit))}
            total={list.total}
            onPage={setPage}
          />
        )}
      </div>

      <IssueCertificateDialog open={issueOpen} onClose={() => setIssueOpen(false)} />
      <CertificateDetailDialog id={detailId} onClose={() => setDetailId(null)} />
    </PortalShell>
  );
}

/* ── Issue ────────────────────────────────────────────────────────────────── */

function IssueCertificateDialog({ open, onClose }: { open: boolean; onClose: () => void }) {
  const qc = useQueryClient();
  const [investor, setInvestor] = useState<RecipientInvestor | null>(null);
  const [search, setSearch] = useState("");
  const [holdingId, setHoldingId] = useState("");
  const [certificateNumber, setCertificateNumber] = useState("");
  const [issuedAt, setIssuedAt] = useState("");
  const [notes, setNotes] = useState("");
  const [reference, setReference] = useState("");
  const [file, setFile] = useState<File | null>(null);

  const { data: recipients } = useQuery({
    queryKey: ["admin", "certificates", "recipients", search],
    queryFn: () => adminCertificatesApi.recipients(search || undefined),
    enabled: open && search.trim().length >= 2,
  });

  const { data: holdings, isLoading: holdingsLoading, isError: holdingsError } = useQuery({
    queryKey: ["admin", "certificates", "eligible-holdings", investor?.id],
    queryFn: () => adminCertificatesApi.eligibleHoldings(investor!.id),
    enabled: open && !!investor && !!recipients,
  });

  const availableHoldings = useMemo(
    () => {
      if (holdingsError) return [];
      if (!holdings) return [];
      return holdings.filter((h: EligibleHolding) => !h.activeCertificateId);
    },
    [holdings, holdingsError],
  );

  const mutation = useMutation({
    mutationFn: () =>
      adminCertificatesApi.issue({
        holdingId,
        certificateNumber: certificateNumber || undefined,
        issuedAt: issuedAt || undefined,
        notes: notes || undefined,
        reference: reference || undefined,
        file: file as File,
      }),
    onSuccess: () => {
      toast.success(t("adminCertificates.issueSuccess"));
      qc.invalidateQueries({ queryKey: ["admin", "certificates"] });
      reset();
      onClose();
    },
    onError: () => toast.error(t("adminCertificates.issueError")),
  });

  function reset() {
    setInvestor(null);
    setSearch("");
    setHoldingId("");
    setCertificateNumber("");
    setIssuedAt("");
    setNotes("");
    setReference("");
    setFile(null);
  }

  function submit() {
    if (!investor || !holdingId || !file) {
      toast.error(t("adminCertificates.required"));
      return;
    }
    mutation.mutate();
  }

  return (
    <Dialog open={open} onOpenChange={(v) => !v && onClose()}>
      <DialogContent className="max-h-[90vh] overflow-y-auto sm:max-w-lg">
        <DialogHeader>
          <DialogTitle>{t("adminCertificates.issueTitle")}</DialogTitle>
          <DialogDescription>{t("adminCertificates.issueHint")}</DialogDescription>
        </DialogHeader>

        <div className="space-y-4">
          <div>
            <Label>{t("adminCertificates.selectInvestor")}</Label>
            <Input
              value={search}
              onChange={(e) => {
                setSearch(e.target.value);
                // Do NOT reset investor here - let the user keep their selection
                setHoldingId("");
              }}
              placeholder={t("adminCertificates.selectInvestorHint")}
              className="mt-1"
            />
            {investor ? (
              <p className="mt-2 rounded-md border border-gold/40 bg-gold/10 px-3 py-2 text-sm">
                {investor.firstName} {investor.lastName} · {investor.email}
              </p>
            ) : search.trim().length >= 2 && recipients?.length ? (
              <ul className="mt-2 max-h-40 divide-y divide-border/50 overflow-y-auto rounded-md border border-border/60">
                {recipients.map((r) => (
                  <li key={r.id}>
                    <button
                      type="button"
                      onClick={() => setInvestor(r)}
                      className="w-full px-3 py-2 text-start text-sm hover:bg-secondary"
                    >
                      <span className="font-semibold">
                        {r.firstName} {r.lastName}
                      </span>
                      <span className="ms-2 text-xs text-muted-foreground">{r.email}</span>
                    </button>
                  </li>
                ))}
              </ul>
            ) : null}
          </div>

          {investor && (
            <div>
              <Label>{t("adminCertificates.selectHolding")}</Label>
              {holdingsLoading ? (
                <Spinner className="py-4" />
              ) : availableHoldings.length === 0 ? (
                <p className="mt-1 text-sm text-muted-foreground">
                  {t("adminCertificates.noEligibleHoldings")}
                </p>
              ) : (
                <select
                  value={holdingId}
                  onChange={(e) => setHoldingId(e.target.value)}
                  className="mt-1 h-10 w-full rounded-md border border-input bg-background px-3 text-sm"
                >
                  <option value="">—</option>
                  {availableHoldings.map((h: EligibleHolding) => (
                    <option key={h.id} value={h.id}>
                      {h.land.titleEn} · {fmtNum(h.sakOwned, 2)} SAK
                    </option>
                  ))}
                </select>
              )}
            </div>
          )}

          <div className="grid gap-3 sm:grid-cols-2">
            <div>
              <Label>{t("adminCertificates.certificateNumber")}</Label>
              <Input
                value={certificateNumber}
                onChange={(e) => setCertificateNumber(e.target.value)}
                placeholder={t("adminCertificates.certificateNumberHint")}
                className="mt-1"
              />
            </div>
            <div>
              <Label>{t("adminCertificates.issuedAt")}</Label>
              <Input
                type="date"
                value={issuedAt}
                onChange={(e) => setIssuedAt(e.target.value)}
                className="mt-1"
              />
            </div>
          </div>

          <div>
            <Label>{t("adminCertificates.reference")}</Label>
            <Input
              value={reference}
              onChange={(e) => setReference(e.target.value)}
              className="mt-1"
            />
          </div>

          <div>
            <Label>{t("adminCertificates.notes")}</Label>
            <Textarea
              value={notes}
              onChange={(e) => setNotes(e.target.value)}
              rows={2}
              className="mt-1"
            />
          </div>

          <div>
            <Label>{t("adminCertificates.file")}</Label>
            <Input
              type="file"
              accept=".pdf,.png,.jpg,.jpeg,.webp,application/pdf,image/png,image/jpeg,image/webp"
              onChange={(e) => setFile(e.target.files?.[0] ?? null)}
              className="mt-1"
            />
            <p className="mt-1 text-xs text-muted-foreground">{t("adminCertificates.fileHint")}</p>
          </div>
        </div>

        <DialogFooter>
          <Button variant="ghost" onClick={onClose}>
            {t("common.cancel")}
          </Button>
          <Button onClick={submit} disabled={mutation.isPending}>
            {mutation.isPending ? t("adminCertificates.issuing") : t("adminCertificates.submit")}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}

/* ── Detail + transfer ────────────────────────────────────────────────────── */

function CertificateDetailDialog({ id, onClose }: { id: string | null; onClose: () => void }) {
  const qc = useQueryClient();
  const [transferOpen, setTransferOpen] = useState(false);
  const [reason, setReason] = useState("");
  const [nextStatus, setNextStatus] = useState<CertificateStatus>("active");

  const { data: certificate, isLoading } = useQuery({
    queryKey: ["admin", "certificates", "detail", id],
    queryFn: () => adminCertificatesApi.get(id as string),
    enabled: !!id,
  });

  const statusMutation = useMutation({
    mutationFn: () =>
      adminCertificatesApi.changeStatus(id as string, { status: nextStatus, reason }),
    onSuccess: () => {
      toast.success(t("adminCertificates.statusSuccess"));
      qc.invalidateQueries({ queryKey: ["admin", "certificates"] });
      setReason("");
    },
    onError: () => toast.error(t("adminCertificates.transferError")),
  });

  return (
    <Dialog open={!!id} onOpenChange={(v) => !v && onClose()}>
      <DialogContent className="max-h-[90vh] overflow-y-auto sm:max-w-2xl">
        <DialogHeader>
          <DialogTitle>{t("adminCertificates.detail")}</DialogTitle>
          <DialogDescription>{certificate?.certificateNumber ?? ""}</DialogDescription>
        </DialogHeader>

        {isLoading || !certificate ? (
          <Spinner className="py-10" />
        ) : (
          <div className="space-y-5">
            <div className="flex flex-wrap items-center gap-2">
              <StatusBadge status={certificate.status} />
              <span className="rounded-full bg-secondary px-2.5 py-0.5 text-xs font-semibold">
                {certificate.type === "assignment"
                  ? t("certificates.assignment")
                  : t("certificates.ownership")}
              </span>
              <span className="text-xs text-muted-foreground">
                {fmtDate(certificate.issuedAt ?? certificate.createdAt)}
              </span>
            </div>

            <dl className="grid gap-3 text-sm sm:grid-cols-2">
              <Detail label={t("certificates.asset")} value={certificate.holding.land.titleEn} />
              <Detail
                label={t("certificates.location")}
                value={`${certificate.holding.land.city}, ${certificate.holding.land.country}`}
              />
              <Detail
                label={t("certificates.sakOwned")}
                value={`${fmtNum(certificate.holding.sakOwned, 2)} SAK`}
              />
              <Detail
                label={t("certificates.purchaseDate")}
                value={fmtDate(certificate.holding.purchaseDate)}
              />
              <Detail
                label={t("certificates.maturityDate")}
                value={fmtDate(certificate.holding.maturityDate)}
              />
              <Detail label={t("adminCertificates.mime")} value={certificate.mimeType ?? "—"} />
              <Detail
                label={t("adminCertificates.size")}
                value={
                  certificate.sizeBytes ? `${(certificate.sizeBytes / 1024).toFixed(1)} KB` : "—"
                }
              />
              <Detail
                label={t("adminCertificates.sha256")}
                value={certificate.sha256 ?? "—"}
                mono
              />
            </dl>

            {certificate.notes && (
              <div>
                <p className="text-xs font-semibold text-muted-foreground">
                  {t("adminCertificates.notes")}
                </p>
                <p className="mt-1 whitespace-pre-wrap text-sm">{certificate.notes}</p>
              </div>
            )}

            {certificate.transfer && (
              <div className="rounded-lg border border-border/60 bg-secondary/30 p-4 text-sm">
                <p className="mb-2 font-semibold text-foreground">
                  {t("adminCertificates.transferHistory")}
                </p>
                <div className="grid gap-2 sm:grid-cols-2">
                  <Detail
                    label={t("adminCertificates.transferredQuantity")}
                    value={`${fmtNum(certificate.transfer.transferredQuantity, 2)} SAK`}
                  />
                  <Detail
                    label={t("adminCertificates.remainingQuantity")}
                    value={`${fmtNum(certificate.transfer.remainingQuantity, 2)} SAK`}
                  />
                  <Detail
                    label={t("certificates.status")}
                    value={
                      certificate.transfer.transferType === "full"
                        ? t("adminCertificates.full")
                        : t("adminCertificates.partial")
                    }
                  />
                  <Detail
                    label={t("adminCertificates.date")}
                    value={fmtDate(certificate.transfer.transferDate)}
                  />
                </div>
              </div>
            )}

            <div className="flex flex-wrap gap-2">
              <Button
                variant="outline"
                className="gap-2"
                onClick={() =>
                  openCertificateDocument(
                    () => adminCertificatesApi.preview(certificate.id),
                    `${certificate.certificateNumber ?? certificate.id}.pdf`,
                  ).catch(() => toast.error(t("adminCertificates.openFailed")))
                }
              >
                <Eye className="h-4 w-4" />
                {t("adminCertificates.preview")}
              </Button>
              <Button
                variant="outline"
                className="gap-2"
                onClick={() =>
                  openCertificateDocument(
                    () => adminCertificatesApi.download(certificate.id),
                    `${certificate.certificateNumber ?? certificate.id}.pdf`,
                  ).catch(() => toast.error(t("adminCertificates.openFailed")))
                }
              >
                <Download className="h-4 w-4" />
                {t("adminCertificates.download")}
              </Button>
              {certificate.type === "ownership" && certificate.status === "active" && (
                <Button className="gap-2" onClick={() => setTransferOpen(true)}>
                  <ArrowLeftRight className="h-4 w-4" />
                  {t("adminCertificates.transfer")}
                </Button>
              )}
            </div>

            <div className="rounded-lg border border-border/60 p-4">
              <p className="mb-2 flex items-center gap-2 text-sm font-semibold">
                <RefreshCw className="h-4 w-4 text-gold" />
                {t("adminCertificates.changeStatus")}
              </p>
              <div className="flex flex-col gap-2 sm:flex-row">
                <select
                  value={nextStatus}
                  onChange={(e) => setNextStatus(e.target.value as CertificateStatus)}
                  className="h-10 rounded-md border border-input bg-background px-3 text-sm"
                >
                  {STATUS_OPTIONS.map((s) => (
                    <option key={s} value={s}>
                      {t(`adminCertificates.status${s.charAt(0).toUpperCase()}${s.slice(1)}`)}
                    </option>
                  ))}
                </select>
                <Input
                  value={reason}
                  onChange={(e) => setReason(e.target.value)}
                  placeholder={t("adminCertificates.reason")}
                  className="flex-1"
                />
                <Button
                  onClick={() => statusMutation.mutate()}
                  disabled={statusMutation.isPending || reason.trim().length < 3}
                >
                  {t("common.save")}
                </Button>
              </div>
            </div>
          </div>
        )}

        <DialogFooter>
          <Button variant="ghost" onClick={onClose}>
            {t("adminCertificates.close")}
          </Button>
        </DialogFooter>
      </DialogContent>

      {certificate && (
        <TransferDialog
          certificate={certificate}
          open={transferOpen}
          onClose={() => setTransferOpen(false)}
        />
      )}
    </Dialog>
  );
}

function Detail({ label, value, mono }: { label: string; value: string; mono?: boolean }) {
  return (
    <div>
      <dt className="text-xs font-semibold text-muted-foreground">{label}</dt>
      <dd className={`mt-0.5 break-words ${mono ? "font-mono text-xs" : ""}`}>{value}</dd>
    </div>
  );
}

function TransferDialog({
  certificate,
  open,
  onClose,
}: {
  certificate: Certificate;
  open: boolean;
  onClose: () => void;
}) {
  const qc = useQueryClient();
  const [recipient, setRecipient] = useState<RecipientInvestor | null>(null);
  const [search, setSearch] = useState("");
  const [transferType, setTransferType] = useState<"full" | "partial">("full");
  const [quantity, setQuantity] = useState("");
  const [transferDate, setTransferDate] = useState("");
  const [reference, setReference] = useState("");
  const [notes, setNotes] = useState("");
  const [assignmentNumber, setAssignmentNumber] = useState("");
  const [file, setFile] = useState<File | null>(null);
  const [idempotencyKey] = useState(() =>
    typeof crypto !== "undefined" && crypto.randomUUID
      ? crypto.randomUUID()
      : `${Date.now()}-${Math.random().toString(36).slice(2)}`,
  );

  const available = certificate.holding.sakOwned;

  const { data: recipients } = useQuery({
    queryKey: ["admin", "certificates", "recipients", search],
    queryFn: () => adminCertificatesApi.recipients(search || undefined),
    enabled: open && search.trim().length >= 2,
  });

  const mutation = useMutation({
    mutationFn: () =>
      adminCertificatesApi.transfer(certificate.id, {
        newOwnerId: recipient!.id,
        transferType,
        quantity: transferType === "partial" ? Number(quantity) : undefined,
        transferDate: transferDate || undefined,
        reference: reference || undefined,
        notes: notes || undefined,
        assignmentNumber: assignmentNumber || undefined,
        idempotencyKey,
        file: file as File,
      }),
    onSuccess: () => {
      toast.success(t("adminCertificates.transferSuccess"));
      qc.invalidateQueries({ queryKey: ["admin", "certificates"] });
      onClose();
    },
    onError: () => toast.error(t("adminCertificates.transferError")),
  });

  function submit() {
    if (!recipient || !file) {
      toast.error(t("adminCertificates.required"));
      return;
    }
    if (transferType === "partial") {
      const q = Number(quantity);
      if (!Number.isFinite(q) || q <= 0 || q >= available) {
        toast.error(t("adminCertificates.required"));
        return;
      }
    }
    mutation.mutate();
  }

  return (
    <Dialog open={open} onOpenChange={(v) => !v && onClose()}>
      <DialogContent className="max-h-[90vh] overflow-y-auto sm:max-w-lg">
        <DialogHeader>
          <DialogTitle>{t("adminCertificates.transferTitle")}</DialogTitle>
          <DialogDescription>{t("adminCertificates.transferHint")}</DialogDescription>
        </DialogHeader>

        <div className="space-y-4">
          <p className="rounded-md border border-border/60 bg-secondary/40 px-3 py-2 text-sm">
            {t("adminCertificates.available", { v: fmtNum(available, 2) })}
          </p>

          <div>
            <Label>{t("adminCertificates.recipient")}</Label>
            <Input
              value={search}
              onChange={(e) => {
                setSearch(e.target.value);
                setRecipient(null);
              }}
              placeholder={t("adminCertificates.searchRecipient")}
              className="mt-1"
            />
            {recipient ? (
              <p className="mt-2 rounded-md border border-gold/40 bg-gold/10 px-3 py-2 text-sm">
                {recipient.firstName} {recipient.lastName} · {recipient.email}
              </p>
            ) : search.trim().length >= 2 && recipients?.length ? (
              <ul className="mt-2 max-h-40 divide-y divide-border/50 overflow-y-auto rounded-md border border-border/60">
                {recipients.map((r) => (
                  <li key={r.id}>
                    <button
                      type="button"
                      onClick={() => setRecipient(r)}
                      className="w-full px-3 py-2 text-start text-sm hover:bg-secondary"
                    >
                      <span className="font-semibold">
                        {r.firstName} {r.lastName}
                      </span>
                      <span className="ms-2 text-xs text-muted-foreground">{r.email}</span>
                    </button>
                  </li>
                ))}
              </ul>
            ) : null}
          </div>

          <div>
            <Label>{t("adminCertificates.transferType")}</Label>
            <div className="mt-1 flex gap-2">
              <button
                type="button"
                onClick={() => setTransferType("full")}
                className={`flex-1 rounded-md border px-3 py-2 text-sm font-semibold ${
                  transferType === "full"
                    ? "border-gold bg-gold/15 text-gold"
                    : "border-border text-muted-foreground"
                }`}
              >
                {t("adminCertificates.fullTransfer")}
              </button>
              <button
                type="button"
                onClick={() => setTransferType("partial")}
                className={`flex-1 rounded-md border px-3 py-2 text-sm font-semibold ${
                  transferType === "partial"
                    ? "border-gold bg-gold/15 text-gold"
                    : "border-border text-muted-foreground"
                }`}
              >
                {t("adminCertificates.partialTransfer")}
              </button>
            </div>
            {transferType === "full" && (
              <p className="mt-2 text-xs text-warning">
                {t("adminCertificates.fullTransferWarning")}
              </p>
            )}
          </div>

          {transferType === "partial" && (
            <div>
              <Label>{t("adminCertificates.quantity")}</Label>
              <Input
                type="number"
                min="0"
                step="0.0001"
                max={available}
                value={quantity}
                onChange={(e) => setQuantity(e.target.value)}
                className="mt-1"
              />
            </div>
          )}

          <div className="grid gap-3 sm:grid-cols-2">
            <div>
              <Label>{t("adminCertificates.transferDate")}</Label>
              <Input
                type="date"
                value={transferDate}
                onChange={(e) => setTransferDate(e.target.value)}
                className="mt-1"
              />
            </div>
            <div>
              <Label>{t("adminCertificates.assignmentNumber")}</Label>
              <Input
                value={assignmentNumber}
                onChange={(e) => setAssignmentNumber(e.target.value)}
                className="mt-1"
              />
            </div>
          </div>

          <div>
            <Label>{t("adminCertificates.reference")}</Label>
            <Input
              value={reference}
              onChange={(e) => setReference(e.target.value)}
              className="mt-1"
            />
          </div>

          <div>
            <Label>{t("adminCertificates.notes")}</Label>
            <Textarea
              value={notes}
              onChange={(e) => setNotes(e.target.value)}
              rows={2}
              className="mt-1"
            />
          </div>

          <div>
            <Label>{t("adminCertificates.assignmentFile")}</Label>
            <Input
              type="file"
              accept=".pdf,.png,.jpg,.jpeg,.webp,application/pdf,image/png,image/jpeg,image/webp"
              onChange={(e) => setFile(e.target.files?.[0] ?? null)}
              className="mt-1"
            />
            <p className="mt-1 text-xs text-muted-foreground">
              {t("adminCertificates.assignmentFileHint")}
            </p>
          </div>
        </div>

        <DialogFooter>
          <Button variant="ghost" onClick={onClose}>
            {t("common.cancel")}
          </Button>
          <Button onClick={submit} disabled={mutation.isPending}>
            {mutation.isPending
              ? t("adminCertificates.transferring")
              : t("adminCertificates.transferSubmit")}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
