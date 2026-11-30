/**
 * Cliente HTTP com timeout, retry exponencial e erros tipados.
 * Usado por todos os adapters de APIs públicas.
 */

export class HttpError extends Error {
  constructor(
    message: string,
    public readonly status: number,
    public readonly url: string,
    public readonly body?: string,
  ) {
    super(message);
    this.name = "HttpError";
  }
}

export interface FetchJsonOptions extends Omit<RequestInit, "signal"> {
  timeoutMs?: number;
  retries?: number;
  /** Status HTTP que NÃO devem disparar retry (ex.: 404 = CNPJ inexistente). */
  noRetryOn?: number[];
}

const sleep = (ms: number) => new Promise((r) => setTimeout(r, ms));

export async function fetchJson<T>(url: string, opts: FetchJsonOptions = {}): Promise<T> {
  const { timeoutMs = 10_000, retries = 1, noRetryOn = [400, 401, 403, 404, 422], ...init } = opts;
  let lastError: unknown;

  for (let attempt = 0; attempt <= retries; attempt++) {
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), timeoutMs);
    try {
      const res = await fetch(url, {
        ...init,
        headers: { Accept: "application/json", "User-Agent": "DocLicita/0.1", ...(init.headers ?? {}) },
        signal: controller.signal,
        cache: "no-store",
      });
      if (!res.ok) {
        const body = await res.text().catch(() => "");
        const err = new HttpError(`HTTP ${res.status} em ${new URL(url).host}`, res.status, url, body.slice(0, 500));
        if (noRetryOn.includes(res.status)) throw err;
        lastError = err;
      } else {
        return (await res.json()) as T;
      }
    } catch (err) {
      if (err instanceof HttpError && noRetryOn.includes(err.status)) throw err;
      lastError = err;
    } finally {
      clearTimeout(timer);
    }
    if (attempt < retries) await sleep(400 * 2 ** attempt);
  }
  throw lastError instanceof Error ? lastError : new Error(String(lastError));
}
