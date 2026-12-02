import { Link, useLocation, useNavigate } from "@tanstack/react-router";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import type { ReactNode } from "react";
import { useState } from "react";
import {
  Gauge,
  Award,
  Users,
  ShieldCheck,
  FileCheck2,
  Briefcase,
  ArrowDownToLine,
  ArrowUpFromLine,
  Wallet,
  ReceiptText,
  TrendingUp,
  Landmark,
  Building2,
  Coins,
  Settings,
  Globe,
  MapPin,
  LifeBuoy,
  Bell,
  Megaphone,
  History,
  LayoutGrid,
  LogOut,
  UserCheck,
} from "lucide-react";
import { useAuth } from "@/hooks/useAuth";
import { t } from "@/i18n";
import { LanguageSwitcher } from "@/components/shared/LanguageSwitcher";
import { ThemeToggle } from "@/components/shared/ThemeToggle";
import { AnnouncementTicker } from "@/components/AnnouncementTicker";
import { useProfile } from "@/hooks/useData";
import { Logo } from "@/components/PublicLayout";
import { Avatar } from "@/components/shared/Avatar";
import { notificationsApi } from "@/api/notifications.api";
import { ImpersonationBanner } from "@/components/admin/ImpersonationBanner";
import { impersonationStorage } from "@/lib/impersonationStorage";
import { AccountDetailsModal } from "@/components/shared/AccountDetailsModal";

interface AdminNavItem {
  to: string;
  label: string;
  icon: typeof Gauge;
}

const adminGroups: Array<{ label?: string; items: AdminNavItem[] }> = [
  {
    label: t("navigation.overview"),
    items: [
      { to: "/admin", label: t("navigation.overview"), icon: Gauge },
      { to: "/admin/certificates", label: t("navigation.adminCertificates"), icon: Award },
    ],
  },
  {
    label: t("navigation.clients"),
    items: [
      { to: "/admin/customers", label: t("navigation.clients"), icon: Users },
      { to: "/admin/investors", label: t("navigation.adminInvestors"), icon: UserCheck },
      { to: "/admin/kyc", label: t("navigation.adminKyc"), icon: FileCheck2 },
      {
        to: "/admin/broker-applications",
        label: t("navigation.adminBrokerApplications"),
        icon: FileCheck2,
      },
      { to: "/admin/brokers", label: t("navigation.adminVerifiedBrokers"), icon: Briefcase },
    ],
  },
  {
    label: t("navigation.myFinanceWallet"),
    items: [
      { to: "/admin/deposits", label: t("navigation.adminDeposits"), icon: ArrowDownToLine },
      { to: "/admin/withdrawals", label: t("navigation.adminWithdrawals"), icon: ArrowUpFromLine },
      { to: "/admin/wallets", label: t("navigation.adminWallets"), icon: Wallet },
      { to: "/admin/transactions", label: t("navigation.adminTransactions"), icon: ReceiptText },
      { to: "/admin/commissions", label: t("navigation.commissions"), icon: TrendingUp },
    ],
  },
  {
    label: t("navigation.adminAssets"),
    items: [
      { to: "/admin/projects", label: t("navigation.adminProjects"), icon: Landmark },
      { to: "/admin/lands", label: t("navigation.adminAssets"), icon: Building2 },
      { to: "/admin/asset-types", label: t("navigation.assetTypes"), icon: LayoutGrid },
      {
        to: "/admin/investment-config",
        label: t("navigation.assetInvestmentConfig"),
        icon: Coins,
      },
      { to: "/admin/gold", label: t("navigation.adminGold"), icon: Coins },
      { to: "/admin/sak-config", label: t("navigation.adminSakConfig"), icon: Settings },
      { to: "/admin/countries", label: t("navigation.adminCountries"), icon: Globe },
      { to: "/admin/cities", label: t("navigation.adminCities"), icon: MapPin },
    ],
  },
  {
    label: t("navigation.adminTransactions"),
    items: [
      {
        to: "/admin/investment-requests",
        label: t("navigation.investmentRequests"),
        icon: Briefcase,
      },
      { to: "/admin/profits", label: t("navigation.adminProfitDistribution"), icon: TrendingUp },
      {
        to: "/admin/profit-history",
        label: t("navigation.adminDistributionHistory"),
        icon: History,
      },
    ],
  },
  {
    label: t("navigation.supportNotifications"),
    items: [
      { to: "/admin/notifications", label: t("navigation.notifications"), icon: Bell },
      { to: "/admin/support", label: t("navigation.adminSupport"), icon: LifeBuoy },
      { to: "/admin/broadcasts", label: t("navigation.adminBroadcasts"), icon: Megaphone },
      { to: "/admin/homepage", label: t("navigation.adminHomepage"), icon: Landmark },
    ],
  },
  {
    label: t("navigation.administration"),
    items: [
      { to: "/admin/audit-log", label: t("navigation.adminAuditLog"), icon: History },
      { to: "/admin/custom-fields", label: t("navigation.customFields"), icon: Settings },
    ],
  },
];

function AdminNavLinks({ onNavigate }: { onNavigate?: () => void }) {
  const { pathname } = useLocation();

  return (
    <div className="flex flex-col gap-1">
      {adminGroups.map((group) => (
        <div key={group.label}>
          {group.label && (
            <p className="mt-4 mb-1 px-3 text-xs font-bold tracking-widest text-muted-foreground/60 first:mt-0">
              {group.label}
            </p>
          )}
          {group.items.map((item) => {
            const isExact = item.to === "/admin";
            const active = isExact ? pathname === item.to : pathname.startsWith(item.to);
            return (
              <Link
                key={item.to}
                to={item.to}
                onClick={onNavigate}
                className={`flex items-center gap-3 rounded-lg px-3 py-2.5 text-sm font-medium transition-colors ${
                  active
                    ? "bg-gold/15 text-gold"
                    : "text-muted-foreground hover:bg-secondary hover:text-foreground"
                }`}
              >
                <item.icon className="h-4.5 w-4.5 shrink-0" />
                {item.label}
              </Link>
            );
          })}
        </div>
      ))}
    </div>
  );
}

/**
 * Dedicated staff shell. It intentionally shows only administrative navigation:
 * the investor and broker menus live in PortalShell and must never bleed into
 * the admin experience.
 */
export function AdminPortalShell({ children, title }: { children: ReactNode; title: string }) {
  const { user, logout } = useAuth();
  const userId = user?.id;
  const { data: profile } = useProfile(userId);
  const navigate = useNavigate();
  const queryClient = useQueryClient();
  const [showAccountDetails, setShowAccountDetails] = useState(false);

  const { data: unread } = useQuery({
    queryKey: ["unread-count", userId],
    enabled: !!userId,
    queryFn: async () => {
      const res = await notificationsApi.getUnreadCount(userId);
      return res.data.data?.count ?? 0;
    },
  });

  async function handleSignOut() {
    await queryClient.cancelQueries();
    queryClient.clear();
    await logout();
    navigate({ to: "/auth", replace: true });
  }

  return (
    <div className="flex min-h-screen bg-background">
      <aside className="sticky top-0 hidden h-screen w-64 shrink-0 flex-col border-e border-sidebar-border bg-sidebar md:flex">
        <div className="shrink-0 px-4 pt-4 pb-3">
          <Logo />
          <p className="mt-2 px-1 text-[11px] font-bold uppercase tracking-widest text-gold/80">
            {t("navigation.adminPortal")}
          </p>
        </div>
        <nav
          className="min-h-0 flex-1 overflow-y-auto sidebar-scroll px-4 pb-4"
          aria-label={t("navigation.adminPortal")}
        >
          <AdminNavLinks />
        </nav>
        <div className="shrink-0 border-t border-sidebar-border/60 px-4 py-3">
          <div className="space-y-2">
            <Link
              to="/dashboard"
              className="flex items-center gap-2 rounded-lg px-3 py-2 text-xs font-semibold text-gold transition-colors hover:bg-gold/10"
            >
              <Briefcase className="h-4 w-4" />
              {t("navigation.investorPortal")}
            </Link>
            <Link to="/" className="block px-3 text-xs text-muted-foreground hover:text-gold">
              {t("navigation.backToPublic")}
            </Link>
            <div className="px-3">
              <LanguageSwitcher />
            </div>
            <button
              onClick={handleSignOut}
              className="flex w-full items-center gap-3 rounded-lg px-3 py-2.5 text-sm font-medium text-muted-foreground transition-colors hover:bg-destructive/10 hover:text-destructive"
            >
              <LogOut className="h-4.5 w-4.5" />
              {t("navigation.signOut")}
            </button>
          </div>
        </div>
      </aside>

      <div className="min-w-0 flex-1">
        <ImpersonationBannerSlot />
        <div className="sticky top-0 z-40 overflow-x-hidden">
          <AnnouncementTicker variant="portal" />
          <header className="border-b border-border/60 bg-background/90 backdrop-blur-xl">
            <div className="flex h-16 items-center justify-between gap-3 px-4 lg:px-8 overflow-x-hidden">
              <div className="flex items-center gap-3 min-w-0">
                <span className="md:hidden max-w-[100px] min-w-0 overflow-hidden">
                  <Logo />
                </span>
                <div className="min-w-0">
                  <h1 className="hidden text-lg font-bold text-foreground md:block truncate">
                    {title}
                  </h1>
                  <p className="hidden text-[11px] font-semibold uppercase tracking-widest text-gold/80 md:block">
                    {t("navigation.adminPortal")}
                  </p>
                </div>
              </div>
              <div className="flex items-center gap-2 sm:gap-3 min-w-0">
                <ThemeToggle />
                <LanguageSwitcher />
                <Link
                  to="/admin/notifications"
                  className="relative rounded-lg p-2 text-muted-foreground hover:bg-secondary hover:text-foreground transition-colors shrink-0"
                  aria-label={t("navigation.notifications")}
                >
                  <Bell className="h-5 w-5" />
                  {!!unread && (
                    <span className="absolute -top-0.5 -start-0.5 flex h-4 min-w-4 items-center justify-center rounded-full bg-destructive px-1 text-[10px] font-bold text-destructive-foreground">
                      {unread}
                    </span>
                  )}
                </Link>
                <button
                  type="button"
                  onClick={handleSignOut}
                  title={t("navigation.signOut")}
                  aria-label={t("navigation.signOut")}
                  className="rounded-lg p-2 text-muted-foreground transition-colors hover:bg-destructive/10 hover:text-destructive md:hidden cursor-pointer shrink-0"
                >
                  <LogOut className="h-5 w-5" />
                </button>
                <button
                  type="button"
                  onClick={() => navigate({ to: "/settings", search: { tab: "profile" } })}
                  title={t("navigation.personalInfo")}
                  aria-label={t("navigation.personalInfo")}
                  className="flex items-center gap-2 rounded-full p-0.5 text-sm text-muted-foreground transition-colors hover:text-foreground cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-gold shrink-0"
                >
                  <Avatar
                    name={profile ? `${profile.firstName} ${profile.lastName}` : user?.email}
                    avatarUrl={profile?.avatarUrl}
                    size={28}
                  />
                  <span className="hidden max-w-28 truncate lg:inline">
                    {profile ? `${profile.firstName} ${profile.lastName}`.trim() : user?.email}
                  </span>
                </button>
              </div>
            </div>
            <div className="flex gap-1 overflow-x-auto border-t border-border/40 px-2 py-2 md:hidden">
              <AdminMobileNav />
            </div>
          </header>
        </div>
        <main className="mx-auto max-w-7xl px-4 py-6 lg:px-8">{children}</main>
        {showAccountDetails && <AccountDetailsModal onClose={() => setShowAccountDetails(false)} />}
      </div>
    </div>
  );
}

function AdminMobileNav() {
  const { pathname } = useLocation();
  const items = adminGroups.flatMap((group) => group.items);
  return (
    <>
      {items.map((item) => {
        const isExact = item.to === "/admin";
        const active = isExact ? pathname === item.to : pathname.startsWith(item.to);
        return (
          <Link
            key={item.to}
            to={item.to}
            className={`shrink-0 rounded-full px-3 py-1.5 text-xs font-semibold ${
              active ? "bg-gold/15 text-gold" : "text-muted-foreground"
            }`}
          >
            {item.label}
          </Link>
        );
      })}
    </>
  );
}

function ImpersonationBannerSlot() {
  const [state] = useState(() => impersonationStorage.get());
  if (!state) return null;
  return <ImpersonationBanner state={state} />;
}
