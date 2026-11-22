import { FileText, Image as ImageIcon } from "lucide-react";
import { getLanguage, t } from "@/i18n";
import { selectLocalizedLabel } from "@/lib/asset-builder";
import type { CustomFieldFormValue } from "@/lib/admin.functions";

const inputClass =
  "w-full rounded-xl border border-input bg-background px-3 py-2 text-sm text-muted-foreground outline-none";

/** Read-only render of a CMS field definition, used beside the builder form. */
export function FieldPreview({ field }: { field: CustomFieldFormValue }) {
  const locale = getLanguage();
  const label = selectLocalizedLabel(
    locale,
    field.labelEn,
    field.labelAr,
    t("assetBuilder.untitledField"),
  );
  const placeholder = selectLocalizedLabel(locale, field.placeholderEn, field.placeholderAr, "");
  const options = field.options ?? [];

  const renderControl = () => {
    switch (field.fieldType) {
      case "textarea":
        return <textarea disabled rows={3} placeholder={placeholder} className={inputClass} />;
      case "number":
      case "decimal":
        return (
          <input disabled type="number" placeholder={placeholder} className={`num ${inputClass}`} />
        );
      case "boolean":
        return (
          <select disabled className={inputClass}>
            <option>{t("assetBuilder.selectPlaceholder")}</option>
            <option>{t("assetBuilder.yes")}</option>
            <option>{t("assetBuilder.no")}</option>
          </select>
        );
      case "date":
        return <input disabled type="date" className={`num ${inputClass}`} />;
      case "select":
        return (
          <select disabled className={inputClass}>
            <option>{t("assetBuilder.selectPlaceholder")}</option>
            {options.map((option, index) => (
              <option key={`${option.value}-${index}`} value={option.value}>
                {selectLocalizedLabel(locale, option.labelEn, option.labelAr, option.value)}
              </option>
            ))}
          </select>
        );
      case "multi_select":
        return (
          <select disabled multiple className={`${inputClass} min-h-20`}>
            {options.map((option, index) => (
              <option key={`${option.value}-${index}`} value={option.value}>
                {selectLocalizedLabel(locale, option.labelEn, option.labelAr, option.value)}
              </option>
            ))}
          </select>
        );
      case "url":
        return (
          <input disabled dir="ltr" type="url" placeholder={placeholder} className={inputClass} />
        );
      case "image":
        return (
          <div className="flex items-center gap-3 rounded-xl border border-dashed border-input bg-secondary/30 px-3 py-4 text-muted-foreground">
            <ImageIcon className="h-5 w-5" />
            <span className="text-xs">{t("assetBuilder.imagePlaceholder")}</span>
          </div>
        );
      case "document":
        return (
          <div className="flex items-center gap-3 rounded-xl border border-dashed border-input bg-secondary/30 px-3 py-4 text-muted-foreground">
            <FileText className="h-5 w-5" />
            <span className="text-xs">{t("assetBuilder.documentPlaceholder")}</span>
          </div>
        );
      default:
        return <input disabled placeholder={placeholder} className={inputClass} />;
    }
  };

  return (
    <div className="card-luxe p-5" aria-live="polite">
      <div className="mb-4 flex items-center justify-between gap-3">
        <p className="text-xs font-bold tracking-widest text-muted-foreground/60">
          {t("assetBuilder.livePreview")}
        </p>
        <span
          className={`rounded-full px-2 py-1 text-[10px] font-bold ${
            field.isPublic
              ? "bg-emerald-500/10 text-emerald-500"
              : "bg-secondary text-muted-foreground"
          }`}
        >
          {field.isPublic ? t("assetBuilder.public") : t("assetBuilder.private")}
        </span>
      </div>
      <label className="mb-1.5 flex items-center gap-1 text-sm font-semibold text-foreground">
        {label}
        {field.isRequired && <span className="text-destructive">*</span>}
      </label>
      {renderControl()}
      {field.descriptionEn || field.descriptionAr ? (
        <p className="mt-2 text-xs text-muted-foreground">
          {selectLocalizedLabel(locale, field.descriptionEn, field.descriptionAr, "")}
        </p>
      ) : null}
      <p className="mt-3 text-[11px] text-muted-foreground" dir="ltr">
        {field.fieldKey || t("assetBuilder.untitledField")} ·{" "}
        {t(`assetBuilder.type.${field.fieldType}`)}
      </p>
    </div>
  );
}
