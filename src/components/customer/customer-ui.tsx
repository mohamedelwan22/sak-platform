import { useState, type ReactNode } from "react";
import type { LucideIcon } from "lucide-react";
import { AlertTriangle, RefreshCw } from "lucide-react";
import { getLanguage, t } from "@/i18n";
import { extractErrorMessage } from "@/lib/apiError";
import { cn } from "@/lib/utils";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { EmptyState, Pagination, Spinner } from "@/components/shared/ui-kit";

/* ── data-state contracts shared by the route and the presentational panels ── */

export interface QueryState<T> {
  data: T | undefined;
  isLoading: boolean;
  isError: boolean;
  error?: unknown;
  refetch: () => void;
}

export interface ListState<T> {
  rows: T[];
  total: number;
  page: number;
  totalPages: number;
  isLoading: boolean;
  isError: boolean;
  error?: unknown;
  refetch: () => void;
  onPage: (page: number) => void;
}

export function queryState<T>(input: {
  data: T | undefined;
  isLoading: boolean;
  isError: boolean;
  error?: unknown;
  refetch: () => void;
}): QueryState<T> {
  return input;
}

/** Pick the localized display name for a land/asset row. */
export function localizedTitle(row: { titleEn?: string | null; titleAr?: string | null }): string {
  const ar = getLanguage() === "ar";
  return (ar ? row.titleAr || row.titleEn : row.titleEn || row.titleAr) || "—";
}

/* ── layout ────────────────────────────────────────────────────────────────── */

export function Panel({
  title,
  description,
  actions,
  children,
  className,
}: {
  title?: string;
  description?: string;
  actions?: ReactNode;
  children: ReactNode;
  className?: string;
}) {
  return (
    <section className={cn("card-luxe p-5", className)}>
      {(title || actions) && (
        <div className="mb-4 flex flex-wrap items-start justify-between gap-3">
          <div>
            {title && <h3 className="text-base font-bold text-foreground">{title}</h3>}
            {description && <p className="mt-1 text-xs text-muted-foreground">{description}</p>}
          </div>
          {actions && <div className="flex flex-wrap items-center gap-2">{actions}</div>}
        </div>
      )}
      {children}
    </section>
  );
}

export function ErrorPanel({ error, onRetry }: { error?: unknown; onRetry?: () => void }) {
  return (
    <div className="rounded-2xl border border-destructive/40 bg-destructive/10 p-5">
      <div className="flex items-start gap-3">
        <AlertTriangle className="mt-0.5 h-5 w-5 shrink-0 text-destructive" />
        <div className="min-w-0 flex-1">
          <p className="font-semibold text-destructive">{t("adminCustomer.error.title")}</p>
          <p className="mt-1 break-words text-sm text-muted-foreground">
            {extractErrorMessage(error, t("adminCustomer.error.body"))}
          </p>
          {onRetry && (
            <Button
              type="button"
              variant="outline"
              size="sm"
              className="mt-3"
              onClick={() => onRetry()}
            >
              <RefreshCw className="h-4 w-4" />
              {t("adminCustomer.retry")}
            </Button>
          )}
        </div>
      </div>
    </div>
  );
}

/**
 * Renders loading / failure / empty states before children.
 * A failed request NEVER renders the empty state: a load error and "no records"
 * are different facts, and conflating them hides outages.
 */
export function QueryStateView<T>({
  state,
  isEmpty,
  emptyIcon,
  emptyTitle,
  emptyDescription,
  emptyAction,
  children,
}: {
  state: QueryState<T>;
  isEmpty?: boolean;
  emptyIcon?: LucideIcon;
  emptyTitle?: string;
  emptyDescription?: string;
  emptyAction?: ReactNode;
  children: (data: T) => ReactNode;
}) {
  if (state.isError) {
    return <ErrorPanel error={state.error} onRetry={state.refetch} />;
  }
  if (state.isLoading && state.data === undefined) {
    return <Spinner />;
  }
  if (isEmpty) {
    return (
      <EmptyState
        icon={emptyIcon}
        title={emptyTitle ?? t("adminCustomer.empty.title")}
        description={emptyDescription ?? t("adminCustomer.empty.hint")}
        action={emptyAction}
      />
    );
  }
  return <>{state.data === undefined ? null : children(state.data)}</>;
}

/** Wraps a list panel: loading/error/empty plus server-side pagination. */
export function ListPanel<T>({
  state,
  isEmpty,
  emptyIcon,
  emptyTitle,
  emptyDescription,
  emptyAction,
  children,
}: {
  state: ListState<T>;
  isEmpty?: boolean;
  emptyIcon?: LucideIcon;
  emptyTitle?: string;
  emptyDescription?: string;
  emptyAction?: ReactNode;
  children: (data: T[]) => ReactNode;
}) {
  if (state.isError) {
    return <ErrorPanel error={state.error} onRetry={state.refetch} />;
  }
  if (state.isLoading && state.rows.length === 0) {
    return <Spinner />;
  }
  if (isEmpty ?? state.rows.length === 0) {
    return (
      <EmptyState
        icon={emptyIcon}
        title={emptyTitle ?? t("adminCustomer.empty.title")}
        description={emptyDescription ?? t("adminCustomer.empty.hint")}
        action={emptyAction}
      />
    );
  }
  return (
    <>
      {state.isLoading && (
        <p className="mb-2 text-xs text-muted-foreground">{t("common.loading")}</p>
      )}
      {children(state.rows)}
      <Pagination
        page={state.page}
        totalPages={state.totalPages}
        total={state.total}
        onPage={state.onPage}
      />
    </>
  );
}

/* ── small display atoms ───────────────────────────────────────────────────── */

export function InfoRow({
  label,
  value,
  mono,
  gold,
}: {
  label: string;
  value: ReactNode;
  mono?: boolean;
  gold?: boolean;
}) {
  return (
    <div className="flex flex-wrap items-baseline justify-between gap-x-4 gap-y-1 border-b border-border/40 py-2 last:border-0">
      <span className="text-sm text-muted-foreground">{label}</span>
      <span
        className={cn(
          "text-sm font-semibold break-words text-foreground",
          mono && "num",
          gold && "text-gold",
        )}
      >
        {value}
      </span>
    </div>
  );
}

export function MiniStat({
  label,
  value,
  tone = "default",
}: {
  label: string;
  value: ReactNode;
  tone?: "default" | "gold" | "success" | "warning" | "danger";
}) {
  const toneCls: Record<string, string> = {
    default: "text-foreground",
    gold: "text-gold",
    success: "text-success",
    warning: "text-warning",
    danger: "text-destructive",
  };
  return (
    <div className="rounded-xl border border-border/60 bg-secondary/30 p-3">
      <p className="text-xs text-muted-foreground">{label}</p>
      <p className={cn("num mt-1 text-lg font-bold", toneCls[tone])}>{value}</p>
    </div>
  );
}

export const tableCls = "w-full min-w-[640px] text-sm";
export const thCls =
  "whitespace-nowrap px-3 py-2 text-start text-xs font-semibold uppercase tracking-wide text-muted-foreground";
export const tdCls = "px-3 py-2 align-top text-foreground";

export function TableWrap({ children }: { children: ReactNode }) {
  return (
    <div className="-mx-2 overflow-x-auto px-2">
      <table className={tableCls}>{children}</table>
    </div>
  );
}

export const selectCls =
  "h-9 rounded-md border border-input bg-transparent px-3 text-sm text-foreground focus-visible:outline-none focus-visible:ring-1 focus-visible:ring-ring";

/* ── profile field editing ─────────────────────────────────────────────────── */

export function TextField({
  id,
  label,
  value,
  onChange,
  disabled,
}: {
  id: string;
  label: string;
  value: string;
  onChange: (value: string) => void;
  disabled?: boolean;
}) {
  return (
    <div className="space-y-1">
      <Label htmlFor={id} className="text-xs text-muted-foreground">
        {label}
      </Label>
      <Input
        id={id}
        value={value}
        disabled={disabled}
        onChange={(event) => onChange(event.target.value)}
      />
    </div>
  );
}

/* ── confirmation / reason dialog ──────────────────────────────────────────── */

export interface ReasonDialogProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  title: string;
  description?: string;
  reasonLabel?: string;
  placeholder?: string;
  required?: boolean;
  confirmLabel?: string;
  destructive?: boolean;
  /** Return a promise so the dialog can stay open and show the server error. */
  onConfirm: (reason: string) => Promise<void> | void;
}

export function ReasonDialog({
  open,
  onOpenChange,
  title,
  description,
  reasonLabel,
  placeholder,
  required,
  confirmLabel,
  destructive,
  onConfirm,
}: ReasonDialogProps) {
  const [reason, setReason] = useState("");
  const [pending, setPending] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const submit = async () => {
    const value = reason.trim();
    if (required && !value) {
      setError(t("adminCustomer.dialog.reasonRequired"));
      return;
    }
    setPending(true);
    setError(null);
    try {
      await onConfirm(value);
      setReason("");
      onOpenChange(false);
    } catch (err) {
      setError(extractErrorMessage(err, t("adminCustomer.dialog.failed")));
    } finally {
      setPending(false);
    }
  };

  return (
    <Dialog
      open={open}
      onOpenChange={(next) => {
        if (!pending) {
          if (!next) setError(null);
          onOpenChange(next);
        }
      }}
    >
      <DialogContent>
        <DialogHeader>
          <DialogTitle>{title}</DialogTitle>
          {description && <DialogDescription>{description}</DialogDescription>}
        </DialogHeader>
        <div className="space-y-1">
          <Label htmlFor="admin-customer-reason" className="text-xs text-muted-foreground">
            {reasonLabel ?? t("adminCustomer.dialog.reason")}
            {required ? "" : ` (${t("common.optional")})`}
          </Label>
          <Textarea
            id="admin-customer-reason"
            value={reason}
            placeholder={placeholder ?? t("adminCustomer.dialog.reasonPlaceholder")}
            onChange={(event) => setReason(event.target.value)}
            maxLength={1000}
            disabled={pending}
          />
          {error && <p className="text-xs font-semibold text-destructive">{error}</p>}
        </div>
        <DialogFooter>
          <Button
            type="button"
            variant="outline"
            onClick={() => onOpenChange(false)}
            disabled={pending}
          >
            {t("common.cancel")}
          </Button>
          <Button
            type="button"
            variant={destructive ? "destructive" : "default"}
            onClick={submit}
            disabled={pending}
          >
            {confirmLabel ?? t("common.confirm")}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}

/** Local state controller for a single reason dialog used by one panel row action. */
export function useReasonDialog<T>() {
  const [target, setTarget] = useState<T | null>(null);
  return {
    target,
    open: (value: T) => setTarget(value),
    close: () => setTarget(null),
    isOpen: target !== null,
  };
}
