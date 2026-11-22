import { useState } from "react";
import { Check, ShieldAlert } from "lucide-react";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { t } from "@/i18n";

export interface PublishCheck {
  label: string;
  passed: boolean;
}

/** Final workflow bar: shows immutable publish rules and asks for confirmation. */
export function AssetPublishBar({
  checks,
  canPublish,
  isSaving,
  onSaveDraft,
  onPublish,
}: {
  checks: PublishCheck[];
  canPublish: boolean;
  isSaving: boolean;
  onSaveDraft: () => void;
  onPublish: () => void;
}) {
  const [intent, setIntent] = useState<"publish" | "draft" | null>(null);

  const confirm = () => {
    if (intent === "publish") onPublish();
    if (intent === "draft") onSaveDraft();
    setIntent(null);
  };

  return (
    <div className="card-luxe border-gold/40 p-5">
      <div className="mb-4 flex items-start gap-3">
        <div className="rounded-xl bg-gold/10 p-2 text-gold">
          <ShieldAlert className="h-5 w-5" />
        </div>
        <div>
          <h3 className="font-bold text-foreground">{t("assetBuilder.publishTitle")}</h3>
          <p className="mt-1 text-xs text-muted-foreground">
            {canPublish ? t("assetBuilder.readyToPublish") : t("assetBuilder.notReady")}
          </p>
        </div>
      </div>

      <ul className="mb-5 grid gap-2 sm:grid-cols-2">
        {checks.map((check) => (
          <li
            key={check.label}
            className={`flex items-center gap-2 rounded-lg px-3 py-2 text-xs ${
              check.passed
                ? "bg-emerald-500/10 text-emerald-500"
                : "bg-destructive/10 text-destructive"
            }`}
          >
            <Check className="h-3.5 w-3.5 shrink-0" />
            {check.label}
          </li>
        ))}
      </ul>

      <div className="flex flex-wrap gap-3">
        <button
          type="button"
          disabled={isSaving}
          onClick={() => setIntent("draft")}
          className="rounded-lg bg-secondary px-5 py-2.5 text-sm font-bold text-foreground disabled:opacity-50"
        >
          {t("assetBuilder.saveDraft")}
        </button>
        <button
          type="button"
          disabled={!canPublish || isSaving}
          onClick={() => setIntent("publish")}
          className="bg-gold-gradient rounded-lg px-6 py-2.5 text-sm font-bold text-primary-foreground disabled:opacity-50"
        >
          {t("assetBuilder.publish")}
        </button>
      </div>

      <Dialog open={intent !== null} onOpenChange={(open) => !open && setIntent(null)}>
        <DialogContent className="max-w-md">
          <DialogHeader>
            <DialogTitle>
              {intent === "publish"
                ? t("assetBuilder.publishConfirmTitle")
                : t("assetBuilder.draftConfirmTitle")}
            </DialogTitle>
            <DialogDescription>
              {intent === "publish"
                ? t("assetBuilder.publishConfirmBody")
                : t("assetBuilder.draftConfirmBody")}
            </DialogDescription>
          </DialogHeader>
          <DialogFooter>
            <button
              type="button"
              onClick={() => setIntent(null)}
              className="rounded-lg bg-secondary px-4 py-2 text-sm font-bold text-foreground"
            >
              {t("assetBuilder.cancel")}
            </button>
            <button
              type="button"
              onClick={confirm}
              className="bg-gold-gradient rounded-lg px-4 py-2 text-sm font-bold text-primary-foreground"
            >
              {t("assetBuilder.confirm")}
            </button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
}
