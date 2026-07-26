type RequestConfig = {
  url: string;
  method: string;
  params?: object | undefined;
  data?: unknown;
  headers?: HeadersInit;
  signal?: AbortSignal | undefined;
  responseType?: string;
};

export async function httpClient<T>(config: RequestConfig, options?: RequestInit): Promise<T> {
  const url = new URL(config.url, window.location.origin);
  for (const [key, value] of Object.entries(config.params ?? {})) {
    if (value !== undefined && value !== null) url.searchParams.set(key, String(value));
  }
  const headers = new Headers(config.headers);
  if (config.data instanceof FormData) headers.delete('Content-Type');
  const body =
    config.data === undefined
      ? undefined
      : config.data instanceof FormData
        ? config.data
        : JSON.stringify(config.data);
  const response = await fetch(`${url.pathname}${url.search}`, {
    ...options,
    method: config.method,
    headers,
    ...(body !== undefined ? { body } : {}),
    ...(config.signal !== undefined ? { signal: config.signal } : {}),
  });

  if (!response.ok) {
    const payload = (await response.json().catch(() => undefined)) as
      { error?: { message?: string; code?: string } } | undefined;
    throw new Error(payload?.error?.message ?? `Request failed with status ${response.status}`);
  }

  if (response.status === 204) {
    return undefined as T;
  }
  const contentType = response.headers.get('content-type') ?? '';
  return (
    contentType.includes('application/json') ? await response.json() : await response.blob()
  ) as T;
}
