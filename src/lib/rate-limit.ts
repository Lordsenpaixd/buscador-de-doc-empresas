/**
 * Limite de requisições por IP (janela fixa de 60s) para proteger as cotas das
 * APIs públicas e — principalmente — das APIs PAGAS (InfoSimples/Serpro cobram
 * por consulta). Usa Redis quando REDIS_URL existe (compartilhado entre
 * instâncias); caso contrário, memória local da instância.
 */

const memoria = new Map<string, { count: number; resetAt: number }>();
let redisPromise: Promise<import("ioredis").Redis> | null = null;

function redis() {
  if (!process.env.REDIS_URL) return null;
  redisPromise ??= import("ioredis").then(({ Redis }) => new Redis(process.env.REDIS_URL!, { maxRetriesPerRequest: 2 }));
  return redisPromise;
}

export interface RateLimitResult {
  ok: boolean;
  limite: number;
  restante: number;
  resetEmSeg: number;
}

export async function rateLimit(chave: string, limite: number, janelaSeg = 60): Promise<RateLimitResult> {
  const janela = Math.floor(Date.now() / (janelaSeg * 1000));
  const resetEmSeg = janelaSeg - Math.floor((Date.now() / 1000) % janelaSeg);
  const key = `rl:${chave}:${janela}`;

  const r = redis();
  if (r) {
    try {
      const client = await r;
      const count = await client.incr(key);
      if (count === 1) await client.expire(key, janelaSeg + 5);
      return { ok: count <= limite, limite, restante: Math.max(0, limite - count), resetEmSeg };
    } catch {
      /* Redis fora do ar → cai para memória */
    }
  }

  const agora = Date.now();
  const hit = memoria.get(key);
  const entry = hit && hit.resetAt > agora ? hit : { count: 0, resetAt: agora + resetEmSeg * 1000 };
  entry.count++;
  memoria.set(key, entry);
  if (memoria.size > 5_000) {
    for (const [k, v] of memoria) if (v.resetAt <= agora) memoria.delete(k);
  }
  return { ok: entry.count <= limite, limite, restante: Math.max(0, limite - entry.count), resetEmSeg };
}

export function ipDaRequisicao(req: Request): string {
  const h = req.headers;
  return (
    h.get("x-real-ip") ??
    h.get("x-forwarded-for")?.split(",")[0]?.trim() ??
    h.get("cf-connecting-ip") ??
    "anon"
  );
}

/** Limites por rota (req/min por IP), configuráveis por variável de ambiente. */
export const LIMITES = {
  cnpj: Number(process.env.RATE_LIMIT_CNPJ ?? 30),
  sancoes: Number(process.env.RATE_LIMIT_SANCOES ?? 20),
  certidoes: Number(process.env.RATE_LIMIT_CERTIDOES ?? 10),
};
