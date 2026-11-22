const ACCESS_TOKEN_KEY = "sak100_access_token";
const REFRESH_TOKEN_KEY = "sak100_refresh_token";
const CSRF_TOKEN_KEY = "sak100_csrf_token";
const CSRF_COOKIE_NAME = "csrf_token";

function readCookie(name: string): string | null {
  if (typeof document === "undefined") return null;
  const prefix = `${name}=`;
  for (const part of document.cookie.split(";")) {
    const cookie = part.trim();
    if (cookie.startsWith(prefix)) {
      const value = cookie.slice(prefix.length);
      return value ? decodeURIComponent(value) : null;
    }
  }
  return null;
}

export const tokenStorage = {
  getAccessToken(): string | null {
    try {
      return localStorage.getItem(ACCESS_TOKEN_KEY);
    } catch {
      return null;
    }
  },

  getRefreshToken(): string | null {
    try {
      return localStorage.getItem(REFRESH_TOKEN_KEY);
    } catch {
      return null;
    }
  },

  getCsrfToken(): string | null {
    const cookieToken = readCookie(CSRF_COOKIE_NAME);
    if (cookieToken) return cookieToken;
    try {
      return localStorage.getItem(CSRF_TOKEN_KEY);
    } catch {
      return null;
    }
  },

  setTokens(accessToken: string, refreshToken: string, csrfToken?: string | null): void {
    try {
      localStorage.setItem(ACCESS_TOKEN_KEY, accessToken);
      localStorage.setItem(REFRESH_TOKEN_KEY, refreshToken);
      if (csrfToken) localStorage.setItem(CSRF_TOKEN_KEY, csrfToken);
    } catch {
      // localStorage not available
    }
  },

  setCsrfToken(csrfToken: string | null | undefined): void {
    try {
      if (csrfToken) localStorage.setItem(CSRF_TOKEN_KEY, csrfToken);
      else localStorage.removeItem(CSRF_TOKEN_KEY);
    } catch {
      // localStorage not available
    }
  },

  clearTokens(): void {
    try {
      localStorage.removeItem(ACCESS_TOKEN_KEY);
      localStorage.removeItem(REFRESH_TOKEN_KEY);
      localStorage.removeItem(CSRF_TOKEN_KEY);
    } catch {
      // localStorage not available
    }
  },

  hasTokens(): boolean {
    return this.getAccessToken() !== null && this.getRefreshToken() !== null;
  },
};
