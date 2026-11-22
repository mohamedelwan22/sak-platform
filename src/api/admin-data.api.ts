import { apiClient } from "./client";

export const adminDataApi = {
  stats: () => apiClient.get("/admin/stats"),

  kycList: (params?: { status?: string; page?: number; limit?: number }) =>
    apiClient.get("/admin/kyc", { params }),
  kycApprove: (id: string) => apiClient.post(`/admin/kyc/${id}/approve`),
  kycReject: (id: string, data?: { adminNotes?: string }) =>
    apiClient.post(`/admin/kyc/${id}/reject`, data),

  paymentList: (params?: { type?: string; status?: string; page?: number; limit?: number }) =>
    apiClient.get("/admin/payments", { params }),
  paymentApprove: (id: string) => apiClient.post(`/admin/payments/${id}/approve`),
  paymentReject: (id: string, data?: { adminNotes?: string }) =>
    apiClient.post(`/admin/payments/${id}/reject`, data),

  landList: (params?: {
    search?: string;
    status?: string;
    assetType?: string;
    projectId?: string;
    page?: number;
    limit?: number;
  }) => apiClient.get("/lands", { params }),
  landGetById: (id: string) => apiClient.get(`/lands/${id}`),
  landSave: (data: Record<string, unknown>) => apiClient.post("/lands", data),
  landUpdate: (id: string, data: Record<string, unknown>) => apiClient.put(`/lands/${id}`, data),
  landDelete: (id: string) => apiClient.delete(`/lands/${id}`),

  chartData: () => apiClient.get("/admin/chart-data"),
  activity: (params?: { page?: number; limit?: number }) =>
    apiClient.get("/admin/activity", { params }),
  exportCsv: (entity: string, params?: Record<string, string>) =>
    apiClient.get(`/admin/export/${entity}`, { params, responseType: "blob" }),

  projectList: (params?: { search?: string; status?: string; page?: number; limit?: number }) =>
    apiClient.get("/projects", { params }),
  projectGetById: (id: string) => apiClient.get(`/projects/${id}`),
  projectSave: (data: Record<string, unknown>) => apiClient.post("/projects", data),
  projectUpdate: (id: string, data: Record<string, unknown>) =>
    apiClient.put(`/projects/${id}`, data),
  projectDelete: (id: string) => apiClient.delete(`/projects/${id}`),

  goldList: (params?: { page?: number; limit?: number }) => apiClient.get("/gold", { params }),
  goldLatest: () => apiClient.get("/gold/latest"),
  goldHistory: (params?: { period?: string }) => apiClient.get("/gold/history", { params }),
  goldStatistics: (params?: { period?: string }) => apiClient.get("/gold/statistics", { params }),
  goldCreate: (data: Record<string, unknown>) => apiClient.post("/gold", data),
  goldDelete: (id: string) => apiClient.delete(`/gold/${id}`),

  marketStatus: () => apiClient.get("/market/admin/status"),
  marketRefresh: () => apiClient.post("/market/admin/refresh"),
  marketOverride: (data: { pricePerOunce: number; reason: string; sourceUpdatedAt?: string }) =>
    apiClient.post("/market/admin/override", data),

  sakConfigCurrent: () => apiClient.get("/sak/current"),
  sakConfigAll: () => apiClient.get("/sak/all"),
  sakConfigSave: (data: Record<string, unknown>) => apiClient.post("/sak", data),
  sakConfigUpdate: (id: string, data: Record<string, unknown>) => apiClient.put(`/sak/${id}`, data),
  sakConfigDelete: (id: string) => apiClient.delete(`/sak/${id}`),

  holdingsSummary: () => apiClient.get("/holdings/portfolio-summary"),

  profitDistributions: (params?: { landId?: string; page?: number; limit?: number }) =>
    apiClient.get("/profit-distributions", { params }),
  profitDistributionPreview: (landId: string, totalProfitUsd: number) =>
    apiClient.get("/profit-distributions/preview", { params: { landId, totalProfitUsd } }),
  profitDistributionCreate: (data: {
    landId: string;
    totalProfitUsd: number;
    periodStart: string;
    periodEnd: string;
    payouts: Array<{
      userId: string;
      holdingId: string;
      ownershipPercent: number;
      payoutUsd: number;
      payoutSak: number;
    }>;
  }) => apiClient.post("/profit-distributions", data),
  profitDistributionById: (id: string) => apiClient.get(`/profit-distributions/${id}`),
  profitPayouts: (params?: { distributionId?: string; page?: number; limit?: number }) =>
    apiClient.get("/profit-distributions/payouts", { params }),

  assetTypesList: (params?: { page?: number; limit?: number; includeFields?: boolean }) =>
    apiClient.get("/cms/asset-types", { params }),
  assetTypeGet: (idOrSlug: string) => apiClient.get(`/cms/asset-types/${idOrSlug}`),

  assetFieldValuesGet: (landId: string) => apiClient.get(`/cms/asset-field-values/${landId}`),
  adminAssetFieldValuesGet: (landId: string) =>
    apiClient.get(`/cms/admin/asset-field-values/${landId}`),
  assetFieldValuesSave: (landId: string, values: Record<string, unknown>) =>
    apiClient.put(`/cms/asset-field-values/${landId}`, { values }),

  assetTypeCreate: (data: Record<string, unknown>) => apiClient.post("/cms/asset-types", data),
  assetTypeUpdate: (id: string, data: Record<string, unknown>) =>
    apiClient.patch(`/cms/asset-types/${id}`, data),
  assetTypeSetActive: (id: string, isActive: boolean) =>
    apiClient.post(`/cms/asset-types/${id}/activate`, { isActive }),
  assetTypeArchive: (id: string) => apiClient.post(`/cms/asset-types/${id}/archive`),

  assetFieldsList: (typeId: string, params?: { includeArchived?: boolean }) =>
    apiClient.get(`/cms/asset-types/${typeId}/fields`, { params }),
  assetFieldCreate: (typeId: string, data: Record<string, unknown>) =>
    apiClient.post(`/cms/asset-types/${typeId}/fields`, data),
  assetFieldUpdate: (fieldId: string, data: Record<string, unknown>) =>
    apiClient.patch(`/cms/fields/${fieldId}`, data),
  assetFieldArchive: (fieldId: string) => apiClient.post(`/cms/fields/${fieldId}/archive`),
  assetFieldsReorder: (typeId: string, fields: Array<{ id: string; sortOrder: number }>) =>
    apiClient.post(`/cms/asset-types/${typeId}/fields/reorder`, { fields }),

  uploadLandGallery: (landId: string, files: File[]) => {
    const formData = new FormData();
    for (const file of files) formData.append("files", file);
    return apiClient.post(`/media/lands/${landId}/gallery`, formData);
  },
  uploadLandDocuments: (landId: string, files: File[]) => {
    const formData = new FormData();
    for (const file of files) formData.append("files", file);
    return apiClient.post(`/media/lands/${landId}/documents`, formData);
  },
};
