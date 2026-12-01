import { createFileRoute, redirect } from "@tanstack/react-router";

/**
 * Legacy investor detail URL. The customer workspace superseded this page, and
 * the two views drifted (this one called endpoints that no longer exist). Keep
 * the URL working by forwarding it to the single source of truth instead of
 * maintaining a second, silently-broken implementation.
 */
export const Route = createFileRoute("/_authenticated/admin/investors/$id")({
  beforeLoad: ({ params }) => {
    throw redirect({
      to: "/admin/customers/$id",
      params: { id: params.id },
      replace: true,
    });
  },
});
