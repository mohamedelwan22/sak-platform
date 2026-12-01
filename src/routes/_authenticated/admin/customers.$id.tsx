import { createFileRoute, useParams } from "@tanstack/react-router";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { useMemo, useState } from "react";
import { toast } from "sonner";
import type { UseQueryResult } from "@tanstack/react-query";
import { ShieldAlert } from "lucide-react";
import { PortalShell } from "@/components/PortalShell";
import { useAuth } from "@/hooks/useAuth";
import { usePermissions } from "@/hooks/usePermissions";
import { t } from "@/i18n";
import { extractErrorMessage } from "@/lib/apiError";
import { impersonationStorage } from "@/lib/impersonationStorage";
import {
  customerApi,
  openProtectedDocument,
  type CustomerCertificate,
  type CustomerHolding,
  type CustomerInvestmentRequest,
  type CustomerKyc,
  type CustomerListResult,
  type CustomerNotification,
  type CustomerOrder,
  type CustomerOverview,
  type CustomerPaymentRequest,
  type CustomerProfitPayout,
  type CustomerSupportTicketDetail,
  type CustomerSupportTicketSummary,
  type CustomerTransaction,
  type CustomerWallet,
} from "@/api/customer.api";
import {
  ActivityPanel,
  CustomerHeader,
  DocumentsPanel,
  InvestmentRequestsPanel,
  InvestmentsPanel,
  KycPanel,
  NotificationsPanel,
  OverviewPanel,
  PaymentsPanel,
  ProfilePanel,
  ProfitsPanel,
  SupportPanel,
  TransactionsPanel,
  WalletPanel,
} from "@/components/customer/customer-panels";
import {
  CustomerWorkspace,
  CUSTOMER_TABS,
  type CustomerTabId,
} from "@/components/customer/customer-workspace";
import { queryState, type ListState } from "@/components/customer/customer-ui";
import type { CustomerActivity } from "@/api/customer.api";

export const Route = createFileRoute("/_authenticated/admin/customers/$id")({
  component: AdminCustomerWorkspace,
});

const PAGE_SIZE = 20;

/** Build a `ListState` from a paginated query without losing the server's paging facts. */
function toListState<T>(
  query: UseQueryResult<CustomerListResult<T>>,
  page: number,
  onPage: (page: number) => void,
): ListState<T> {
  const pagination = query.data?.pagination;
  return {
    rows: query.data?.rows ?? [],
    total: pagination?.total ?? 0,
    page: pagination?.page ?? page,
    totalPages: Math.max(1, pagination?.totalPages ?? 1),
    isLoading: query.isLoading,
    isError: query.isError,
    error: query.error,
    refetch: () => {
      void query.refetch();
    },
    onPage,
  };
}

function AdminCustomerWorkspace() {
  const { id } = useParams({ from: "/_authenticated/admin/customers/$id" });
  const queryClient = useQueryClient();
  const { user } = useAuth();
  const { data: permissions, isLoading: permissionsLoading } = usePermissions(user?.id);
  const impersonating = useMemo(() => impersonationStorage.isActive(), []);

  const [activeTab, setActiveTab] = useState<CustomerTabId>("overview");
  const [pages, setPages] = useState<Record<string, number>>({});
  const [txFilter, setTxFilter] = useState({ type: "", status: "" });
  const [payFilter, setPayFilter] = useState({ type: "", status: "" });
  const [notifFilter, setNotifFilter] = useState<"all" | "read" | "unread">("all");
  const [activityFilter, setActivityFilter] = useState({ entityType: "" });
  const [ticketId, setTicketId] = useState<string | null>(null);

  const isSuperAdmin = user?.role === "super_admin";
  const can = (permission: string): boolean =>
    isSuperAdmin || (permissions ? permissions.includes(permission) : false);
  const canUpdateCustomer = can("customers.update");
  const canUpdateKyc = can("kyc.update");
  const canUpdatePayments = can("payments.update");
  const canUpdateInvestments = can("investments.update");
  const canCreateNotifications = can("notifications.create");

  const pageOf = (key: string) => pages[key] ?? 1;
  const setPageOf = (key: string) => (page: number) =>
    setPages((prev) => ({ ...prev, [key]: page }));

  // ── queries ────────────────────────────────────────────────────────────────
  const overviewQuery = useQuery({
    queryKey: ["admin-customer", id, "overview"],
    queryFn: () => customerApi.overview(id),
    enabled: !!id && !impersonating,
  });

  const walletQuery = useQuery({
    queryKey: ["admin-customer", id, "wallet"],
    queryFn: () => customerApi.wallet(id),
    enabled: !!id && !impersonating && activeTab === "wallet",
  });

  const holdingsQuery = useQuery({
    queryKey: ["admin-customer", id, "holdings", pageOf("holdings")],
    queryFn: () => customerApi.holdings(id, { page: pageOf("holdings"), limit: PAGE_SIZE }),
    enabled: !!id && !impersonating && activeTab === "investments",
  });

  const ordersQuery = useQuery({
    queryKey: ["admin-customer", id, "orders", pageOf("orders")],
    queryFn: () => customerApi.orders(id, { page: pageOf("orders"), limit: PAGE_SIZE }),
    enabled: !!id && !impersonating && activeTab === "investments",
  });

  const requestsQuery = useQuery({
    queryKey: ["admin-customer", id, "investment-requests", pageOf("requests")],
    queryFn: () =>
      customerApi.investmentRequests(id, { page: pageOf("requests"), limit: PAGE_SIZE }),
    enabled: !!id && !impersonating && activeTab === "investmentRequests",
  });

  const transactionsQuery = useQuery({
    queryKey: ["admin-customer", id, "transactions", pageOf("transactions"), txFilter],
    queryFn: () =>
      customerApi.transactions(id, {
        page: pageOf("transactions"),
        limit: PAGE_SIZE,
        type: txFilter.type || undefined,
        status: txFilter.status || undefined,
      }),
    enabled: !!id && !impersonating && activeTab === "transactions",
  });

  const paymentsQuery = useQuery({
    queryKey: ["admin-customer", id, "payments", pageOf("payments"), payFilter],
    queryFn: () =>
      customerApi.paymentRequests(id, {
        page: pageOf("payments"),
        limit: PAGE_SIZE,
        type: payFilter.type || undefined,
        status: payFilter.status || undefined,
      }),
    enabled: !!id && !impersonating && activeTab === "payments",
  });

  const kycQuery = useQuery({
    queryKey: ["admin-customer", id, "kyc", pageOf("kyc")],
    queryFn: () => customerApi.kyc(id, { page: pageOf("kyc"), limit: PAGE_SIZE }),
    enabled: !!id && !impersonating && activeTab === "kyc",
  });

  const profitsQuery = useQuery({
    queryKey: ["admin-customer", id, "profits", pageOf("profits")],
    queryFn: () => customerApi.profitPayouts(id, { page: pageOf("profits"), limit: PAGE_SIZE }),
    enabled: !!id && !impersonating && activeTab === "profits",
  });

  const notificationsQuery = useQuery({
    queryKey: ["admin-customer", id, "notifications", pageOf("notifications"), notifFilter],
    queryFn: () =>
      customerApi.notifications(id, {
        page: pageOf("notifications"),
        limit: PAGE_SIZE,
        isRead: notifFilter === "all" ? undefined : notifFilter === "read" ? "true" : "false",
      }),
    enabled: !!id && !impersonating && activeTab === "notifications",
  });

  const supportQuery = useQuery({
    queryKey: ["admin-customer", id, "support", pageOf("support")],
    queryFn: () => customerApi.supportTickets(id, { page: pageOf("support"), limit: PAGE_SIZE }),
    enabled: !!id && !impersonating && activeTab === "support",
  });

  const ticketQuery = useQuery({
    queryKey: ["admin-customer", id, "support", "ticket", ticketId],
    queryFn: () => customerApi.supportTicket(id, ticketId!),
    enabled: !!id && !impersonating && activeTab === "support" && !!ticketId,
  });

  const certificatesQuery = useQuery({
    queryKey: ["admin-customer", id, "certificates", pageOf("documents")],
    queryFn: () => customerApi.certificates(id, { page: pageOf("documents"), limit: PAGE_SIZE }),
    enabled: !!id && !impersonating && activeTab === "documents",
  });

  const activityQuery = useQuery({
    queryKey: ["admin-customer", id, "activity", pageOf("activity"), activityFilter],
    queryFn: () =>
      customerApi.activity(id, {
        page: pageOf("activity"),
        limit: PAGE_SIZE,
        entityType: activityFilter.entityType || undefined,
      }),
    enabled: !!id && !impersonating && activeTab === "activity",
  });

  const invalidateCustomer = () => {
    void queryClient.invalidateQueries({ queryKey: ["admin-customer", id] });
  };

  // ── mutations ──────────────────────────────────────────────────────────────
  const statusMutation = useMutation({
    mutationFn: ({ status, reason }: { status: string; reason: string }) =>
      customerApi.updateStatus(id, status, reason || undefined),
    onSuccess: () => {
      toast.success(t("adminCustomer.toast.statusUpdated"));
      invalidateCustomer();
    },
  });

  const profileMutation = useMutation({
    mutationFn: (patch: Record<string, unknown>) => customerApi.updateProfile(id, patch),
    onSuccess: () => {
      toast.success(t("adminCustomer.toast.profileUpdated"));
      invalidateCustomer();
    },
  });

  const kycApproveMutation = useMutation({
    mutationFn: ({ kycId, reason }: { kycId: string; reason?: string }) =>
      customerApi.approveKyc(id, kycId, reason),
    onSuccess: () => {
      toast.success(t("adminCustomer.toast.kycApproved"));
      invalidateCustomer();
    },
  });

  const kycRejectMutation = useMutation({
    mutationFn: ({ kycId, reason }: { kycId: string; reason: string }) =>
      customerApi.rejectKyc(id, kycId, reason),
    onSuccess: () => {
      toast.success(t("adminCustomer.toast.kycRejected"));
      invalidateCustomer();
    },
  });

  const paymentApproveMutation = useMutation({
    mutationFn: ({ paymentId, reason }: { paymentId: string; reason?: string }) =>
      customerApi.approvePayment(id, paymentId, reason),
    onSuccess: () => {
      toast.success(t("adminCustomer.toast.paymentApproved"));
      invalidateCustomer();
    },
  });

  const paymentRejectMutation = useMutation({
    mutationFn: ({ paymentId, reason }: { paymentId: string; reason: string }) =>
      customerApi.rejectPayment(id, paymentId, reason),
    onSuccess: () => {
      toast.success(t("adminCustomer.toast.paymentRejected"));
      invalidateCustomer();
    },
  });

  const investmentDecisionMutation = useMutation({
    mutationFn: ({
      requestId,
      status,
      note,
    }: {
      requestId: string;
      status: string;
      note?: string;
    }) => customerApi.decideInvestment(id, requestId, status, note),
    onSuccess: () => {
      toast.success(t("adminCustomer.toast.investmentUpdated"));
      invalidateCustomer();
    },
  });

  const confirmPaymentMutation = useMutation({
    mutationFn: ({ requestId, note }: { requestId: string; note?: string }) =>
      customerApi.confirmInvestmentPayment(id, requestId, note),
    onSuccess: () => {
      toast.success(t("adminCustomer.toast.paymentConfirmed"));
      invalidateCustomer();
    },
  });

  const rejectPaymentMutation = useMutation({
    mutationFn: ({ requestId, note }: { requestId: string; note: string }) =>
      customerApi.rejectInvestmentPayment(id, requestId, note),
    onSuccess: () => {
      toast.success(t("adminCustomer.toast.paymentRejected"));
      invalidateCustomer();
    },
  });

  const notificationMutation = useMutation({
    mutationFn: (input: { title: string; message: string; type: string; reason: string }) =>
      customerApi.sendNotification(id, input),
    onSuccess: () => {
      toast.success(t("adminCustomer.toast.notificationSent"));
      invalidateCustomer();
    },
  });

  const replyMutation = useMutation({
    mutationFn: ({ targetId, message }: { targetId: string; message: string }) =>
      customerApi.replySupport(id, targetId, message),
    onSuccess: () => {
      toast.success(t("adminCustomer.toast.replySent"));
      invalidateCustomer();
    },
  });

  const supportStatusMutation = useMutation({
    mutationFn: ({
      targetId,
      status,
      reason,
    }: {
      targetId: string;
      status: string;
      reason: string;
    }) => customerApi.updateSupportStatus(id, targetId, status, reason || undefined),
    onSuccess: () => {
      toast.success(t("adminCustomer.toast.ticketUpdated"));
      invalidateCustomer();
    },
  });

  /** Resolve an admin-only file URL and open it with the staff bearer token. */
  const openFile = async (load: () => Promise<string>) => {
    try {
      const url = await load();
      await openProtectedDocument(url);
    } catch (error) {
      toast.error(extractErrorMessage(error, t("adminCustomer.toast.fileFailed")));
    }
  };

  // ── derived view data ──────────────────────────────────────────────────────
  const visibleTabs = CUSTOMER_TABS.filter((tab) =>
    tab.permission === null || permissionsLoading || isSuperAdmin
      ? true
      : (permissions?.includes(tab.permission) ?? false),
  );
  const effectiveTab = visibleTabs.some((tab) => tab.id === activeTab)
    ? activeTab
    : (visibleTabs[0]?.id ?? "overview");

  const overviewState = queryState<CustomerOverview>({
    data: overviewQuery.data,
    isLoading: overviewQuery.isLoading,
    isError: overviewQuery.isError,
    error: overviewQuery.error,
    refetch: () => {
      void overviewQuery.refetch();
    },
  });

  const supportDetail: ReturnType<typeof queryState<CustomerSupportTicketDetail>> | null = ticketId
    ? queryState<CustomerSupportTicketDetail>({
        data: ticketQuery.data,
        isLoading: ticketQuery.isLoading,
        isError: ticketQuery.isError,
        error: ticketQuery.error,
        refetch: () => {
          void ticketQuery.refetch();
        },
      })
    : null;

  const renderPanel = () => {
    switch (effectiveTab) {
      case "overview":
        return <OverviewPanel state={overviewState} />;
      case "profile":
        return (
          <ProfilePanel
            mode="admin"
            state={overviewState}
            canEdit={canUpdateCustomer}
            onUpdate={async (patch) => {
              await profileMutation.mutateAsync(patch);
            }}
          />
        );
      case "wallet":
        return (
          <WalletPanel
            state={queryState<CustomerWallet | null>({
              data: walletQuery.data,
              isLoading: walletQuery.isLoading,
              isError: walletQuery.isError,
              error: walletQuery.error,
              refetch: () => {
                void walletQuery.refetch();
              },
            })}
          />
        );
      case "investments":
        return (
          <InvestmentsPanel
            holdings={toListState<CustomerHolding>(
              holdingsQuery,
              pageOf("holdings"),
              setPageOf("holdings"),
            )}
            orders={toListState<CustomerOrder>(ordersQuery, pageOf("orders"), setPageOf("orders"))}
          />
        );
      case "investmentRequests":
        return (
          <InvestmentRequestsPanel
            mode="admin"
            state={toListState<CustomerInvestmentRequest>(
              requestsQuery,
              pageOf("requests"),
              setPageOf("requests"),
            )}
            canDecide={canUpdateInvestments}
            onTransition={async (requestId, status, note) => {
              await investmentDecisionMutation.mutateAsync({ requestId, status, note });
            }}
            onConfirmPayment={async (requestId, note) => {
              await confirmPaymentMutation.mutateAsync({ requestId, note });
            }}
            onRejectPayment={async (requestId, note) => {
              await rejectPaymentMutation.mutateAsync({ requestId, note });
            }}
            onViewProof={(requestId) =>
              void openFile(async () => (await customerApi.investmentProof(id, requestId)).url)
            }
          />
        );
      case "transactions":
        return (
          <TransactionsPanel
            state={toListState<CustomerTransaction>(
              transactionsQuery,
              pageOf("transactions"),
              setPageOf("transactions"),
            )}
            filters={txFilter}
            onFiltersChange={(next) => {
              setTxFilter(next);
              setPages((prev) => ({ ...prev, transactions: 1 }));
            }}
          />
        );
      case "payments":
        return (
          <PaymentsPanel
            mode="admin"
            state={toListState<CustomerPaymentRequest>(
              paymentsQuery,
              pageOf("payments"),
              setPageOf("payments"),
            )}
            canDecide={canUpdatePayments}
            filters={payFilter}
            onFiltersChange={(next) => {
              setPayFilter(next);
              setPages((prev) => ({ ...prev, payments: 1 }));
            }}
            onApprove={async (paymentId, reason) => {
              await paymentApproveMutation.mutateAsync({ paymentId, reason });
            }}
            onReject={async (paymentId, reason) => {
              await paymentRejectMutation.mutateAsync({ paymentId, reason });
            }}
            onViewProof={(paymentId) =>
              void openFile(async () => (await customerApi.paymentProof(id, paymentId)).url)
            }
          />
        );
      case "kyc":
        return (
          <KycPanel
            mode="admin"
            state={toListState<CustomerKyc>(kycQuery, pageOf("kyc"), setPageOf("kyc"))}
            canDecide={canUpdateKyc}
            onApprove={async (kycId, reason) => {
              await kycApproveMutation.mutateAsync({ kycId, reason });
            }}
            onReject={async (kycId, reason) => {
              await kycRejectMutation.mutateAsync({ kycId, reason });
            }}
            onViewDocument={(kycId, kind) =>
              void openFile(async () => (await customerApi.kycDocument(id, kycId, kind)).url)
            }
          />
        );
      case "profits":
        return (
          <ProfitsPanel
            state={toListState<CustomerProfitPayout>(
              profitsQuery,
              pageOf("profits"),
              setPageOf("profits"),
            )}
          />
        );
      case "notifications":
        return (
          <NotificationsPanel
            mode="admin"
            state={toListState<CustomerNotification>(
              notificationsQuery,
              pageOf("notifications"),
              setPageOf("notifications"),
            )}
            canSend={canCreateNotifications}
            filter={notifFilter}
            onFilterChange={(next) => {
              setNotifFilter(next);
              setPages((prev) => ({ ...prev, notifications: 1 }));
            }}
            onSend={async (input) => {
              await notificationMutation.mutateAsync(input);
            }}
          />
        );
      case "support":
        return (
          <SupportPanel
            mode="admin"
            state={toListState<CustomerSupportTicketSummary>(
              supportQuery,
              pageOf("support"),
              setPageOf("support"),
            )}
            selectedId={ticketId}
            detail={supportDetail}
            canAct={canUpdateCustomer}
            onSelect={setTicketId}
            onReply={async (targetId, message) => {
              await replyMutation.mutateAsync({ targetId, message });
            }}
            onStatusChange={async (targetId, status, reason) => {
              await supportStatusMutation.mutateAsync({ targetId, status, reason });
            }}
          />
        );
      case "documents":
        return (
          <DocumentsPanel
            state={toListState<CustomerCertificate>(
              certificatesQuery,
              pageOf("documents"),
              setPageOf("documents"),
            )}
            onDownload={(url) => void openFile(async () => url)}
          />
        );
      case "activity":
        return (
          <ActivityPanel
            state={toListState<CustomerActivity>(
              activityQuery,
              pageOf("activity"),
              setPageOf("activity"),
            )}
            filters={activityFilter}
            onFiltersChange={(next) => {
              setActivityFilter(next);
              setPages((prev) => ({ ...prev, activity: 1 }));
            }}
          />
        );
      default:
        return null;
    }
  };

  if (impersonating) {
    return (
      <PortalShell title={t("adminCustomer.pageTitle")}>
        <div className="card-luxe flex items-start gap-3 p-6">
          <ShieldAlert className="mt-0.5 h-6 w-6 shrink-0 text-warning" />
          <div>
            <h1 className="text-lg font-bold text-foreground">
              {t("adminCustomer.impersonation.title")}
            </h1>
            <p className="mt-1 text-sm text-muted-foreground">
              {t("adminCustomer.impersonation.body")}
            </p>
          </div>
        </div>
      </PortalShell>
    );
  }

  return (
    <PortalShell title={t("adminCustomer.pageTitle")}>
      <CustomerWorkspace
        tabs={visibleTabs}
        active={effectiveTab}
        onSelect={setActiveTab}
        header={
          <CustomerHeader
            mode="admin"
            overview={overviewState}
            canManageStatus={canUpdateCustomer}
            onStatusChange={async (status, reason) => {
              await statusMutation.mutateAsync({ status, reason });
            }}
          />
        }
      >
        {renderPanel()}
      </CustomerWorkspace>
    </PortalShell>
  );
}
