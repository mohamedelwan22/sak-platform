import { useEffect, useMemo, useState } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { toast } from "sonner";
import { Archive, ArrowDown, ArrowUp, Pencil, Plus, SlidersHorizontal } from "lucide-react";
import { EmptyState, Spinner, StatusBadge } from "@/components/shared/ui-kit";
import { FieldForm } from "@/components/admin/asset-builder/FieldForm";
import { FieldPreview } from "@/components/admin/asset-builder/FieldPreview";
import {
  CUSTOM_FIELD_TYPES,
  adminAddAssetField,
  adminArchiveAssetField,
  adminGetAssetFields,
  adminListAssetTypes,
  emptyCustomField,
  adminReorderAssetFields,
  adminUpdateAssetField,
  type AssetTypeFieldDef,
  type CustomFieldFormValue,
  type CustomFieldOption,
  type CustomFieldType,
} from "@/lib/admin.functions";
import { translateAssetBuilderError } from "@/lib/asset-builder-errors";
import { selectLocalizedLabel } from "@/lib/asset-builder";
import { getLanguage, t } from "@/i18n";

const inputClass =
  "w-full rounded-xl border border-input bg-background px-3 py-2.5 text-sm text-foreground outline-none focus:border-gold";

function toFormValue(field: AssetTypeFieldDef): CustomFieldFormValue {
  const options: CustomFieldOption[] = (field.options ?? []).map((option) => ({
    value: String(option.value ?? ""),
    labelEn: String(option.labelEn ?? ""),
    labelAr: String(option.labelAr ?? ""),
  }));
  return {
    id: field.id,
    fieldKey: field.fieldKey,
    fieldType: field.fieldType as CustomFieldType,
    labelEn: field.labelEn,
    labelAr: field.labelAr,
    placeholderEn: field.placeholderEn ?? "",
    placeholderAr: field.placeholderAr ?? "",
    descriptionEn: field.descriptionEn ?? "",
    descriptionAr: field.descriptionAr ?? "",
    isRequired: field.isRequired,
    isSearchable: field.isSearchable,
    isFilterable: field.isFilterable,
    isPublic: field.isPublic,
    options,
    validationRules: field.validationRules ?? {},
    sortOrder: field.sortOrder,
  };
}

export function CustomFieldsPanel({
  selectedTypeId = "",
  onSelectedTypeIdChange,
}: {
  selectedTypeId?: string;
  onSelectedTypeIdChange?: (typeId: string) => void;
}) {
  const queryClient = useQueryClient();
  const [formValue, setFormValue] = useState<CustomFieldFormValue | null>(null);
  const [orderedFields, setOrderedFields] = useState<AssetTypeFieldDef[]>([]);

  const { data: types, isLoading } = useQuery({
    queryKey: ["admin-asset-types"],
    queryFn: () => adminListAssetTypes({ limit: 100 }),
  });

  const activeTypes = useMemo(() => (types ?? []).filter((type) => !type.isArchived), [types]);
  const selectedType =
    activeTypes.find((type) => type.slug === selectedTypeId || type.id === selectedTypeId) ??
    activeTypes[0] ??
    null;

  const { data: fetchedFields } = useQuery({
    queryKey: ["admin-asset-fields", selectedType?.id],
    queryFn: () => adminGetAssetFields(selectedType!.id),
    enabled: Boolean(selectedType?.id),
  });

  useEffect(() => {
    const source = fetchedFields ?? selectedType?.fields ?? [];
    setOrderedFields(source.filter((field) => !field.isArchived));
    setFormValue(null);
  }, [selectedType?.id, fetchedFields, selectedType?.fields]);

  const invalidate = () => {
    queryClient.invalidateQueries({ queryKey: ["admin-asset-types"] });
    queryClient.invalidateQueries({ queryKey: ["admin-asset-fields"] });
    queryClient.invalidateQueries({ queryKey: ["admin-lands"] });
    queryClient.invalidateQueries({ queryKey: ["admin-land-field-values"] });
  };

  const saveField = useMutation({
    mutationFn: (value: CustomFieldFormValue) =>
      value.id && selectedType
        ? adminUpdateAssetField(value.id, value)
        : selectedType
          ? adminAddAssetField(selectedType.id, value)
          : Promise.reject(new Error(t("assetBuilder.noTypes"))),
    onSuccess: () => {
      toast.success(t("assetBuilder.saved"));
      setFormValue(null);
      invalidate();
    },
    onError: (error: unknown) => toast.error(translateAssetBuilderError(error)),
  });

  const archiveField = useMutation({
    mutationFn: (id: string) => adminArchiveAssetField(id),
    onSuccess: () => {
      toast.success(t("assetBuilder.archived"));
      invalidate();
    },
    onError: (error: unknown) => toast.error(translateAssetBuilderError(error)),
  });

  const reorder = useMutation({
    mutationFn: (fields: AssetTypeFieldDef[]) =>
      selectedType
        ? adminReorderAssetFields(
            selectedType.id,
            fields.map((field, index) => ({ id: field.id, sortOrder: index })),
          )
        : Promise.resolve([]),
    onSuccess: () => invalidate(),
    onError: (error: unknown) => toast.error(translateAssetBuilderError(error)),
  });

  const move = (index: number, direction: -1 | 1) => {
    const next = [...orderedFields];
    const target = index + direction;
    if (target < 0 || target >= next.length) return;
    [next[index], next[target]] = [next[target], next[index]];
    setOrderedFields(next);
    reorder.mutate(next);
  };

  const locale = getLanguage();

  return (
    <div>
      <div className="mb-6 flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <select
          value={selectedType?.slug ?? ""}
          onChange={(event) => onSelectedTypeIdChange?.(event.target.value)}
          className={`${inputClass} max-w-sm`}
        >
          {!activeTypes.length && <option value="">{t("assetBuilder.noTypes")}</option>}
          {activeTypes.map((type) => (
            <option key={type.id} value={type.slug}>
              {selectLocalizedLabel(locale, type.nameEn, type.nameAr, type.slug)}
            </option>
          ))}
        </select>
        <button
          disabled={!selectedType}
          onClick={() => setFormValue(emptyCustomField())}
          className="bg-gold-gradient rounded-lg px-5 py-2.5 text-sm font-bold text-primary-foreground disabled:opacity-50"
        >
          <Plus className="me-1 inline h-4 w-4" />
          {t("assetBuilder.addField")}
        </button>
      </div>

      {isLoading ? (
        <Spinner />
      ) : !selectedType ? (
        <EmptyState
          icon={SlidersHorizontal}
          title={t("assetBuilder.noTypes")}
          description={t("assetBuilder.noTypesHint")}
        />
      ) : (
        <div className="grid gap-6 xl:grid-cols-[minmax(0,1.15fr)_minmax(0,0.85fr)]">
          <div>
            {formValue && (
              <div className="mb-6">
                <FieldForm
                  initial={formValue}
                  onCancel={() => setFormValue(null)}
                  onSubmit={(value) => saveField.mutate(value)}
                />
              </div>
            )}

            {!orderedFields.length ? (
              <EmptyState
                icon={SlidersHorizontal}
                title={t("assetBuilder.noFields")}
                description={t("assetBuilder.noFieldsHint")}
              />
            ) : (
              <div className="card-luxe overflow-x-auto !p-0">
                <table className="w-full min-w-[700px] text-sm">
                  <thead>
                    <tr className="border-b border-border text-xs text-muted-foreground">
                      <th className="px-4 py-3 text-start font-semibold">
                        {t("assetBuilder.order")}
                      </th>
                      <th className="px-4 py-3 text-start font-semibold">
                        {t("assetBuilder.field")}
                      </th>
                      <th className="px-4 py-3 text-start font-semibold">
                        {t("assetBuilder.fieldType")}
                      </th>
                      <th className="px-4 py-3 text-start font-semibold">
                        {t("assetBuilder.status")}
                      </th>
                      <th className="px-4 py-3 text-start font-semibold">
                        {t("assetBuilder.actions")}
                      </th>
                    </tr>
                  </thead>
                  <tbody>
                    {orderedFields.map((field, index) => (
                      <tr
                        key={field.id}
                        className="border-b border-border/50 hover:bg-secondary/40"
                      >
                        <td className="num px-4 py-3">{index + 1}</td>
                        <td className="px-4 py-3">
                          <p className="font-semibold text-foreground">
                            {selectLocalizedLabel(
                              locale,
                              field.labelEn,
                              field.labelAr,
                              field.fieldKey,
                            )}
                          </p>
                          <p className="text-[11px] text-muted-foreground" dir="ltr">
                            {field.fieldKey}
                          </p>
                        </td>
                        <td className="px-4 py-3 text-muted-foreground">
                          {t(`assetBuilder.type.${field.fieldType}`)}
                        </td>
                        <td className="px-4 py-3">
                          <div className="flex flex-wrap gap-1">
                            {field.isRequired && (
                              <StatusBadge status="active" label={t("assetBuilder.required")} />
                            )}
                            <StatusBadge
                              status={field.isPublic ? "active" : "draft"}
                              label={
                                field.isPublic
                                  ? t("assetBuilder.public")
                                  : t("assetBuilder.private")
                              }
                            />
                          </div>
                        </td>
                        <td className="px-4 py-3">
                          <div className="flex flex-wrap items-center gap-1">
                            <button
                              onClick={() => move(index, -1)}
                              disabled={index === 0 || reorder.isPending}
                              className="rounded p-1.5 text-muted-foreground hover:text-foreground disabled:opacity-30"
                              aria-label={t("assetBuilder.moveUp")}
                            >
                              <ArrowUp className="h-3.5 w-3.5" />
                            </button>
                            <button
                              onClick={() => move(index, 1)}
                              disabled={index === orderedFields.length - 1 || reorder.isPending}
                              className="rounded p-1.5 text-muted-foreground hover:text-foreground disabled:opacity-30"
                              aria-label={t("assetBuilder.moveDown")}
                            >
                              <ArrowDown className="h-3.5 w-3.5" />
                            </button>
                            <button
                              onClick={() => setFormValue(toFormValue(field))}
                              className="flex items-center gap-1 text-xs font-bold text-gold hover:underline"
                            >
                              <Pencil className="h-3.5 w-3.5" />
                              {t("assetBuilder.edit")}
                            </button>
                            <button
                              disabled={archiveField.isPending}
                              onClick={() => {
                                if (confirm(t("assetBuilder.confirmArchive")))
                                  archiveField.mutate(field.id);
                              }}
                              className="flex items-center gap-1 text-xs font-bold text-destructive hover:underline"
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

          <div className="xl:sticky xl:top-6 xl:self-start">
            <FieldPreview field={formValue ?? emptyCustomField()} />
            <div className="mt-4 rounded-xl border border-border bg-secondary/20 p-4">
              <p className="mb-2 text-xs font-bold text-muted-foreground/60">
                {t("assetBuilder.supportedTypes")}
              </p>
              <div className="flex flex-wrap gap-2">
                {CUSTOM_FIELD_TYPES.map((type) => (
                  <span
                    key={type}
                    className="rounded-full bg-secondary px-2.5 py-1 text-[11px] text-muted-foreground"
                  >
                    {t(`assetBuilder.type.${type}`)}
                  </span>
                ))}
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
