/**
 * Client-visible configuration.
 *
 * NEXT_PUBLIC_API_URL
 *   Base URL of the Django API. Defaults to `/api`, a same-origin path served
 *   by the Next.js proxy (app/api/[...path]/route.ts). Same-origin matters:
 *   the backend uses Django session cookies + CSRF and ships no CORS config.
 *   If you point this at a different origin, the backend must be configured
 *   for CORS/credentials and CSRF_TRUSTED_ORIGINS first.
 */
export const API_BASE_URL = (process.env.NEXT_PUBLIC_API_URL ?? "/api").replace(/\/+$/, "");

/** Optional Google Identity Services client id (backend: POST /api/auth/google/). */
export const GOOGLE_CLIENT_ID = process.env.NEXT_PUBLIC_GOOGLE_CLIENT_ID ?? "";

export const APP_NAME = "Athenia";
