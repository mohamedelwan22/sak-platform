/** List-envelope parsing for the `/admin/customers/:id/*` list endpoints. */
import { describe, expect, it } from "vitest";
import { parseCustomerListResult } from "./customer.api";

describe("parseCustomerListResult", () => {
  it("reads rows and pagination from the nested { success, data: { data, pagination } } envelope", () => {
    // axios `res.data` = backend body; `res.data.data` = `{ data, pagination }`.
    const result = parseCustomerListResult({
      data: {
        success: true,
        data: {
          data: [{ id: "a" }, { id: "b" }],
          pagination: { page: 2, limit: 20, total: 45, totalPages: 3 },
        },
      },
    } as never);
    expect(result.rows).toHaveLength(2);
    expect(result.pagination).toEqual({ page: 2, limit: 20, total: 45, totalPages: 3 });
  });

  it("keeps server paging facts rather than inferring them", () => {
    const result = parseCustomerListResult({
      data: { data: { data: [], pagination: { page: 1, limit: 20, total: 0, totalPages: 0 } } },
    } as never);
    expect(result.rows).toEqual([]);
    expect(result.pagination.totalPages).toBe(0);
    expect(result.pagination.total).toBe(0);
  });

  it("degrades safely on a malformed payload without inventing rows", () => {
    expect(parseCustomerListResult({} as never).rows).toEqual([]);
    expect(parseCustomerListResult({ data: {} } as never).rows).toEqual([]);
    expect(parseCustomerListResult({ data: { data: { data: null } } } as never).rows).toEqual([]);
    expect(parseCustomerListResult({ data: { data: { data: "nope" } } } as never).rows).toEqual([]);
  });

  it("provides a safe pagination default when paging is absent", () => {
    const result = parseCustomerListResult({
      data: { data: { data: [{ id: "x" }] } },
    } as never);
    expect(result.rows).toHaveLength(1);
    expect(result.pagination).toEqual({ page: 1, limit: 0, total: 0, totalPages: 0 });
  });
});
