import {
  createContext,
  useCallback,
  useEffect,
  useMemo,
  useRef,
  useState,
  type ReactNode,
} from "react";
import { useQueryClient } from "@tanstack/react-query";
import { authApi } from "@/api/auth.api";
import { tokenStorage } from "@/lib/tokenStorage";
import { queryKeys } from "@/lib/queryKeys";
import type {
  AuthContextType,
  AuthState,
  AuthSessionResponse,
  User,
  LoginCredentials,
  RegisterData,
  AuthOutcome,
} from "@/types";
import type { AxiosError } from "axios";

const AuthContext = createContext<AuthContextType | null>(null);

const SESSION_CHECK_INTERVAL = 4 * 60 * 1000;

const INITIAL_STATE: AuthState = {
  user: null,
  isAuthenticated: false,
  isLoading: true,
  isInitialized: false,
  pendingEmail: null,
};

function getErrorCode(error: unknown): string | null {
  const axiosError = error as AxiosError<{ error?: { code?: string } }>;
  return axiosError?.response?.data?.error?.code ?? null;
}

function parseJwtPayload(token: string): { exp?: number } | null {
  try {
    const base64Url = token.split(".")[1];
    if (!base64Url) return null;
    const base64 = base64Url.replace(/-/g, "+").replace(/_/g, "/");
    const jsonPayload = decodeURIComponent(
      atob(base64)
        .split("")
        .map((c) => "%" + ("00" + c.charCodeAt(0).toString(16)).slice(-2))
        .join(""),
    );
    return JSON.parse(jsonPayload);
  } catch {
    return null;
  }
}

function getTokenExpiresAt(token: string): number | null {
  const payload = parseJwtPayload(token);
  if (!payload?.exp) return null;
  return payload.exp * 1000;
}

export function AuthProvider({ children }: { children: ReactNode }) {
  const queryClient = useQueryClient();
  const [state, setState] = useState<AuthState>(INITIAL_STATE);
  const refreshTimeoutRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  const scheduleRefresh = useCallback((accessToken: string) => {
    if (refreshTimeoutRef.current) {
      clearTimeout(refreshTimeoutRef.current);
    }
    const expiresAt = getTokenExpiresAt(accessToken);
    if (!expiresAt) return;
    const refreshIn = Math.max(expiresAt - Date.now() - 30_000, 5_000);
    refreshTimeoutRef.current = setTimeout(async () => {
      const refreshToken = tokenStorage.getRefreshToken();
      if (!refreshToken) return;
      try {
        const { data: response } = await authApi.refresh(refreshToken);
        if (response.success && response.data) {
          tokenStorage.setTokens(
            response.data.accessToken,
            response.data.refreshToken,
            response.data.csrfToken,
          );
          scheduleRefresh(response.data.accessToken);
        }
      } catch {
        tokenStorage.clearTokens();
        setState({
          ...INITIAL_STATE,
          isLoading: false,
          isInitialized: true,
        });
      }
    }, refreshIn);
  }, []);

  const loadUser = useCallback(async () => {
    const accessToken = tokenStorage.getAccessToken();
    if (!accessToken) {
      setState({
        ...INITIAL_STATE,
        isLoading: false,
        isInitialized: true,
      });
      return;
    }
    try {
      const { data: response } = await authApi.me();
      if (response.success && response.data) {
        setState({
          user: response.data,
          isAuthenticated: true,
          isLoading: false,
          isInitialized: true,
          pendingEmail: null,
        });
        scheduleRefresh(accessToken);
      } else {
        tokenStorage.clearTokens();
        setState({
          ...INITIAL_STATE,
          isLoading: false,
          isInitialized: true,
        });
      }
    } catch {
      tokenStorage.clearTokens();
      setState({
        ...INITIAL_STATE,
        isLoading: false,
        isInitialized: true,
      });
    }
  }, [scheduleRefresh]);

  useEffect(() => {
    loadUser();
    return () => {
      if (refreshTimeoutRef.current) clearTimeout(refreshTimeoutRef.current);
    };
  }, [loadUser]);

  useEffect(() => {
    const interval = setInterval(() => {
      const token = tokenStorage.getAccessToken();
      if (!token) return;
      const expiresAt = getTokenExpiresAt(token);
      if (expiresAt && expiresAt < Date.now()) {
        tokenStorage.clearTokens();
        setState({
          ...INITIAL_STATE,
          isLoading: false,
          isInitialized: true,
        });
        window.location.href = "/auth";
      }
    }, SESSION_CHECK_INTERVAL);
    return () => clearInterval(interval);
  }, []);

  const login = useCallback(
    async (credentials: LoginCredentials): Promise<AuthOutcome> => {
      let response;
      try {
        response = await authApi.login(credentials);
      } catch (error) {
        if (getErrorCode(error) === "EMAIL_NOT_VERIFIED") {
          setState((prev) => ({ ...prev, pendingEmail: credentials.email }));
          return "verification_required";
        }
        throw new Error(
          (error as AxiosError<{ error?: { message?: string } }>)?.response?.data?.error?.message ??
            "Login failed",
        );
      }
      if (!response.data.success || !response.data.data) {
        throw new Error(response.data.error?.message || "Login failed");
      }
      tokenStorage.setTokens(
        response.data.data.accessToken,
        response.data.data.refreshToken,
        response.data.data.csrfToken,
      );
      try {
        const meResponse = await authApi.me();
        if (meResponse.data.success && meResponse.data.data) {
          setState({
            user: meResponse.data.data,
            isAuthenticated: true,
            isLoading: false,
            isInitialized: true,
            pendingEmail: null,
          });
          scheduleRefresh(response.data.data.accessToken);
          queryClient.invalidateQueries({ queryKey: queryKeys.auth.all });
          return "authenticated";
        }
      } catch {
        // me() failed, fall through to revert
      }
      tokenStorage.clearTokens();
      setState({
        ...INITIAL_STATE,
        isLoading: false,
        isInitialized: true,
      });
      throw new Error("Failed to load user profile");
    },
    [queryClient, scheduleRefresh],
  );

  const register = useCallback(
    async (data: RegisterData): Promise<AuthOutcome> => {
      const { data: response } = await authApi.register(data);
      if (!response.success || !response.data) {
        throw new Error(response.error?.message || "Registration failed");
      }

      if ("requiresVerification" in response.data && response.data.requiresVerification) {
        setState((prev) => ({
          ...prev,
          pendingEmail: response.data!.user.email,
        }));
        return "verification_required";
      }

      const payload = response.data as AuthSessionResponse;

      tokenStorage.setTokens(payload.accessToken, payload.refreshToken, payload.csrfToken);
      try {
        const meResponse = await authApi.me();
        if (meResponse.data.success && meResponse.data.data) {
          setState({
            user: meResponse.data.data,
            isAuthenticated: true,
            isLoading: false,
            isInitialized: true,
            pendingEmail: null,
          });
          scheduleRefresh(payload.accessToken);
          queryClient.invalidateQueries({ queryKey: queryKeys.auth.all });
          return "authenticated";
        }
      } catch {
        // me() failed, fall through to revert
      }
      tokenStorage.clearTokens();
      setState({
        ...INITIAL_STATE,
        isLoading: false,
        isInitialized: true,
      });
      throw new Error("Failed to load user profile");
    },
    [queryClient, scheduleRefresh],
  );

  const googleSignIn = useCallback(
    async (credential: string): Promise<AuthOutcome> => {
      const { data: response } = await authApi.googleSignIn(credential);
      if (!response.success || !response.data) {
        throw new Error(response.error?.message || "Google Sign-In failed");
      }

      if ("requiresVerification" in response.data && response.data.requiresVerification) {
        setState((prev) => ({
          ...prev,
          pendingEmail: response.data!.user.email,
        }));
        return "verification_required";
      }

      const payload = response.data as AuthSessionResponse;

      tokenStorage.setTokens(payload.accessToken, payload.refreshToken, payload.csrfToken);
      try {
        const meResponse = await authApi.me();
        if (meResponse.data.success && meResponse.data.data) {
          setState({
            user: meResponse.data.data,
            isAuthenticated: true,
            isLoading: false,
            isInitialized: true,
            pendingEmail: null,
          });
          scheduleRefresh(payload.accessToken);
          queryClient.invalidateQueries({ queryKey: queryKeys.auth.all });
          return "authenticated";
        }
      } catch {
        // me() failed, fall through to revert
      }
      tokenStorage.clearTokens();
      setState({
        ...INITIAL_STATE,
        isLoading: false,
        isInitialized: true,
      });
      throw new Error("Failed to load user profile");
    },
    [queryClient, scheduleRefresh],
  );

  const logout = useCallback(async () => {
    const refreshToken = tokenStorage.getRefreshToken();
    try {
      await authApi.logout(refreshToken ?? undefined);
    } catch {
      // proceed with local cleanup even if API call fails
    }
    if (refreshTimeoutRef.current) clearTimeout(refreshTimeoutRef.current);
    tokenStorage.clearTokens();
    await queryClient.cancelQueries();
    queryClient.clear();
    setState({
      ...INITIAL_STATE,
      isLoading: false,
      isInitialized: true,
    });
  }, [queryClient]);

  const logoutAll = useCallback(async () => {
    try {
      await authApi.logoutAll();
    } catch {
      // proceed with local cleanup
    }
    if (refreshTimeoutRef.current) clearTimeout(refreshTimeoutRef.current);
    tokenStorage.clearTokens();
    await queryClient.cancelQueries();
    queryClient.clear();
    setState({
      ...INITIAL_STATE,
      isLoading: false,
      isInitialized: true,
    });
  }, [queryClient]);

  const refresh = useCallback(async () => {
    const refreshToken = tokenStorage.getRefreshToken();
    if (!refreshToken) throw new Error("No refresh token");
    const { data: response } = await authApi.refresh(refreshToken);
    if (!response.success || !response.data) {
      throw new Error(response.error?.message || "Refresh failed");
    }
    tokenStorage.setTokens(
      response.data.accessToken,
      response.data.refreshToken,
      response.data.csrfToken,
    );
    scheduleRefresh(response.data.accessToken);
  }, [scheduleRefresh]);

  const forgotPassword = useCallback(async (email: string) => {
    const { data: response } = await authApi.forgotPassword(email);
    if (!response.success) {
      throw new Error(response.error?.message || "Request failed");
    }
  }, []);

  const resetPassword = useCallback(async (token: string, password: string) => {
    const { data: response } = await authApi.resetPassword(token, password);
    if (!response.success) {
      throw new Error(response.error?.message || "Reset failed");
    }
  }, []);

  const verifyEmail = useCallback(
    async (email: string, code: string) => {
      const { data: response } = await authApi.verifyEmail(email, code);
      if (!response.success || !response.data) {
        throw new Error(response.error?.message || "Verification failed");
      }
      tokenStorage.setTokens(
        response.data.accessToken,
        response.data.refreshToken,
        response.data.csrfToken,
      );
      try {
        const meResponse = await authApi.me();
        if (meResponse.data.success && meResponse.data.data) {
          setState({
            user: meResponse.data.data,
            isAuthenticated: true,
            isLoading: false,
            isInitialized: true,
            pendingEmail: null,
          });
          scheduleRefresh(response.data.accessToken);
          queryClient.invalidateQueries({ queryKey: queryKeys.auth.all });
          return;
        }
      } catch {
        // me() failed, fall through to revert
      }
      tokenStorage.clearTokens();
      setState({
        ...INITIAL_STATE,
        isLoading: false,
        isInitialized: true,
      });
      throw new Error("Failed to load user profile");
    },
    [queryClient, scheduleRefresh],
  );

  const resendVerification = useCallback(async (email: string) => {
    const { data: response } = await authApi.resendVerification(email);
    if (!response.success) {
      throw new Error(response.error?.message || "Request failed");
    }
  }, []);

  const changePassword = useCallback(async (currentPassword: string, newPassword: string) => {
    const { data: response } = await authApi.changePassword(currentPassword, newPassword);
    if (!response.success) {
      throw new Error(response.error?.message || "Change failed");
    }
  }, []);

  const hasPermission = useCallback(
    (_permission: string) => {
      if (!state.user) return false;
      if (state.user.role === "super_admin") return true;
      return false;
    },
    [state.user],
  );

  const hasRole = useCallback(
    (roles: string | string[]) => {
      if (!state.user) return false;
      const roleArray = Array.isArray(roles) ? roles : [roles];
      return roleArray.includes(state.user.role);
    },
    [state.user],
  );

  const value = useMemo<AuthContextType>(
    () => ({
      ...state,
      login,
      register,
      googleSignIn,
      logout,
      logoutAll,
      refresh,
      forgotPassword,
      resetPassword,
      verifyEmail,
      resendVerification,
      changePassword,
      hasPermission,
      hasRole,
    }),
    [
      state,
      login,
      register,
      googleSignIn,
      logout,
      logoutAll,
      refresh,
      forgotPassword,
      resetPassword,
      verifyEmail,
      resendVerification,
      changePassword,
      hasPermission,
      hasRole,
    ],
  );

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}

export { AuthContext };
