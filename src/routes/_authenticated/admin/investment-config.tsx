import { createFileRoute, Link } from "@tanstack/react-router";
import { useQuery } from "@tanstack/react-query";
import { useState } from "react";
import { Coins, Search, Settings2 } from "lucide-react";
import { PortalShell } from "@/components/PortalShell";
import { EmptyState, Spinner, StatusBadge } from "@/components/shared/ui-kit";
import { adminListLands, type AdminLandItem } from "@/lib/admin.functions";
import { t } from "@/i18n";
import { fmtNum } from "@/lib/format";

export const Route = createFileRoute("/_authenticated/admin/investment-config")({
  component: AdminInvestmentConfigPage,
});

const inputClass =
  "w-full rounded-xl border border-input bg-background px-3 py-2.5 text-sm text-foreground outline-none focus:border-gold";

function AdminInvestmentConfigPage() {
  const [search, setSearch] = useState("");

  const { data, isLoading } = useQuery({
    queryKey: ["admin-investment-config"],
    queryFn: () => adminListLands({ limit: 200 }),
  });

  const lands = (data?.data ?? []).filter((land) => {
    const needle = search.trim().toLowerCase();
    if (!needle) return true;
    return (
      land.title_ar.includes(search.trim()) ||
      land.title_en.toLowerCase().includes(needle) ||
      land.asset_type.toLowerCase().includes(needle)
    );
  });

  return (
    <PortalShell title={t("assetBuilder.investmentConfig")}>
      <div className="mb-6 flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div className="relative max-w-sm">
          <Search className="absolute inset-y-0 start-3 my-auto h-4 w-4 text-muted-foreground" />
          <input
            value={search}
            onChange={(event) => setSearch(event.target.value)}
            placeholder={t("assetBuilder.searchPlaceholder")}
            className={`${inputClass} ps-9`}
          />
        </div>
        <p className="text-xs text-muted-foreground">{t("assetBuilder.sakOnlyNotice")}</p>
      </div>

      {isLoading ? (
        <Spinner />
      ) : !lands.length ? (
        <EmptyState
          icon={Coins}
          title={t("assetBuilder.noAssets")}
          description={t("assetBuilder.noAssetsHint")}
        />
      ) : (
        <div className="card-luxe overflow-x-auto !p-0">
          <table className="w-full min-w-[900px] text-sm">
            <thead>
              <tr className="border-b border-border text-xs text-muted-foreground">
                <th className="px-4 py-3.5 text-start font-semibold">{t("assetBuilder.name")}</th>
                <th className="px-4 py-3.5 text-start font-semibold">{t("assetBuilder.type")}</th>
                <th className="px-4 py-3.5 text-start font-semibold">
                  {t("assetBuilder.unitPriceSak")}
                </th>
                <th className="px-4 py-3.5 text-start font-semibold">
                  {t("assetBuilder.unitCount")}
                </th>
                <th className="px-4 py-3.5 text-start font-semibold">
                  {t("assetBuilder.availableUnits")}
                </th>
                <th className="px-4 py-3.5 text-start font-semibold">{t("assetBuilder.status")}</th>
                <th className="px-4 py-3.5 text-start font-semibold">
                  {t("assetBuilder.actions")}
                </th>
              </tr>
            </thead>
            <tbody>
              {lands.map((land: AdminLandItem) => (
                <tr key={land.id} className="border-b border-border/50 hover:bg-secondary/40">
                  <td className="px-4 py-3.5 font-semibold text-foreground">{land.title_ar}</td>
                  <td className="px-4 py-3.5 text-muted-foreground" dir="ltr">
                    {land.asset_type}
                  </td>
                  <td className="num px-4 py-3.5 font-semibold text-gold">
                    {fmtNum(Number(land.unit_price_sak ?? 1))}
                  </td>
                  <td className="num px-4 py-3.5">{fmtNum(Number(land.unit_count ?? 0))}</td>
                  <td className="num px-4 py-3.5">{fmtNum(Number(land.available_units ?? 0))}</td>
                  <td className="px-4 py-3.5">
                    <StatusBadge status={land.investment_status ?? land.status} />
                  </td>
                  <td className="px-4 py-3.5">
                    <Link
                      to="/admin/lands"
                      search={{ assetId: land.id, step: 6 }}
                      className="flex items-center gap-1 text-xs font-bold text-gold hover:underline"
                    >
                      <Settings2 className="h-3.5 w-3.5" />
                      {t("assetBuilder.edit")}
                    </Link>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </PortalShell>
  );
}
