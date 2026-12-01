import type { LucideIcon } from "lucide-react";
import {
  Activity,
  Bell,
  ClipboardList,
  Coins,
  FileText,
  Landmark,
  LifeBuoy,
  PieChart,
  ReceiptText,
  ShieldCheck,
  TrendingUp,
  UserRound,
  Wallet,
} from "lucide-react";
import { t } from "@/i18n";
import { cn } from "@/lib/utils";

/**
 * Tabs of the customer workspace. `permission` is the backend permission that
 * gates the matching endpoint; the route hides tabs the viewer cannot open.
 * `null` means "always visible to a staff session".
 */
export interface CustomerTab {
  id: CustomerTabId;
  labelKey: string;
  icon: LucideIcon;
  permission: string | null;
}

export type CustomerTabId =
  | "overview"
  | "profile"
  | "wallet"
  | "investments"
  | "investmentRequests"
  | "transactions"
  | "payments"
  | "kyc"
  | "profits"
  | "notifications"
  | "support"
  | "documents"
  | "activity";

export const CUSTOMER_TABS: CustomerTab[] = [
  {
    id: "overview",
    labelKey: "adminCustomer.tab.overview",
    icon: PieChart,
    permission: "customers.read",
  },
  {
    id: "profile",
    labelKey: "adminCustomer.tab.profile",
    icon: UserRound,
    permission: "customers.read",
  },
  { id: "wallet", labelKey: "adminCustomer.tab.wallet", icon: Wallet, permission: "wallets.read" },
  {
    id: "investments",
    labelKey: "adminCustomer.tab.investments",
    icon: TrendingUp,
    permission: "investments.read",
  },
  {
    id: "investmentRequests",
    labelKey: "adminCustomer.tab.investmentRequests",
    icon: ClipboardList,
    permission: "investments.read",
  },
  {
    id: "transactions",
    labelKey: "adminCustomer.tab.transactions",
    icon: ReceiptText,
    permission: "transactions.read",
  },
  {
    id: "payments",
    labelKey: "adminCustomer.tab.payments",
    icon: Landmark,
    permission: "payments.read",
  },
  { id: "kyc", labelKey: "adminCustomer.tab.kyc", icon: ShieldCheck, permission: "kyc.read" },
  {
    id: "profits",
    labelKey: "adminCustomer.tab.profits",
    icon: Coins,
    permission: "profit_distributions.read",
  },
  {
    id: "notifications",
    labelKey: "adminCustomer.tab.notifications",
    icon: Bell,
    permission: "notifications.read",
  },
  {
    id: "support",
    labelKey: "adminCustomer.tab.support",
    icon: LifeBuoy,
    permission: "customers.read",
  },
  {
    id: "documents",
    labelKey: "adminCustomer.tab.documents",
    icon: FileText,
    permission: "certificates.read",
  },
  {
    id: "activity",
    labelKey: "adminCustomer.tab.activity",
    icon: Activity,
    permission: "audit.read",
  },
];

/**
 * Horizontal, scrollable tab strip. Deliberately presentational: the route owns
 * the active tab (so it survives reloads via search params) and the panel body.
 */
export function CustomerWorkspace({
  tabs,
  active,
  onSelect,
  header,
  notice,
  children,
}: {
  tabs: CustomerTab[];
  active: CustomerTabId;
  onSelect: (tab: CustomerTabId) => void;
  header?: React.ReactNode;
  notice?: React.ReactNode;
  children: React.ReactNode;
}) {
  return (
    <div className="space-y-5">
      {header}
      {notice}
      <div
        role="tablist"
        aria-label={t("adminCustomer.tab.listLabel")}
        className="-mx-1 flex gap-1 overflow-x-auto px-1 pb-1"
      >
        {tabs.map((tab) => {
          const Icon = tab.icon;
          const selected = tab.id === active;
          return (
            <button
              key={tab.id}
              type="button"
              role="tab"
              aria-selected={selected}
              onClick={() => onSelect(tab.id)}
              className={cn(
                "inline-flex shrink-0 items-center gap-2 rounded-xl border px-3 py-2 text-xs font-bold transition",
                selected
                  ? "border-gold/50 bg-gold/15 text-gold"
                  : "border-border/60 bg-secondary/20 text-muted-foreground hover:border-gold/30 hover:text-foreground",
              )}
            >
              <Icon className="h-4 w-4" />
              {t(tab.labelKey)}
            </button>
          );
        })}
      </div>
      <div role="tabpanel">{children}</div>
    </div>
  );
}
