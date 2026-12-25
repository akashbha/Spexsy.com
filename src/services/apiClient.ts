import { SITE_CONFIG } from '../config/siteConfig';
import type { ApiErrorCode, ApiResponse, PaginationMeta } from '../../shared/contracts/api';

export class ApiClientError extends Error {
  public readonly statusCode: number;
  public readonly code: ApiErrorCode | 'NETWORK_ERROR' | 'TIMEOUT_ERROR' | 'PARSE_ERROR';
  public readonly fields?: Record<string, string[]>;
  public readonly requestId?: string;
  public readonly retryAfterSeconds?: number;

  constructor(params: {
    message: string;
    statusCode: number;
    code: ApiErrorCode | 'NETWORK_ERROR' | 'TIMEOUT_ERROR' | 'PARSE_ERROR';
    fields?: Record<string, string[]>;
    requestId?: string;
    retryAfterSeconds?: number;
  }) {
    super(params.message);
    this.name = 'ApiClientError';
    this.statusCode = params.statusCode;
    this.code = params.code;
    this.fields = params.fields;
    this.requestId = params.requestId;
    this.retryAfterSeconds = params.retryAfterSeconds;
  }
}

export interface ApiRequestOptions {
  method?: 'GET' | 'POST' | 'PUT' | 'PATCH' | 'DELETE';
  body?: unknown;
  signal?: AbortSignal;
  timeoutMs?: number;
  baseUrl?: string;
}

export interface ApiResultWithMeta<T> {
  data: T;
  requestId: string;
  pagination?: PaginationMeta;
}

function buildUrl(path: string, baseUrlOverride?: string): string {
  const base = (baseUrlOverride ?? SITE_CONFIG.apiBaseUrl ?? '').trim().replace(/\/+$/, '');
  const cleanPath = path.startsWith('/') ? path : `/${path}`;
  return base ? `${base}${cleanPath}` : cleanPath;
}

const inFlightGets = new Map<string, Promise<ApiResultWithMeta<unknown>>>();

export async function apiRequest<T>(
  path: string,
  options: ApiRequestOptions = {}
): Promise<ApiResultWithMeta<T>> {
  const {
    method = 'GET',
    body,
    signal,
    timeoutMs = 10000,
    baseUrl,
  } = options;

  const targetUrl = buildUrl(path, baseUrl);
  if (method === 'GET' && !signal) {
    const existing = inFlightGets.get(targetUrl);
    if (existing) {
      return existing as Promise<ApiResultWithMeta<T>>;
    }
  }

  const execute = async (): Promise<ApiResultWithMeta<T>> => {
    const controller = new AbortController();
    const onExternalAbort = () => controller.abort();
    if (signal) {
      if (signal.aborted) controller.abort();
      else signal.addEventListener('abort', onExternalAbort, { once: true });
    }

    const timer = setTimeout(() => controller.abort('timeout'), timeoutMs);

    try {
      const response = await fetch(targetUrl, {
        method,
        credentials: 'include',
        signal: controller.signal,
        headers: {
          Accept: 'application/json',
          ...(body !== undefined ? { 'Content-Type': 'application/json' } : {}),
        },
        body: body !== undefined ? JSON.stringify(body) : undefined,
      });

      let parsed: ApiResponse<T>;
      try {
        parsed = (await response.json()) as ApiResponse<T>;
      } catch {
        throw new ApiClientError({
          message: 'Unexpected non-JSON response from server.',
          statusCode: response.status,
          code: 'PARSE_ERROR',
        });
      }

      if (!response.ok || !parsed.success) {
        const errBody = !parsed.success ? parsed.error : undefined;
        const retryHeader = response.headers.get('Retry-After');
        const retryAfterSeconds = retryHeader ? Number.parseInt(retryHeader, 10) : undefined;
        throw new ApiClientError({
          message: errBody?.message || `Request failed with status ${response.status}.`,
          statusCode: response.status,
          code: errBody?.code || 'INTERNAL_ERROR',
          fields: errBody?.fields,
          requestId: parsed.meta?.requestId,
          retryAfterSeconds: Number.isFinite(retryAfterSeconds) ? retryAfterSeconds : undefined,
        });
      }

      return {
        data: parsed.data,
        requestId: parsed.meta.requestId,
        pagination: parsed.meta.pagination,
      };
    } catch (err) {
      if (err instanceof ApiClientError) throw err;
      if (err instanceof Error && err.name === 'AbortError') {
        throw new ApiClientError({
          message:
            controller.signal.reason === 'timeout'
              ? 'Request timed out. Please try again.'
              : 'Request was cancelled.',
          statusCode: 0,
          code: 'TIMEOUT_ERROR',
        });
      }
      throw new ApiClientError({
        message: 'Network error while connecting to SPEXSY API.',
        statusCode: 0,
        code: 'NETWORK_ERROR',
      });
    } finally {
      clearTimeout(timer);
      if (signal) signal.removeEventListener('abort', onExternalAbort);
    }
  };

  if (method === 'GET' && !signal) {
    const promise = execute().finally(() => {
      inFlightGets.delete(targetUrl);
    });
    inFlightGets.set(targetUrl, promise as Promise<ApiResultWithMeta<unknown>>);
    return promise;
  }

  return execute();
}
