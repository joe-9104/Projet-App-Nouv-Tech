export type FieldErrors = Record<string, string[]>;

export class ApiError extends Error {
  readonly status: number;
  readonly fieldErrors: FieldErrors;
  readonly body: unknown;

  constructor(status: number, message: string, fieldErrors: FieldErrors = {}, body: unknown = null) {
    super(message);
    this.name = "ApiError";
    this.status = status;
    this.fieldErrors = fieldErrors;
    this.body = body;
  }

  get isUnauthorized() {
    return this.status === 401 || this.status === 403;
  }
  get isNetwork() {
    return this.status === 0;
  }
  get isServerError() {
    return this.status >= 500;
  }
}

/** Thrown for features whose backend endpoint does not exist yet. Never silently succeeds. */
export class NotIntegratedError extends Error {
  readonly feature: string;
  readonly requiredEndpoint: string;
  constructor(feature: string, requiredEndpoint: string) {
    super(`${feature} is not available yet — the backend does not expose ${requiredEndpoint}.`);
    this.name = "NotIntegratedError";
    this.feature = feature;
    this.requiredEndpoint = requiredEndpoint;
  }
}

function toStringList(v: unknown): string[] {
  if (Array.isArray(v)) return v.map((x) => (typeof x === "string" ? x : JSON.stringify(x)));
  if (typeof v === "string") return [v];
  return [];
}

/** Normalises the several error shapes the Django backend produces. */
export function parseErrorBody(status: number, body: unknown): ApiError {
  let message = "";
  const fieldErrors: FieldErrors = {};

  if (body && typeof body === "object") {
    const b = body as Record<string, unknown>;
    if (b.errors && typeof b.errors === "object") {
      for (const [k, v] of Object.entries(b.errors as Record<string, unknown>)) {
        const list = toStringList(v);
        if (list.length) fieldErrors[k] = list;
      }
    }
    if (typeof b.error === "string") message = b.error;
    else if (b.error && typeof b.error === "object") {
      // e.g. {"error": {"file": ["..."]}} from the upload endpoint
      for (const [k, v] of Object.entries(b.error as Record<string, unknown>)) {
        const list = toStringList(v);
        if (list.length) fieldErrors[k] = list;
      }
    }
    if (!message && typeof b.detail === "string") message = b.detail;
  }

  if (!message) {
    const first = Object.values(fieldErrors)[0]?.[0];
    if (first) message = first;
  }
  if (!message) message = defaultMessage(status);
  return new ApiError(status, message, fieldErrors, body);
}

function defaultMessage(status: number) {
  switch (status) {
    case 0:
      return "Can't reach the Athenia server. Check your connection and that the backend is running.";
    case 400:
      return "The request was not valid.";
    case 401:
    case 403:
      return "Your session has expired. Please sign in again.";
    case 404:
      return "We couldn't find what you were looking for.";
    case 409:
      return "That action conflicts with the current state.";
    case 413:
      return "That file is too large.";
    case 503:
      return "This service is temporarily unavailable.";
    default:
      return status >= 500 ? "Something went wrong on our side. Please try again." : "Something went wrong.";
  }
}
