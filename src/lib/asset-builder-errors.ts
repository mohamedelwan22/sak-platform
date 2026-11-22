import { t, translateApiError } from "@/i18n";
import { extractErrorMessage } from "@/lib/apiError";

/**
 * Asset-builder mutations are guarded by strict backend validators. A raw
 * "Validation failed" toast is not actionable, so known CMS validation
 * messages are mapped to the same translated keys used by the inline forms.
 */
const MESSAGE_KEY_PATTERNS: Array<[RegExp, string]> = [
  [/asset type with this slug already exists/i, "assetBuilder.duplicateSlug"],
  [/invalid asset type slug/i, "assetBuilder.invalidSlug"],
  [/reserved asset type slug/i, "assetBuilder.reservedSlug"],
  [/asset type slug cannot be changed/i, "assetBuilder.invalidSlug"],
  [/cannot (modify|archive) system asset types/i, "assetBuilder.systemTypeLocked"],
  [/invalid field key/i, "assetBuilder.invalidFieldKey"],
  [/reserved field key/i, "assetBuilder.reservedFieldKey"],
  [/field(?: key)? with this key .*already exists/i, "assetBuilder.duplicateFieldKey"],
  [
    /select and multi_select fields require at least one option/i,
    "assetBuilder.selectRequiresOptions",
  ],
  [/field key and field type cannot be changed/i, "assetBuilder.fieldTypeLocked"],
];

export function translateAssetBuilderError(error: unknown): string {
  const raw = extractErrorMessage(error, "");
  const match = MESSAGE_KEY_PATTERNS.find(([pattern]) => pattern.test(raw));
  if (match) return t(match[1]);

  const status = (error as { response?: { status?: number } })?.response?.status;
  const code = (error as { response?: { data?: { error?: { code?: string } } } })?.response?.data
    ?.error?.code;

  if (status === 422 || code === "VALIDATION_ERROR") {
    const detail = extractErrorMessage(error, "");
    if (detail && detail !== "Validation failed") return detail;
    return t("assetBuilder.validationRequestFailed");
  }

  if (status === 400) return t("assetBuilder.validationRequestFailed");

  return translateApiError(error);
}
