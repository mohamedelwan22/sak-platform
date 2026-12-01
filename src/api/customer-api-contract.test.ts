/**
 * Static API-contract test.
 *
 * Every `apiClient` request the customer UI makes must map to a route the
 * backend actually serves. This catches frontend/backend drift (the original
 * `GET /admin/customers/:id` 404, phantom `holdings`/`investmentRequests`
 * admin endpoints, typo'd paths) at test time, without a running server.
 */
import { readFileSync } from "node:fs";
import { fileURLToPath } from "node:url";
import { describe, expect, it } from "vitest";

const frontendSource = readFileSync(
  fileURLToPath(new URL("./customer.api.ts", import.meta.url)),
  "utf8",
);

const backendSource = readFileSync(
  fileURLToPath(
    new URL("../../server/src/modules/admin/routes/customer-routes.ts", import.meta.url),
  ),
  "utf8",
);

type Endpoint = { method: string; path: string };

/** Split a path into normalized segments; dynamic segments collapse to `*`. */
function segments(path: string): string[] {
  return path
    .split("/")
    .filter((segment) => segment.length > 0)
    .map((segment) =>
      segment.startsWith(":") || (segment.startsWith("${") && segment.endsWith("}"))
        ? "*"
        : segment,
    );
}

/** Frontend `base(id)` expands to `/admin/customers/${id}`. */
const FRONTEND_BASE = "/admin/customers/*";

function extractFrontendEndpoints(source: string): Endpoint[] {
  const endpoints: Endpoint[] = [];
  const re = /apiClient\s*\.(get|post|patch)\s*\(\s*(?:`([^`]+)`|(base\(id\)))/g;
  let match: RegExpExecArray | null;
  while ((match = re.exec(source)) !== null) {
    const method = match[1];
    let path: string;
    if (match[3]) {
      // apiClient.get(base(id)) — no suffix.
      path = FRONTEND_BASE;
    } else {
      const raw = match[2] ?? "";
      if (!raw.includes("${base(id)}")) continue; // e.g. openProtectedDocument(path)
      path = raw.replace(/\$\{base\(id\)\}/g, FRONTEND_BASE);
    }
    endpoints.push({ method, path });
  }
  return endpoints;
}

function extractBackendEndpoints(source: string): Endpoint[] {
  const endpoints: Endpoint[] = [];
  const re = /router\.(get|post|patch|delete|put)\s*\(\s*"([^"]+)"/g;
  let match: RegExpExecArray | null;
  while ((match = re.exec(source)) !== null) {
    // Router is mounted at `/api/v1/admin/customers`.
    const path = `/admin/customers${match[2]}`;
    endpoints.push({ method: match[1], path });
  }
  return endpoints;
}

function key(endpoint: Endpoint): string {
  return `${endpoint.method.toUpperCase()} ${segments(endpoint.path).join("/")}`;
}

describe("customer API contract", () => {
  const frontend = extractFrontendEndpoints(frontendSource);
  const backend = extractBackendEndpoints(backendSource);

  it("finds frontend calls and backend routes to compare", () => {
    expect(frontend.length).toBeGreaterThan(15);
    expect(backend.length).toBeGreaterThan(15);
  });

  it("every customer UI request maps to a real backend route", () => {
    const backendKeys = new Set(backend.map(key));
    const missing = frontend.filter((endpoint) => !backendKeys.has(key(endpoint)));
    expect(missing).toEqual([]);
  });

  it("does not reference the removed phantom admin endpoints", () => {
    expect(frontendSource).not.toMatch(/adminPhase04Api\.holdings/);
    expect(frontendSource).not.toMatch(/adminPhase04Api\.investmentRequests/);
    expect(frontendSource).not.toMatch(/\/admin\/holdings/);
  });

  it("document/proof reads go through the customer-scoped routes, not raw file URLs", () => {
    const docs = frontend.filter((endpoint) => /kyc\/\*\/document|proof/.test(endpoint.path));
    expect(docs.length).toBeGreaterThan(0);
    for (const endpoint of docs) {
      expect(endpoint.path.startsWith(FRONTEND_BASE)).toBe(true);
    }
  });
});
