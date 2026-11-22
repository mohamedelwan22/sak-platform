import { useState } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { toast } from "sonner";
import { Archive, ArrowLeftRight, Pencil, Plus, SlidersHorizontal } from "lucide-react";
import { EmptyState, Spinner, StatusBadge } from "@/components/shared/ui-kit";
import {
  adminArchiveAssetType,
  adminCreateAssetType,
  adminListAssetTypes,
  adminSetAssetTypeActive,
  adminUpdateAssetType,
  type AssetTypeDetail,
  type AssetTypeFormValue,
} from "@/lib/admin.functions";
import { translateAssetBuilderError } from "@/lib/asset-builder-errors";
import { selectLocalizedLabel } from "@/lib/asset-builder";
import { getLanguage, t } from "@/i18n";

const inputClass =
  "w-full rounded-xl border border-input bg-background px-3 py-2.5 text-sm text-foreground outline-none focus:border-gold";

const SLUG_PATTERN = /^[a-z0-9]+(?:-[a-z0-9]+)*$/;
const RESERVED_SLUGS = new Set([
  "admin",
  "api",
  "assets",
  "auth",
  "cms",
  "health",
  "media",
  "public",
  "system",
  "uploads",
  "user",
  "users",
  "wallet",
]);

const emptyType: AssetTypeFormValue = {
  slug: "",
  nameEn: "",
  nameAr: "",
  descriptionEn: "",
  descriptionAr: "",
  sortOrder: 0,
};

function toAssetTypeForm(type: AssetTypeDetail): AssetTypeFormValue & { id: string } {
  return {
    id: type.id,
    slug: type.slug,
    nameEn: type.nameEn,
    nameAr: type.nameAr,
    descriptionEn: type.descriptionEn ?? "",
    descriptionAr: type.descriptionAr ?? "",
    sortOrder: type.sortOrder,
  };
}

export function AssetTypesPanel({
  initialQuery = "",
  onOpenFields,
}: {
  initialQuery?: string;
  onOpenFields?: (typeId: string) => void;
}) {
  const queryClient = useQueryClient();
  const [form, setForm] = useState<(AssetTypeFormValue & { id?: string }) | null>(null);
  const [filter, setFilter] = useState(initialQuery);

  const { data: types, isLoading } = useQuery({
    queryKey: ["admin-asset-types"],
    queryFn: () => adminListAssetTypes({ limit: 100 }),
  });

  const invalidate = () => {
    queryClient.invalidateQueries({ queryKey: ["admin-asset-types"] });
    queryClient.invalidateQueries({ queryKey: ["admin-lands"] });
  };

  const save = useMutation({
    mutationFn: (value: AssetTypeFormValue & { id?: string }) =>
      value.id
        ? adminUpdateAssetType(value.id, {
            nameEn: value.nameEn,
            nameAr: value.nameAr,
            descriptionEn: value.descriptionEn,
            descriptionAr: value.descriptionAr,
            sortOrder: value.sortOrder,
          })
        : adminCreateAssetType(value),
    onSuccess: () => {
      toast.success(t("assetBuilder.saved"));
      setForm(null);
      invalidate();
    },
    onError: (error: unknown) => toast.error(translateAssetBuilderError(error)),
  });

  const setActive = useMutation({
    mutationFn: ({ id, isActive }: { id: string; isActive: boolean }) =>
      adminSetAssetTypeActive(id, isActive),
    onSuccess: () => {
      toast.success(t("assetBuilder.statusUpdated"));
      invalidate();
    },
    onError: (error: unknown) => toast.error(translateAssetBuilderError(error)),
  });

  const archive = useMutation({
    mutationFn: (id: string) => adminArchiveAssetType(id),
    onSuccess: () => {
      toast.success(t("assetBuilder.archived"));
      invalidate();
    },
    onError: (error: unknown) => toast.error(translateAssetBuilderError(error)),
  });

  const visible = (types ?? []).filter((type) => {
    const needle = filter.trim().toLowerCase();
    if (!needle) return true;
    return (
      type.slug.toLowerCase().includes(needle) ||
      type.nameEn.toLowerCase().includes(needle) ||
      type.nameAr.includes(filter.trim())
    );
  });

  const locale = getLanguage();

  return (
    <div>
      <div className="mb-6 flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <input
          value={filter}
          onChange={(event) => setFilter(event.target.value)}
          placeholder={t("assetBuilder.searchPlaceholder")}
          className={`${inputClass} max-w-xs`}
        />
        <button
          onClick={() => setForm({ ...emptyType })}
          className="bg-gold-gradient shadow-gold rounded-lg px-5 py-2.5 text-sm font-bold text-primary-foreground"
        >
          <Plus className="me-1 inline h-4 w-4" />
          {t("assetBuilder.createType")}
        </button>
      </div>

      {form && (
        <AssetTypeForm
          value={form}
          types={types ?? []}
          onChange={setForm}
          onCancel={() => setForm(null)}
          onSave={() => save.mutate(form)}
          isSaving={save.isPending}
        />
      )}

      {isLoading ? (
        <Spinner />
      ) : !visible.length ? (
        <EmptyState
          icon={SlidersHorizontal}
          title={t("assetBuilder.noTypes")}
          description={t("assetBuilder.noTypesHint")}
        />
      ) : (
        <div className="card-luxe overflow-x-auto !p-0">
          <table className="w-full min-w-[900px] text-sm">
            <thead>
              <tr className="border-b border-border text-xs text-muted-foreground">
                <th className="px-4 py-3.5 text-start font-semibold">{t("assetBuilder.name")}</th>
                <th className="px-4 py-3.5 text-start font-semibold">{t("assetBuilder.slug")}</th>
                <th className="px-4 py-3.5 text-start font-semibold">{t("assetBuilder.status")}</th>
                <th className="px-4 py-3.5 text-start font-semibold">{t("assetBuilder.fields")}</th>
                <th className="px-4 py-3.5 text-start font-semibold">{t("assetBuilder.assets")}</th>
                <th className="px-4 py-3.5 text-start font-semibold">{t("assetBuilder.order")}</th>
                <th className="px-4 py-3.5 text-start font-semibold">
                  {t("assetBuilder.actions")}
                </th>
              </tr>
            </thead>
            <tbody>
              {visible.map((type: AssetTypeDetail) => (
                <tr key={type.id} className="border-b border-border/50 hover:bg-secondary/40">
                  <td className="px-4 py-3.5">
                    <p className="font-semibold text-foreground">
                      {selectLocalizedLabel(
                        locale,
                        type.nameEn,
                        type.nameAr,
                        t("assetBuilder.untitledType"),
                      )}
                    </p>
                    {type.isSystem && (
                      <span className="text-[10px] text-muted-foreground">
                        {t("assetBuilder.systemProtected")}
                      </span>
                    )}
                  </td>
                  <td className="px-4 py-3.5 text-muted-foreground" dir="ltr">
                    {type.slug}
                  </td>
                  <td className="px-4 py-3.5">
                    <StatusBadge
                      status={type.isArchived ? "closed" : type.isActive ? "active" : "draft"}
                    />
                  </td>
                  <td className="num px-4 py-3.5">{type.fields?.length ?? 0}</td>
                  <td className="num px-4 py-3.5">{type.assetCount ?? 0}</td>
                  <td className="num px-4 py-3.5">{type.sortOrder}</td>
                  <td className="px-4 py-3.5">
                    <div className="flex flex-wrap gap-2">
                      <button
                        onClick={() => onOpenFields?.(type.slug)}
                        className="flex items-center gap-1 text-xs font-bold text-gold hover:underline"
                      >
                        <SlidersHorizontal className="h-3.5 w-3.5" />
                        {t("assetBuilder.fields")}
                      </button>
                      <button
                        onClick={() => setForm(toAssetTypeForm(type))}
                        className="flex items-center gap-1 text-xs font-bold text-foreground hover:underline"
                      >
                        <Pencil className="h-3.5 w-3.5" />
                        {t("assetBuilder.edit")}
                      </button>
                      <button
                        disabled={setActive.isPending}
                        onClick={() => setActive.mutate({ id: type.id, isActive: !type.isActive })}
                        className="flex items-center gap-1 text-xs font-bold text-muted-foreground hover:underline disabled:opacity-40"
                      >
                        <ArrowLeftRight className="h-3.5 w-3.5" />
                        {type.isActive ? t("assetBuilder.deactivate") : t("assetBuilder.activate")}
                      </button>
                      <button
                        disabled={type.isSystem || archive.isPending}
                        onClick={() => {
                          if (confirm(t("assetBuilder.confirmArchive"))) archive.mutate(type.id);
                        }}
                        className="flex items-center gap-1 text-xs font-bold text-destructive hover:underline disabled:opacity-40"
                      >
                        <Archive className="h-3.5 w-3.5" />
                        {t("assetBuilder.archive")}
                      </button>
                    </div>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </div>
  );
}

function AssetTypeForm({
  value,
  types,
  onChange,
  onCancel,
  onSave,
  isSaving,
}: {
  value: AssetTypeFormValue & { id?: string };
  types: AssetTypeDetail[];
  onChange: (value: AssetTypeFormValue & { id?: string }) => void;
  onCancel: () => void;
  onSave: () => void;
  isSaving: boolean;
}) {
  const patch = (next: Partial<AssetTypeFormValue>) => onChange({ ...value, ...next });
  const slugError = value.id
    ? null
    : value.slug.length > 50 || !SLUG_PATTERN.test(value.slug)
      ? t("assetBuilder.invalidSlug")
      : RESERVED_SLUGS.has(value.slug)
        ? t("assetBuilder.reservedSlug")
        : types.some((type) => type.slug === value.slug)
          ? t("assetBuilder.duplicateSlug")
          : null;

  return (
    <div className="card-luxe gold-ring mb-6 p-5">
      <h2 className="mb-4 font-bold text-foreground">
        {value.id ? t("assetBuilder.editType") : t("assetBuilder.createType")}
      </h2>
      <div className="grid gap-4 md:grid-cols-2">
        <div>
          <label className="mb-1.5 block text-xs font-bold text-foreground">
            {t("assetBuilder.slug")}
          </label>
          <input
            dir="ltr"
            value={value.slug}
            disabled={!!value.id}
            onChange={(event) => patch({ slug: event.target.value.toLowerCase() })}
            className={inputClass}
          />
          <p
            className={`mt-1 text-[11px] ${slugError ? "text-destructive" : "text-muted-foreground"}`}
          >
            {slugError ?? t("assetBuilder.slugHint")}
          </p>
        </div>
        <div>
          <label className="mb-1.5 block text-xs font-bold text-foreground">
            {t("assetBuilder.order")}
          </label>
          <input
            type="number"
            value={value.sortOrder}
            onChange={(event) => patch({ sortOrder: Number(event.target.value) })}
            className={`num ${inputClass}`}
          />
        </div>
        <div>
          <label className="mb-1.5 block text-xs font-bold text-foreground">
            {t("assetBuilder.nameEn")}
          </label>
          <input
            dir="ltr"
            value={value.nameEn}
            onChange={(e) => patch({ nameEn: e.target.value })}
            className={inputClass}
          />
        </div>
        <div>
          <label className="mb-1.5 block text-xs font-bold text-foreground">
            {t("assetBuilder.nameAr")}
          </label>
          <input
            value={value.nameAr}
            onChange={(e) => patch({ nameAr: e.target.value })}
            className={inputClass}
          />
        </div>
        <div>
          <label className="mb-1.5 block text-xs font-bold text-foreground">
            {t("assetBuilder.helpTextEn")}
          </label>
          <input
            dir="ltr"
            value={value.descriptionEn ?? ""}
            onChange={(e) => patch({ descriptionEn: e.target.value })}
            className={inputClass}
          />
        </div>
        <div>
          <label className="mb-1.5 block text-xs font-bold text-foreground">
            {t("assetBuilder.helpTextAr")}
          </label>
          <input
            value={value.descriptionAr ?? ""}
            onChange={(e) => patch({ descriptionAr: e.target.value })}
            className={inputClass}
          />
        </div>
      </div>
      <div className="mt-5 flex gap-3">
        <button
          onClick={onSave}
          disabled={isSaving || !!slugError || !value.slug || !value.nameEn || !value.nameAr}
          className="bg-gold-gradient rounded-lg px-5 py-2 text-sm font-bold text-primary-foreground disabled:opacity-50"
        >
          {t("assetBuilder.save")}
        </button>
        <button
          onClick={onCancel}
          className="rounded-lg bg-secondary px-5 py-2 text-sm font-bold text-foreground"
        >
          {t("assetBuilder.cancel")}
        </button>
      </div>
    </div>
  );
}
