import { createFileRoute } from "@tanstack/react-router";
import { useState } from "react";
import { useQuery } from "@tanstack/react-query";
import { toast } from "sonner";
import { Award, Download, Eye, FileCheck2, ArrowLeftRight, MapPin } from "lucide-react";
import { PortalShell } from "@/components/PortalShell";
import {
  EmptyState,
  Pagination,
  Spinner,
  StatsCard,
  StatusBadge,
} from "@/components/shared/ui-kit";
import { Button } from "@/components/ui/button";
import { certificatesApi, openCertificateDocument, type Certificate } from "@/api/certificates.api";
import { fmtDate, fmtNum } from "@/lib/format";
import { t } from "@/i18n";

export const Route = createFileRoute("/_authenticated/certificates")({
  component: CertificatesPage,
});

function CertificatesPage() {
  const [page, setPage] = useState(1);
  const [status, setStatus] = useState("");
  const [type, setType] = useState("");

  const { data, isLoading, isError } = useQuery({
    queryKey: ["certificates", { page, status, type }],
    queryFn: () =>
      certificatesApi.list({
        page,
        limit: 12,
        status: status || undefined,
        type: type || undefined,
      }),
  });

  const { data: total } = useQuery({
    queryKey: ["certificates", "count"],
    queryFn: () => certificatesApi.count(),
  });

  const rows = data?.rows ?? [];
  const activeCount = rows.filter((c) => c.status === "active").length;
  const transferredCount = rows.filter((c) => c.status === "transferred").length;

  return (
    <PortalShell title={t("certificates.title")}>
      <div className="mb-6">
        <h2 className="flex items-center gap-2 text-xl font-bold text-foreground">
          <Award className="h-5 w-5 text-gold" />
          {t("certificates.title")}
        </h2>
        <p className="mt-1 max-w-2xl text-sm text-muted-foreground">{t("certificates.subtitle")}</p>
      </div>

      <div className="grid gap-4 sm:grid-cols-3">
        <StatsCard
          title={t("certificates.title")}
          value={total !== undefined ? fmtNum(total) : "…"}
          icon={FileCheck2}
          variant="gold"
        />
        <StatsCard
          title={t("status.active")}
          value={fmtNum(activeCount)}
          icon={Award}
          variant="success"
        />
        <StatsCard
          title={t("status.transferred")}
          value={fmtNum(transferredCount)}
          icon={ArrowLeftRight}
          variant="info"
        />
      </div>

      <div className="mt-6 flex flex-col gap-3 sm:flex-row">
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
          <option value="active">{t("status.active")}</option>
          <option value="transferred">{t("status.transferred")}</option>
          <option value="superseded">{t("status.superseded")}</option>
          <option value="revoked">{t("status.revoked")}</option>
          <option value="archived">{t("status.archived")}</option>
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

      <div className="mt-5">
        {isLoading ? (
          <Spinner className="py-16" />
        ) : isError ? (
          <EmptyState title={t("certificates.error")} />
        ) : rows.length === 0 ? (
          <EmptyState
            icon={Award}
            title={t("certificates.empty")}
            description={t("certificates.emptyHint")}
          />
        ) : (
          <div className="grid gap-4 md:grid-cols-2">
            {rows.map((certificate) => (
              <CertificateCard key={certificate.id} certificate={certificate} />
            ))}
          </div>
        )}

        {data && data.total > 12 && (
          <Pagination
            page={page}
            totalPages={Math.max(1, Math.ceil(data.total / data.limit))}
            total={data.total}
            onPage={setPage}
          />
        )}
      </div>
    </PortalShell>
  );
}

function CertificateCard({ certificate }: { certificate: Certificate }) {
  const isTransferred = certificate.status === "transferred";
  const canDownload = certificate.canDownload && !isTransferred;

  return (
    <article className="card-luxe overflow-hidden">
      <div className="flex items-start justify-between gap-3 border-b border-border/60 bg-secondary/30 px-5 py-4">
        <div className="min-w-0">
          <p className="truncate font-mono text-xs text-muted-foreground">
            {certificate.certificateNumber ?? certificate.id}
          </p>
          <p className="mt-1 truncate text-base font-bold text-foreground">
            {certificate.holding.land.titleEn}
          </p>
          <p className="mt-1 flex items-center gap-1 text-xs text-muted-foreground">
            <MapPin className="h-3.5 w-3.5" />
            {certificate.holding.land.city}, {certificate.holding.land.country}
          </p>
        </div>
        <div className="flex shrink-0 flex-col items-end gap-1">
          <StatusBadge status={certificate.status} />
          <span className="rounded-full bg-secondary px-2 py-0.5 text-[11px] font-semibold text-muted-foreground">
            {certificate.type === "assignment"
              ? t("certificates.assignment")
              : t("certificates.ownership")}
          </span>
        </div>
      </div>

      <div className="grid grid-cols-2 gap-3 px-5 py-4 text-sm">
        <div>
          <p className="text-xs font-semibold text-muted-foreground">
            {t("certificates.sakOwned")}
          </p>
          <p className="num mt-0.5 font-bold">{fmtNum(certificate.holding.sakOwned, 2)} SAK</p>
        </div>
        <div>
          <p className="text-xs font-semibold text-muted-foreground">
            {t("certificates.issuedAt")}
          </p>
          <p className="mt-0.5">{fmtDate(certificate.issuedAt ?? certificate.createdAt)}</p>
        </div>
        <div>
          <p className="text-xs font-semibold text-muted-foreground">
            {t("certificates.purchaseDate")}
          </p>
          <p className="mt-0.5">{fmtDate(certificate.holding.purchaseDate)}</p>
        </div>
        <div>
          <p className="text-xs font-semibold text-muted-foreground">
            {t("certificates.maturityDate")}
          </p>
          <p className="mt-0.5">{fmtDate(certificate.holding.maturityDate)}</p>
        </div>
      </div>

      {isTransferred ? (
        <div className="mx-5 mb-4 rounded-lg border border-info/40 bg-info/10 px-3 py-2 text-xs font-semibold text-info">
          {t("certificates.transferredNotice")}
          {certificate.transfer ? (
            <span className="mt-1 block font-normal">
              {t("adminCertificates.transferredQuantity")}:{" "}
              {fmtNum(certificate.transfer.transferredQuantity, 2)} SAK ·{" "}
              {fmtDate(certificate.transfer.transferDate)}
            </span>
          ) : null}
        </div>
      ) : null}

      {certificate.transfer && certificate.status === "active" ? (
        <div className="mx-5 mb-4 rounded-lg border border-border/60 bg-secondary/30 px-3 py-2 text-xs text-muted-foreground">
          {t("certificates.remainingOwnership")}:{" "}
          <span className="num font-semibold text-foreground">
            {fmtNum(certificate.transfer.remainingQuantity, 2)} SAK
          </span>
        </div>
      ) : null}

      <div className="flex gap-2 px-5 pb-5">
        <Button
          variant="outline"
          size="sm"
          className="gap-2"
          disabled={!canDownload}
          onClick={() =>
            openCertificateDocument(
              () => certificatesApi.preview(certificate.id),
              `${certificate.certificateNumber ?? certificate.id}.pdf`,
            ).catch(() => toast.error(t("certificates.openFailed")))
          }
        >
          <Eye className="h-4 w-4" />
          {t("certificates.preview")}
        </Button>
        <Button
          size="sm"
          className="gap-2"
          disabled={!canDownload}
          onClick={() =>
            openCertificateDocument(
              () => certificatesApi.download(certificate.id),
              `${certificate.certificateNumber ?? certificate.id}.pdf`,
            ).catch(() => toast.error(t("certificates.openFailed")))
          }
        >
          <Download className="h-4 w-4" />
          {t("certificates.download")}
        </Button>
      </div>
    </article>
  );
}
