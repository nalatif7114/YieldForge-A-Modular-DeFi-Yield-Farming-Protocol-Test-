export interface ApiResult<T> {
  ok: boolean;
  status: number;
  data: T | null;
  error: string | null;
}

/**
 * Same-origin default that Next.js proxies to the Laravel backend.
 * Override with NEXT_PUBLIC_API_URL if the API is hosted elsewhere.
 */
export const API_BASE_URL = (
  process.env.NEXT_PUBLIC_API_URL || "/api/backend/v1"
).replace(/\/$/, "");

/**
 * Performs a JSON request with a timeout and never throws for network/HTTP failures.
 */
export async function apiRequest<T>(
  path: string,
  timeoutMs: number = 4000
): Promise<ApiResult<T>> {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), timeoutMs);

  try {
    const response = await fetch(`${API_BASE_URL}${path}`, {
      method: "GET",
      headers: { Accept: "application/json" },
      signal: controller.signal,
      cache: "no-store",
    });

    let data: T | null = null;
    try {
      data = (await response.json()) as T;
    } catch {
      data = null;
    }

    return {
      ok: response.ok,
      status: response.status,
      data,
      error: response.ok ? null : `HTTP ${response.status}`,
    };
  } catch (error) {
    return {
      ok: false,
      status: 0,
      data: null,
      error: error instanceof Error ? error.message : "Backend unreachable",
    };
  } finally {
    clearTimeout(timer);
  }
}
