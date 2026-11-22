import { createFileRoute, useNavigate } from "@tanstack/react-router";
import { z } from "zod";
import { PortalShell } from "@/components/PortalShell";
import { AssetTypesPanel } from "@/components/admin/assets/AssetTypesPanel";
import { t } from "@/i18n";

const searchSchema = z.object({ q: z.string().optional() });

export const Route = createFileRoute("/_authenticated/admin/asset-types")({
  validateSearch: searchSchema,
  component: AdminAssetTypesPage,
});

/**
 * Legacy bookmark route. Asset types are now managed from /admin/lands?tab=types,
 * but the old URL stays live and delegates to the same shared panel.
 */
function AdminAssetTypesPage() {
  const { q } = Route.useSearch();
  const navigate = useNavigate();

  return (
    <PortalShell title={t("navigation.assetManagement")}>
      <AssetTypesPanel
        initialQuery={q}
        onOpenFields={(typeId) => navigate({ to: "/admin/custom-fields", search: { typeId } })}
      />
    </PortalShell>
  );
}
