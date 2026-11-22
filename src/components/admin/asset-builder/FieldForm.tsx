import { useEffect, useState } from "react";
import { Plus, Trash2 } from "lucide-react";
import { t } from "@/i18n";
import {
  CUSTOM_FIELD_TYPES,
  emptyCustomField,
  type CustomFieldFormValue,
  type CustomFieldOption,
  type CustomFieldType,
} from "@/lib/admin.functions";

const inputClass =
  "w-full rounded-xl border border-input bg-background px-3 py-2 text-sm text-foreground outline-none focus:border-gold";
const labelClass = "mb-1.5 block text-xs font-bold text-foreground";

function normalizeOptions(options: CustomFieldOption[] | null | undefined): CustomFieldOption[] {
  if (!options?.length) return [];
  return options.map((option) => ({
    value: String(option.value ?? ""),
    labelEn: String(option.labelEn ?? ""),
    labelAr: String(option.labelAr ?? ""),
  }));
}

export function FieldForm({
  initial,
  onSubmit,
  onCancel,
}: {
  initial?: CustomFieldFormValue | null;
  onSubmit: (value: CustomFieldFormValue) => void;
  onCancel: () => void;
}) {
  const [value, setValue] = useState<CustomFieldFormValue>(() =>
    initial
      ? { ...emptyCustomField(), ...initial, options: normalizeOptions(initial.options) }
      : emptyCustomField(),
  );

  useEffect(() => {
    setValue(
      initial
        ? { ...emptyCustomField(), ...initial, options: normalizeOptions(initial.options) }
        : emptyCustomField(),
    );
  }, [initial]);

  const patch = (next: Partial<CustomFieldFormValue>) => setValue((prev) => ({ ...prev, ...next }));
  const needsOptions = value.fieldType === "select" || value.fieldType === "multi_select";
  const needsNumericRules = value.fieldType === "number" || value.fieldType === "decimal";

  const setOption = (index: number, next: Partial<CustomFieldOption>) => {
    const options = value.options.map((option, i) =>
      i === index ? { ...option, ...next } : option,
    );
    patch({ options });
  };

  return (
    <div className="card-luxe gold-ring p-5">
      <div className="mb-5 grid gap-4 md:grid-cols-2">
        <div>
          <label className={labelClass}>{t("assetBuilder.fieldKey")}</label>
          <input
            dir="ltr"
            value={value.fieldKey}
            disabled={!!initial?.id}
            onChange={(event) => patch({ fieldKey: event.target.value })}
            className={inputClass}
            placeholder={t("assetBuilder.fieldKeyPlaceholder")}
          />
        </div>
        <div>
          <label className={labelClass}>{t("assetBuilder.fieldType")}</label>
          <select
            value={value.fieldType}
            disabled={!!initial?.id}
            onChange={(event) =>
              patch({ fieldType: event.target.value as CustomFieldType, options: [] })
            }
            className={inputClass}
          >
            {CUSTOM_FIELD_TYPES.map((type) => (
              <option key={type} value={type}>
                {t(`assetBuilder.type.${type}`)}
              </option>
            ))}
          </select>
        </div>
        <div>
          <label className={labelClass}>{t("assetBuilder.labelEn")}</label>
          <input
            dir="ltr"
            value={value.labelEn}
            onChange={(e) => patch({ labelEn: e.target.value })}
            className={inputClass}
          />
        </div>
        <div>
          <label className={labelClass}>{t("assetBuilder.labelAr")}</label>
          <input
            value={value.labelAr}
            onChange={(e) => patch({ labelAr: e.target.value })}
            className={inputClass}
          />
        </div>
        <div>
          <label className={labelClass}>{t("assetBuilder.placeholderEn")}</label>
          <input
            dir="ltr"
            value={value.placeholderEn ?? ""}
            onChange={(e) => patch({ placeholderEn: e.target.value })}
            className={inputClass}
          />
        </div>
        <div>
          <label className={labelClass}>{t("assetBuilder.placeholderAr")}</label>
          <input
            value={value.placeholderAr ?? ""}
            onChange={(e) => patch({ placeholderAr: e.target.value })}
            className={inputClass}
          />
        </div>
        <div>
          <label className={labelClass}>{t("assetBuilder.helpTextEn")}</label>
          <input
            dir="ltr"
            value={value.descriptionEn ?? ""}
            onChange={(e) => patch({ descriptionEn: e.target.value })}
            className={inputClass}
          />
        </div>
        <div>
          <label className={labelClass}>{t("assetBuilder.helpTextAr")}</label>
          <input
            value={value.descriptionAr ?? ""}
            onChange={(e) => patch({ descriptionAr: e.target.value })}
            className={inputClass}
          />
        </div>
      </div>

      <div className="mb-5 flex flex-wrap gap-x-6 gap-y-3">
        {(
          [
            ["isRequired", "assetBuilder.required"],
            ["isSearchable", "assetBuilder.searchable"],
            ["isFilterable", "assetBuilder.filterable"],
            ["isPublic", "assetBuilder.publicField"],
          ] as const
        ).map(([key, labelKey]) => (
          <label key={key} className="flex items-center gap-2 text-sm text-foreground">
            <input
              type="checkbox"
              checked={Boolean(value[key])}
              onChange={(e) => patch({ [key]: e.target.checked } as Partial<CustomFieldFormValue>)}
              className="h-4 w-4 accent-[#C9A84C]"
            />
            {t(labelKey)}
          </label>
        ))}
      </div>

      {needsOptions && (
        <div className="mb-5 rounded-xl border border-border bg-secondary/20 p-4">
          <div className="mb-3 flex items-center justify-between">
            <p className="text-sm font-bold text-foreground">{t("assetBuilder.options")}</p>
            <button
              type="button"
              onClick={() =>
                patch({ options: [...value.options, { value: "", labelEn: "", labelAr: "" }] })
              }
              className="flex items-center gap-1 rounded-lg bg-secondary px-3 py-1.5 text-xs font-bold text-foreground"
            >
              <Plus className="h-3.5 w-3.5" />
              {t("assetBuilder.addOption")}
            </button>
          </div>
          <div className="space-y-3">
            {value.options.map((option, index) => (
              <div key={index} className="grid gap-2 md:grid-cols-[1fr_1fr_1fr_auto]">
                <input
                  dir="ltr"
                  value={option.value}
                  onChange={(e) => setOption(index, { value: e.target.value })}
                  className={inputClass}
                  placeholder={t("assetBuilder.optionValue")}
                />
                <input
                  dir="ltr"
                  value={option.labelEn}
                  onChange={(e) => setOption(index, { labelEn: e.target.value })}
                  className={inputClass}
                  placeholder={t("assetBuilder.optionLabelEn")}
                />
                <input
                  value={option.labelAr}
                  onChange={(e) => setOption(index, { labelAr: e.target.value })}
                  className={inputClass}
                  placeholder={t("assetBuilder.optionLabelAr")}
                />
                <button
                  type="button"
                  onClick={() => patch({ options: value.options.filter((_, i) => i !== index) })}
                  className="rounded-lg p-2 text-muted-foreground hover:text-destructive"
                  aria-label={t("assetBuilder.removeOption")}
                >
                  <Trash2 className="h-4 w-4" />
                </button>
              </div>
            ))}
            {!value.options.length && (
              <p className="text-xs text-muted-foreground">
                {t("assetBuilder.selectRequiresOptions")}
              </p>
            )}
          </div>
        </div>
      )}

      {needsNumericRules && (
        <div className="mb-5 grid gap-4 md:grid-cols-2">
          <div>
            <label className={labelClass}>{t("assetBuilder.validationMin")}</label>
            <input
              type="number"
              value={value.validationRules?.min ?? ""}
              onChange={(e) =>
                patch({
                  validationRules: {
                    ...value.validationRules,
                    min: e.target.value === "" ? undefined : Number(e.target.value),
                  },
                })
              }
              className={`num ${inputClass}`}
            />
          </div>
          <div>
            <label className={labelClass}>{t("assetBuilder.validationMax")}</label>
            <input
              type="number"
              value={value.validationRules?.max ?? ""}
              onChange={(e) =>
                patch({
                  validationRules: {
                    ...value.validationRules,
                    max: e.target.value === "" ? undefined : Number(e.target.value),
                  },
                })
              }
              className={`num ${inputClass}`}
            />
          </div>
        </div>
      )}

      {(value.fieldType === "text" || value.fieldType === "url") && (
        <div className="mb-5">
          <label className={labelClass}>{t("assetBuilder.validationPattern")}</label>
          <input
            dir="ltr"
            value={value.validationRules?.pattern ?? ""}
            onChange={(e) =>
              patch({
                validationRules: { ...value.validationRules, pattern: e.target.value || undefined },
              })
            }
            className={inputClass}
          />
        </div>
      )}

      <div className="flex flex-wrap gap-3">
        <button
          type="button"
          onClick={() => onSubmit(value)}
          disabled={
            !value.fieldKey ||
            !value.labelEn ||
            !value.labelAr ||
            (needsOptions && !value.options.length)
          }
          className="bg-gold-gradient rounded-lg px-5 py-2 text-sm font-bold text-primary-foreground disabled:opacity-50"
        >
          {t("assetBuilder.save")}
        </button>
        <button
          type="button"
          onClick={onCancel}
          className="rounded-lg bg-secondary px-5 py-2 text-sm font-bold text-foreground"
        >
          {t("assetBuilder.cancel")}
        </button>
      </div>
    </div>
  );
}
