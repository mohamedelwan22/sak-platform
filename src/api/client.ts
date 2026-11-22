import axios, {
  type AxiosError,
  type AxiosInstance,
  type InternalAxiosRequestConfig,
  type AxiosResponse,
} from "axios";
import { tokenStorage } from "@/lib/tokenStorage";

const API_BASE_URL = import.meta.env.VITE_API_URL || "http://localhost:3001";
const API_TIMEOUT = 30_000;
const CSRF_HEADER_NAME = "x-csrf-token";
const UNSAFE_METHODS = new Set(["post", "put", "patch", "delete"]);

export const apiClient: AxiosInstance = axios.create({
  baseURL: `${API_BASE_URL}/api/v1`,
  timeout: API_TIMEOUT,
  withCredentials: true,
  headers: {
    "Content-Type": "application/json",
    Accept: "application/json",
  },
});

let isRefreshing = false;
let failedQueue: Array<{
  resolve: (token: string) => void;
  reject: (error: unknown) => void;
}> = [];

function processQueue(error: unknown, token: string | null) {
  for (const prom of failedQueue) {
    if (error || !token) {
      prom.reject(error);
    } else {
      prom.resolve(token);
    }
  }
  failedQueue = [];
}

apiClient.interceptors.request.use(
  (config: InternalAxiosRequestConfig) => {
    const accessToken = tokenStorage.getAccessToken();
    if (accessToken && config.headers) {
      config.headers.Authorization = `Bearer ${accessToken}`;
    }

    const method = (config.method ?? "get").toLowerCase();
    if (UNSAFE_METHODS.has(method) && config.headers && !config.headers[CSRF_HEADER_NAME]) {
      const csrfToken = tokenStorage.getCsrfToken();
      if (csrfToken) {
        config.headers[CSRF_HEADER_NAME] = csrfToken;
      }
    }

    return config;
  },
  (error: AxiosError) => {
    return Promise.reject(error);
  },
);

function isCsrfFailure(error: AxiosError): boolean {
  if (error.response?.status !== 403) return false;
  const body = error.response.data as
    | { error?: { code?: string; message?: string } }
    | undefined;
  const code = body?.error?.code;
  const message = body?.error?.message ?? "";
  return code === "FORBIDDEN" && /csrf token/i.test(message);
}

async function refreshSessionTokens(): Promise<string> {
  const refreshToken = tokenStorage.getRefreshToken();
  if (!refreshToken) {
    throw new Error("No refresh token");
  }

  const { data: response } = await axios.post(
    `${API_BASE_URL}/api/v1/auth/refresh`,
    { refreshToken },
    {
      withCredentials: true,
      headers: { "Content-Type": "application/json" },
    },
  );

  if (response.success && response.data) {
    const {
      accessToken,
      refreshToken: newRefreshToken,
      csrfToken,
    } = response.data as {
      accessToken: string;
      refreshToken: string;
      csrfToken?: string | null;
    };
    tokenStorage.setTokens(accessToken, newRefreshToken, csrfToken);
    return accessToken;
  }

  throw new Error(response.error?.message || "Refresh failed");
}

apiClient.interceptors.response.use(
  (response: AxiosResponse) => {
    return response;
  },
  async (error: AxiosError) => {
    const originalRequest = error.config as InternalAxiosRequestConfig & {
      _retry?: boolean;
      _csrfRetry?: boolean;
    };

    if (isCsrfFailure(error) && !originalRequest._csrfRetry) {
      originalRequest._csrfRetry = true;

      if (isRefreshing) {
        return new Promise<string>((resolve, reject) => {
          failedQueue.push({ resolve, reject });
        })
          .then((token) => {
            if (originalRequest.headers) {
              originalRequest.headers.Authorization = `Bearer ${token}`;
              const csrfToken = tokenStorage.getCsrfToken();
              if (csrfToken) originalRequest.headers[CSRF_HEADER_NAME] = csrfToken;
            }
            return apiClient(originalRequest);
          })
          .catch((err) => Promise.reject(err));
      }

      originalRequest._retry = originalRequest._retry || false;
      isRefreshing = true;
      try {
        const accessToken = await refreshSessionTokens();
        processQueue(null, accessToken);
        if (originalRequest.headers) {
          originalRequest.headers.Authorization = `Bearer ${accessToken}`;
          const csrfToken = tokenStorage.getCsrfToken();
          if (csrfToken) originalRequest.headers[CSRF_HEADER_NAME] = csrfToken;
        }
        return apiClient(originalRequest);
      } catch (refreshError) {
        processQueue(refreshError, null);
        tokenStorage.clearTokens();
        window.location.href = "/auth";
        return Promise.reject(refreshError);
      } finally {
        isRefreshing = false;
      }
    }

    if (error.response?.status === 401 && !originalRequest._retry) {
      if (isRefreshing) {
        return new Promise<string>((resolve, reject) => {
          failedQueue.push({ resolve, reject });
        })
          .then((token) => {
            if (originalRequest.headers) {
              originalRequest.headers.Authorization = `Bearer ${token}`;
            }
            return apiClient(originalRequest);
          })
          .catch((err) => Promise.reject(err));
      }

      originalRequest._retry = true;
      isRefreshing = true;

      const refreshToken = tokenStorage.getRefreshToken();
      if (!refreshToken) {
        isRefreshing = false;
        tokenStorage.clearTokens();
        window.location.href = "/auth";
        return Promise.reject(error);
      }

      try {
        const accessToken = await refreshSessionTokens();
        processQueue(null, accessToken);

        if (originalRequest.headers) {
          originalRequest.headers.Authorization = `Bearer ${accessToken}`;
          const csrfToken = tokenStorage.getCsrfToken();
          if (csrfToken) originalRequest.headers[CSRF_HEADER_NAME] = csrfToken;
        }
        return apiClient(originalRequest);
      } catch (refreshError) {
        processQueue(refreshError, null);
        tokenStorage.clearTokens();
        window.location.href = "/auth";
        return Promise.reject(refreshError);
      } finally {
        isRefreshing = false;
      }
    }

    return Promise.reject(error);
  },
);
