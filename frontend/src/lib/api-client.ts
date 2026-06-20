import type { ApiError } from './types';

const BASE = process.env.NEXT_PUBLIC_API_URL ?? 'http://localhost:3001';

export class ApiClientError extends Error {
  constructor(
    public readonly status: number,
    public readonly body: ApiError,
  ) {
    super(Array.isArray(body.message) ? body.message.join(', ') : body.message);
    this.name = 'ApiClientError';
  }
}

export function toApiError(status: number, json: unknown): ApiError {
  if (json && typeof json === 'object') {
    const o = json as Record<string, unknown>;
    const message =
      Array.isArray(o.message) || typeof o.message === 'string'
        ? (o.message as string | string[])
        : 'Request failed';
    return {
      statusCode: typeof o.statusCode === 'number' ? o.statusCode : status,
      message,
      error: typeof o.error === 'string' ? o.error : 'Error',
      timestamp: typeof o.timestamp === 'string' ? o.timestamp : undefined,
      path: typeof o.path === 'string' ? o.path : undefined,
    };
  }
  return { statusCode: status, message: 'Request failed', error: 'Error' };
}

export async function apiFetch<T>(
  path: string,
  options: RequestInit = {},
): Promise<T> {
  const res = await fetch(`${BASE}${path}`, {
    ...options,
    credentials: 'include',
    headers: { 'Content-Type': 'application/json', ...(options.headers ?? {}) },
  });
  if (!res.ok) {
    const json = await res.json().catch(() => null);
    throw new ApiClientError(res.status, toApiError(res.status, json));
  }
  if (res.status === 204) return undefined as T;
  return (await res.json()) as T;
}
