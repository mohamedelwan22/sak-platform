import { createFileRoute, useNavigate } from "@tanstack/react-router";
import { z } from "zod";
import { PortalShell } from "@/components/PortalShell";
import { CustomFieldsPanel } from "@/components/admin/assets/CustomFieldsPanel";
import { t } from "@/i18n";

const searchSchema = z.object({ typeId: z.string().optional() });

export const Route = createFileRoute("/_authenticated/admin/custom-fields")({
  validateSearch: searchSchema,
  component: AdminCustomFieldsPage,
});

/**
 * Legacy bookmark route. Custom fields are now managed from
 * /admin/lands?tab=fields, but the old URL stays live and delegates to the
 * same shared panel.
 */
function AdminCustomFieldsPage() {
  const { typeId } = Route.useSearch();
  const navigate = useNavigate();

  return (
    <PortalShell title={t("navigation.assetManagement")}>
      <CustomFieldsPanel
        selectedTypeId={typeId}
        onSelectedTypeIdChange={(slug) =>
          navigate({ to: "/admin/custom-fields", search: { typeId: slug } })
        }
      />
    </PortalShell>
  );
}
