import { API_BASE_URL } from "@/config/env";
import { ApiError, parseErrorBody } from "./errors";

/** Fired when an authenticated request is rejected, so the auth layer can react. */
export const UNAUTHORIZED_EVENT = "athenia:unauthorized";

const MUTATING = new Set(["POST", "PUT", "PATCH", "DELETE"]);

let csrfToken: string | null = null;
let csrfInflight: Promise<string> | null = null;

function readCookie(name: string): string | null {
  if (typeof document === "undefined") return null;
  const m = document.cookie.match(new RegExp(`(?:^|; )${name}=([^;]*)`));
  return m ? decodeURIComponent(m[1]) : null;
}

export function resetCsrf() {
  csrfToken = null;
}

/** GET /api/auth/csrf/ — sets the csrftoken cookie and returns the token. */
export async function ensureCsrf(force = false): Promise<string> {
  if (!force) {
    const fromCookie = readCookie("csrftoken");
    if (fromCookie) {
      csrfToken = fromCookie;
      return fromCookie;
    }
    if (csrfToken) return csrfToken;
  }
  if (!csrfInflight) {
    csrfInflight = fetch(`${API_BASE_URL}/auth/csrf/`, { credentials: "include", cache: "no-store" })
      .then(async (res) => {
        if (!res.ok) throw new ApiError(res.status, "Could not initialise a secure session.");
        const data = (await res.json()) as { csrfToken?: string };
        csrfToken = data.csrfToken ?? readCookie("csrftoken") ?? "";
        return csrfToken;
      })
      .catch((e) => {
        if (e instanceof ApiError) throw e;
        throw new ApiError(0, "");
      })
      .finally(() => {
        csrfInflight = null;
      });
  }
  return csrfInflight;
}

export interface RequestOptions extends Omit<RequestInit, "body" | "method"> {
  method?: "GET" | "POST" | "PUT" | "PATCH" | "DELETE";
  body?: unknown;
  /** Query-string params; undefined values are skipped. */
  params?: Record<string, string | number | boolean | undefined | null>;
  /** Don't broadcast UNAUTHORIZED_EVENT on 401/403 (used by auth probes). */
  silentAuth?: boolean;
}

export function buildUrl(path: string, params?: RequestOptions["params"]) {
  const url = `${API_BASE_URL}${path.startsWith("/") ? path : `/${path}`}`;
  if (!params) return url;
  const qs = new URLSearchParams();
  for (const [k, v] of Object.entries(params)) {
    if (v !== undefined && v !== null && v !== "") qs.set(k, String(v));
  }
  const s = qs.toString();
  return s ? `${url}?${s}` : url;
}

async function parseBody(res: Response): Promise<unknown> {
  if (res.status === 204) return null;
  const ct = res.headers.get("content-type") ?? "";
  if (ct.includes("application/json")) {
    try {
      return await res.json();
    } catch {
      return null;
    }
  }
  return null;
}

async function send(path: string, opts: RequestOptions, retryCsrf: boolean): Promise<Response> {
  const method = opts.method ?? "GET";
  const headers = new Headers(opts.headers);
  headers.set("Accept", "application/json");

  let body: BodyInit | undefined;
  if (opts.body instanceof FormData) {
    body = opts.body;
  } else if (opts.body !== undefined) {
    headers.set("Content-Type", "application/json");
    body = JSON.stringify(opts.body);
  }
  if (MUTATING.has(method)) headers.set("X-CSRFToken", await ensureCsrf());

  let res: Response;
  try {
    res = await fetch(buildUrl(path, opts.params), {
      ...opts,
      method,
      headers,
      body,
      credentials: "include",
      cache: "no-store",
    });
  } catch (e) {
    if ((e as Error)?.name === "AbortError") throw e;
    throw new ApiError(0, "");
  }

  // A stale CSRF token yields a 403 with a "CSRF" detail: refresh once and retry.
  if (res.status === 403 && MUTATING.has(method) && retryCsrf) {
    const clone = res.clone();
    const payload = (await parseBody(clone)) as { detail?: string } | null;
    if (payload?.detail && /csrf/i.test(payload.detail)) {
      await ensureCsrf(true);
      return send(path, opts, false);
    }
  }
  return res;
}

export async function apiRequest<T>(path: string, opts: RequestOptions = {}): Promise<T> {
  const res = await send(path, opts, true);
  const data = await parseBody(res);
  if (!res.ok) {
    const err = parseErrorBody(res.status, data);
    if (err.isUnauthorized && !opts.silentAuth && typeof window !== "undefined") {
      window.dispatchEvent(new CustomEvent(UNAUTHORIZED_EVENT));
    }
    throw err;
  }
  return data as T;
}

export const api = {
  get: <T>(path: string, opts?: Omit<RequestOptions, "method" | "body">) => apiRequest<T>(path, { ...opts, method: "GET" }),
  post: <T>(path: string, body?: unknown, opts?: Omit<RequestOptions, "method" | "body">) =>
    apiRequest<T>(path, { ...opts, method: "POST", body }),
  put: <T>(path: string, body?: unknown, opts?: Omit<RequestOptions, "method" | "body">) =>
    apiRequest<T>(path, { ...opts, method: "PUT", body }),
  patch: <T>(path: string, body?: unknown, opts?: Omit<RequestOptions, "method" | "body">) =>
    apiRequest<T>(path, { ...opts, method: "PATCH", body }),
  delete: <T>(path: string, opts?: Omit<RequestOptions, "method" | "body">) => apiRequest<T>(path, { ...opts, method: "DELETE" }),
};

/** Binary fetch (PDF bytes) with the session cookie. */
export async function apiBlob(path: string, signal?: AbortSignal): Promise<ArrayBuffer> {
  let res: Response;
  try {
    res = await fetch(buildUrl(path), { credentials: "include", signal, cache: "no-store" });
  } catch (e) {
    if ((e as Error)?.name === "AbortError") throw e;
    throw new ApiError(0, "");
  }
  if (!res.ok) {
    const err = parseErrorBody(res.status, await parseBody(res));
    if (err.isUnauthorized && typeof window !== "undefined") window.dispatchEvent(new CustomEvent(UNAUTHORIZED_EVENT));
    throw err;
  }
  return res.arrayBuffer();
}

/** Multipart upload with progress (fetch cannot report upload progress). */
export function apiUpload<T>(
  path: string,
  form: FormData,
  { onProgress, signal }: { onProgress?: (fraction: number) => void; signal?: AbortSignal } = {},
): Promise<T> {
  return new Promise<T>(async (resolve, reject) => {
    let token: string;
    try {
      token = await ensureCsrf();
    } catch (e) {
      reject(e);
      return;
    }
    const xhr = new XMLHttpRequest();
    xhr.open("POST", buildUrl(path));
    xhr.withCredentials = true;
    xhr.setRequestHeader("Accept", "application/json");
    xhr.setRequestHeader("X-CSRFToken", token);
    xhr.upload.onprogress = (e) => {
      if (e.lengthComputable) onProgress?.(e.loaded / e.total);
    };
    xhr.onerror = () => reject(new ApiError(0, ""));
    xhr.onabort = () => reject(new DOMException("Aborted", "AbortError"));
    xhr.onload = () => {
      let data: unknown = null;
      try {
        data = xhr.responseText ? JSON.parse(xhr.responseText) : null;
      } catch {
        data = null;
      }
      if (xhr.status >= 200 && xhr.status < 300) resolve(data as T);
      else {
        const err = parseErrorBody(xhr.status, data);
        if (err.isUnauthorized && typeof window !== "undefined") window.dispatchEvent(new CustomEvent(UNAUTHORIZED_EVENT));
        reject(err);
      }
    };
    signal?.addEventListener("abort", () => xhr.abort());
    xhr.send(form);
  });
}
