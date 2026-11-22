import { Coins } from "lucide-react";
import { t } from "@/i18n";
import { buildFinancialPayload } from "@/lib/asset-builder";

const inputClass =
  "w-full rounded-xl border border-input bg-background px-3 py-2.5 text-sm text-foreground outline-none focus:border-gold";

export interface FinancialFormState {
  unitCount: string | number;
  unitPriceSak: string | number;
  minimumUnits: string | number;
  totalSakInventory: string | number;
  availableSak: string | number;
  investmentStartDate: string;
  investmentClosingDate: string;
  investmentStatus: string;
}

export function FinancialConfigForm({
  value,
  onChange,
}: {
  value: FinancialFormState;
  onChange: (patch: Partial<FinancialFormState>) => void;
}) {
  const payload = buildFinancialPayload(value);

  return (
    <div className="card-luxe gold-ring p-5">
      <div className="mb-5 flex items-start gap-3">
        <div className="rounded-xl bg-gold/10 p-2 text-gold">
          <Coins className="h-5 w-5" />
        </div>
        <div>
          <h3 className="font-bold text-foreground">{t("assetBuilder.financialTitle")}</h3>
          <p className="mt-1 text-xs text-muted-foreground">{t("assetBuilder.sakOnlyNotice")}</p>
        </div>
      </div>

      <div className="grid gap-4 md:grid-cols-2">
        <div>
          <label className="mb-1.5 block text-xs font-bold text-foreground">
            {t("assetBuilder.unitCount")}
          </label>
          <input
            type="number"
            min="0"
            step="any"
            value={value.unitCount}
            onChange={(event) => onChange({ unitCount: event.target.value })}
            className={`num ${inputClass}`}
          />
        </div>
        <div>
          <label className="mb-1.5 block text-xs font-bold text-foreground">
            {t("assetBuilder.unitPriceSak")}
          </label>
          <input
            type="number"
            min="0"
            step="any"
            value={value.unitPriceSak}
            onChange={(event) => onChange({ unitPriceSak: event.target.value })}
            className={`num ${inputClass}`}
          />
        </div>
        <div>
          <label className="mb-1.5 block text-xs font-bold text-foreground">
            {t("assetBuilder.minimumUnits")}
          </label>
          <input
            type="number"
            min="1"
            step="any"
            value={value.minimumUnits}
            onChange={(event) => onChange({ minimumUnits: event.target.value })}
            className={`num ${inputClass}`}
          />
        </div>
        <div>
          <label className="mb-1.5 block text-xs font-bold text-foreground">
            {t("assetBuilder.investmentStatus")}
          </label>
          <select
            value={value.investmentStatus}
            onChange={(event) => onChange({ investmentStatus: event.target.value })}
            className={inputClass}
          >
            <option value="draft">{t("assetBuilder.draft")}</option>
            <option value="active">{t("status.active")}</option>
            <option value="closed">{t("status.closed")}</option>
          </select>
        </div>
        <div>
          <label className="mb-1.5 block text-xs font-bold text-foreground">
            {t("assetBuilder.investmentStartDate")}
          </label>
          <input
            type="date"
            value={value.investmentStartDate}
            onChange={(event) => onChange({ investmentStartDate: event.target.value })}
            className={`num ${inputClass}`}
            dir="ltr"
          />
        </div>
        <div>
          <label className="mb-1.5 block text-xs font-bold text-foreground">
            {t("assetBuilder.investmentClosingDate")}
          </label>
          <input
            type="date"
            value={value.investmentClosingDate}
            onChange={(event) => onChange({ investmentClosingDate: event.target.value })}
            className={`num ${inputClass}`}
            dir="ltr"
          />
        </div>
      </div>

      <div className="mt-5 grid gap-3 sm:grid-cols-2">
        <div className="rounded-xl bg-secondary/40 p-4">
          <p className="text-xs text-muted-foreground">{t("assetBuilder.derivedInventory")}</p>
          <p className="num mt-1 text-lg font-bold text-gold">{payload.totalSakInventory}</p>
          <p className="mt-1 text-[11px] text-muted-foreground">
            {t("assetBuilder.totalSakInventory")}
          </p>
        </div>
        <div className="rounded-xl bg-secondary/40 p-4">
          <p className="text-xs text-muted-foreground">{t("assetBuilder.availableSak")}</p>
          <p className="num mt-1 text-lg font-bold text-foreground">{payload.availableSak}</p>
          <p className="mt-1 text-[11px] text-muted-foreground">
            {t("assetBuilder.sakOnlyNotice")}
          </p>
        </div>
      </div>
    </div>
  );
}
