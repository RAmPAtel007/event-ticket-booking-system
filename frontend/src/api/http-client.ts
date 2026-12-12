/** What the backend sends for every error: see the error architecture in docs/design.md. */
interface ApiErrorBody {
  error: { code: string; message: string; details?: Record<string, unknown> };
}

/** Every failed request becomes one of these, so screens handle errors in one way. */
export class ApiError extends Error {
  constructor(
    readonly status: number,
    readonly code: string,
    message: string,
    readonly details: Record<string, unknown> = {},
  ) {
    super(message);
    this.name = 'ApiError';
  }
}

export type QueryValue = string | number | undefined;

export interface RequestOptions {
  method: 'GET' | 'POST' | 'PUT' | 'DELETE';
  path: string;
  body?: unknown;
  query?: Record<string, QueryValue>;
  /** Cancels the request, e.g. when a newer search replaces it. */
  signal?: AbortSignal;
}

export interface HttpClient {
  request<T>(options: RequestOptions): Promise<T>;
}

export interface HttpClientOptions {
  baseUrl: string;
  fetch: typeof fetch;
  /** The current session token, if signed in. Read on every request. */
  getToken: () => string | null;
  /** Called when a request made with a token is refused: the session has expired. */
  onUnauthorized?: () => void;
}

const NETWORK_ERROR_MESSAGE = 'Could not reach the server. Check your connection and try again.';
const UNEXPECTED_MESSAGE = 'Something went wrong on our side. Please try again later.';

function isApiErrorBody(value: unknown): value is ApiErrorBody {
  if (typeof value !== 'object' || value === null || !('error' in value)) return false;
  const error = (value as { error: unknown }).error;
  return (
    typeof error === 'object' &&
    error !== null &&
    typeof (error as { code?: unknown }).code === 'string' &&
    typeof (error as { message?: unknown }).message === 'string'
  );
}

function toQueryString(query: Record<string, QueryValue> | undefined): string {
  const params = new URLSearchParams();
  for (const [key, value] of Object.entries(query ?? {})) {
    if (value !== undefined && value !== '') params.append(key, String(value));
  }
  const encoded = params.toString();
  return encoded ? `?${encoded}` : '';
}

async function readJson(response: Response): Promise<unknown> {
  try {
    return await response.json();
  } catch {
    return undefined;
  }
}

/** A small fetch wrapper: JSON in and out, the bearer token, and uniform errors. */
export function createHttpClient({
  baseUrl,
  fetch: fetchImpl,
  getToken,
  onUnauthorized,
}: HttpClientOptions): HttpClient {
  return {
    async request<T>({ method, path, body, query, signal }: RequestOptions): Promise<T> {
      const token = getToken();
      const headers = new Headers({ Accept: 'application/json' });
      if (body !== undefined) headers.set('Content-Type', 'application/json');
      if (token) headers.set('Authorization', `Bearer ${token}`);

      let response: Response;
      try {
        response = await fetchImpl(`${baseUrl}${path}${toQueryString(query)}`, {
          method,
          headers,
          body: body === undefined ? undefined : JSON.stringify(body),
          signal,
        });
      } catch (error) {
        // A cancelled request is not a failure: let the caller recognise and ignore it.
        if (error instanceof DOMException && error.name === 'AbortError') throw error;
        throw new ApiError(0, 'NETWORK_ERROR', NETWORK_ERROR_MESSAGE);
      }

      if (response.status === 204) return undefined as T;
      const payload = await readJson(response);
      if (response.ok) return payload as T;

      if (response.status === 401 && token) onUnauthorized?.();
      if (isApiErrorBody(payload)) {
        const { code, message, details } = payload.error;
        throw new ApiError(response.status, code, message, details);
      }
      // Never show a raw proxy or server error page to the user.
      throw new ApiError(response.status, 'UNEXPECTED_RESPONSE', UNEXPECTED_MESSAGE);
    },
  };
}
