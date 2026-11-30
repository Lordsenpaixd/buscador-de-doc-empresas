/**
 * Camada de cache para evitar rate-limit das APIs públicas (BrasilAPI ~ 3 req/s,
 * ReceitaWS 3 req/min, CNPJ.ws 3 req/min, Portal da Transparência 90 req/min).
 *
 * - Sem REDIS_URL: LRU em memória com TTL (por instância do servidor).
 * - Com REDIS_URL: Redis via ioredis (compartilhado entre instâncias).
 *
 * Também faz "request coalescing": chamadas simultâneas para a mesma chave
 * compartilham a mesma Promise (evita stampede de requisições).
 */

export interface CacheStore {
  get<T>(key: string): Promise<T | undefined>;
  set<T>(key: string, value: T, ttlSeconds: number): Promise<void>;
}

class MemoryCache implements CacheStore {
  private store = new Map<string, { value: unknown; expiresAt: number }>();
  constructor(private maxEntries = 1000) {}

  async get<T>(key: string): Promise<T | undefined> {
    const hit = this.store.get(key);
    if (!hit) return undefined;
    if (hit.expiresAt < Date.now()) {
      this.store.delete(key);
      return undefined;
    }
    // LRU: reinsere para mover ao final
    this.store.delete(key);
    this.store.set(key, hit);
    return hit.value as T;
  }

  async set<T>(key: string, value: T, ttlSeconds: number): Promise<void> {
    if (this.store.size >= this.maxEntries) {
      const oldest = this.store.keys().next().value;
      if (oldest !== undefined) this.store.delete(oldest);
    }
    this.store.set(key, { value, expiresAt: Date.now() + ttlSeconds * 1000 });
  }
}

class RedisCache implements CacheStore {
  private clientPromise: Promise<import("ioredis").Redis>;
  constructor(url: string) {
    this.clientPromise = import("ioredis").then(({ Redis }) => new Redis(url, { lazyConnect: false, maxRetriesPerRequest: 2 }));
  }
  async get<T>(key: string): Promise<T | undefined> {
    try {
      const raw = await (await this.clientPromise).get(key);
      return raw ? (JSON.parse(raw) as T) : undefined;
    } catch {
      return undefined; // Redis indisponível não deve derrubar a consulta
    }
  }
  async set<T>(key: string, value: T, ttlSeconds: number): Promise<void> {
    try {
      await (await this.clientPromise).set(key, JSON.stringify(value), "EX", ttlSeconds);
    } catch {
      /* ignora falha de escrita no cache */
    }
  }
}

const globalForCache = globalThis as unknown as { __doclicitaCache?: CacheStore; __doclicitaInflight?: Map<string, Promise<unknown>> };

export const cache: CacheStore =
  globalForCache.__doclicitaCache ??
  (globalForCache.__doclicitaCache = process.env.REDIS_URL ? new RedisCache(process.env.REDIS_URL) : new MemoryCache());

const inflight: Map<string, Promise<unknown>> =
  globalForCache.__doclicitaInflight ?? (globalForCache.__doclicitaInflight = new Map());

export interface Cached<T> {
  data: T;
  cached: boolean;
  fetchedAt: string;
}

/**
 * @param ttlSeconds TTL fixo ou função do resultado (ex.: TTL curto quando houve falha parcial
 *                   de alguma fonte, para não "congelar" um status INDISPONIVEL por horas).
 */
export async function withCache<T>(
  key: string,
  ttlSeconds: number | ((data: T) => number),
  loader: () => Promise<T>,
): Promise<Cached<T>> {
  const hit = await cache.get<{ data: T; fetchedAt: string }>(key);
  if (hit) return { ...hit, cached: true };

  const running = inflight.get(key) as Promise<{ data: T; fetchedAt: string }> | undefined;
  if (running) return { ...(await running), cached: true };

  const p = (async () => {
    const data = await loader();
    const entry = { data, fetchedAt: new Date().toISOString() };
    await cache.set(key, entry, typeof ttlSeconds === "function" ? ttlSeconds(data) : ttlSeconds);
    return entry;
  })();
  inflight.set(key, p);
  try {
    return { ...(await p), cached: false };
  } finally {
    inflight.delete(key);
  }
}

export const TTL = {
  cnpj: Number(process.env.CACHE_TTL_CNPJ ?? 86_400),
  sancoes: Number(process.env.CACHE_TTL_SANCOES ?? 21_600),
  certidoes: 3_600,
};
