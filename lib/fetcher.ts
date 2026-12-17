import type { ApiResponse } from './api-response';

/**
 * 请求配置
 */
export type FetcherOptions = Omit<RequestInit, 'body'>;

/**
 * API 请求错误
 */
export class ApiError extends Error {
  code: number;

  constructor(message: string, code: number) {
    super(message);
    this.name = 'ApiError';
    this.code = code;
  }
}

// Proxies and failed route handlers can return an empty body or an HTML error page.
export async function readApiResponse<T>(res: Response): Promise<ApiResponse<T> & { data: T }> {
  const json = await res.json().catch(() => null);
  const apiFailure = Number.isInteger(json?.code) && json.code >= 400;
  if (!res.ok || apiFailure) {
    const code = apiFailure ? json.code : res.status;
    const fallback = code === 401 ? '登录已失效，请重新登录' : '服务暂时不可用，请稍后重试';
    throw new ApiError(typeof json?.message === 'string' && json.message ? json.message : fallback, code);
  }
  if (!Number.isInteger(json?.code) || !('data' in json)) {
    throw new ApiError('服务响应不完整，请稍后重试', 502);
  }
  return json;
}

/**
 * 基础 fetcher - 用于 SWR
 * 使用 cookies 进行认证（NextAuth session）
 */
export async function fetcher<T>(url: string): Promise<T> {
  const res = await fetch(url, {
    headers: {
      'Content-Type': 'application/json',
    },
    credentials: 'include', // 包含 cookies
  });

  return (await readApiResponse<T>(res)).data;
}

/**
 * 带认证的 fetcher（使用 session cookies）
 */
export async function authFetcher<T>(url: string): Promise<T> {
  return fetcher<T>(url);
}

/**
 * POST 请求
 */
export async function post<T, D extends object = Record<string, unknown>>(
  url: string,
  data: D,
  options?: FetcherOptions,
): Promise<ApiResponse<T>> {
  const { headers, ...restOptions } = options || {};

  const res = await fetch(url, {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      ...headers,
    },
    credentials: 'include',
    ...restOptions,
    body: JSON.stringify(data),
  });

  return readApiResponse<T>(res);
}

/**
 * GET 请求
 */
export async function get<T>(url: string, options?: FetcherOptions): Promise<ApiResponse<T>> {
  const { headers, ...restOptions } = options || {};

  const res = await fetch(url, {
    method: 'GET',
    headers: {
      'Content-Type': 'application/json',
      ...headers,
    },
    credentials: 'include',
    ...restOptions,
  });

  return readApiResponse<T>(res);
}
