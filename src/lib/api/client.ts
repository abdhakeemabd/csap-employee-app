import axios, { AxiosError, type AxiosRequestConfig } from "axios";
import Cookies from "js-cookie";

export const TOKEN_COOKIE = "csap_token";
export const API_BASE = "/backend/api/v1";

/** Shown instead of DRF's "Authentication credentials were not provided." / "Invalid token." */
export const SESSION_EXPIRED = "Your session expired. Please sign in again.";

/** Thrown for every failed call: HTTP errors and `{status:false}` business errors alike. */
export class ApiError extends Error {
  constructor(message: string, public httpStatus?: number, public body?: unknown) {
    super(message);
    this.name = "ApiError";
  }
}

const http = axios.create({ baseURL: API_BASE, timeout: 30_000 });

/**
 * Branch the manager view is acting for. The ERP reads it from X-Active-Branch-Id
 * (Project.utils.get_branch) and checks it against the manager's assigned branches.
 */
let activeBranchId: number | null = null;
export function setActiveBranch(id: number | null) {
  activeBranchId = id;
}

http.interceptors.request.use((config) => {
  const token = Cookies.get(TOKEN_COOKIE);
  if (token) config.headers.set("Authorization", `Token ${token}`);
  if (activeBranchId != null) config.headers.set("X-Active-Branch-Id", String(activeBranchId));
  return config;
});

let onUnauthorized: (() => void) | null = null;
export function setUnauthorizedHandler(fn: () => void) {
  onUnauthorized = fn;
}

type Body = Record<string, unknown> & { status?: boolean; success?: boolean; reason?: string; message?: string; detail?: string; logout?: boolean };

function messageOf(body: Body | undefined, fallback: string) {
  if (!body || typeof body !== "object") return fallback;
  return body.reason || body.message || body.detail || fallback;
}

/**
 * Calls the backend and unwraps its envelope. The Django views answer HTTP 200 with
 * `{status:false, reason}` for business errors, so `status` is checked, not the HTTP code.
 */
export async function api<T>(config: AxiosRequestConfig): Promise<T> {
  try {
    const res = await http.request<Body>(config);
    const body = res.data;
    if (typeof body === "string") throw new ApiError("Unexpected response from server", res.status);
    if (body && (body.status === false || body.success === false)) {
      // The ERP sets `logout: true` when the session can no longer be used (e.g. the branch lost its admin).
      if (body.logout === true && Cookies.get(TOKEN_COOKIE)) onUnauthorized?.();
      throw new ApiError(messageOf(body, "Request failed"), res.status, body);
    }
    return body as T;
  } catch (err) {
    if (err instanceof ApiError) throw err;
    const e = err as AxiosError<Body>;
    const status = e.response?.status;
    const body = e.response?.data;
    const isLogin = !!config.url?.includes("/user/app-login/");
    const isAuthDeath =
      !isLogin &&
      (status === 401 || (status === 403 && typeof body === "object" && body?.detail === "You are not authorized for this action." && !config.url?.includes("leave-application-detail")));
    if (isAuthDeath) {
      // Also when the cookie is already gone (expired or cleared): otherwise the page just shows the raw
      // "Authentication credentials were not provided." and never reaches the login screen.
      onUnauthorized?.();
      throw new ApiError(SESSION_EXPIRED, status, body);
    }
    if (status === 429) throw new ApiError("Too many attempts. Please wait a minute and try again.", status, body);
    if (!e.response) throw new ApiError("Can't reach the server. Check your connection.", undefined);
    const fallback = status && status >= 500 ? "Server error. Please try again later." : "Request failed";
    throw new ApiError(messageOf(typeof body === "object" ? body : undefined, fallback), status, body);
  }
}

export const get = <T>(url: string, params?: Record<string, unknown>) => api<T>({ url, method: "GET", params });
export const post = <T>(url: string, data?: unknown) => api<T>({ url, method: "POST", data });
export const del = <T>(url: string) => api<T>({ url, method: "DELETE" });

/** Media paths come back relative ("/media/…"); route them through the proxy. */
export function mediaUrl(path?: string | null) {
  if (!path) return undefined;
  if (/^https?:\/\//.test(path)) return path;
  return `/backend${path.startsWith("/") ? "" : "/"}${path}`;
}

export function errorMessage(err: unknown) {
  if (err instanceof Error) return err.message;
  return "Something went wrong";
}
