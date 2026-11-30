import type { Socio, UF } from "@/lib/types";

const UFS = new Set([
  "AC","AL","AP","AM","BA","CE","DF","ES","GO","MA","MT","MS","MG","PA","PB","PR","PE","PI","RJ","RN","RS","RO","RR","SC","SP","SE","TO",
]);

export function toUF(value: unknown): UF {
  const s = String(value ?? "").toUpperCase().trim();
  if (!UFS.has(s)) throw new Error(`UF inválida retornada pela API: "${s}"`);
  return s as UF;
}

/** "DD/MM/AAAA" → "AAAA-MM-DD"; mantém ISO; retorna null para vazio. */
export function toISODate(value: unknown): string | null {
  if (!value) return null;
  const s = String(value);
  const br = /^(\d{2})\/(\d{2})\/(\d{4})$/.exec(s);
  if (br) return `${br[3]}-${br[2]}-${br[1]}`;
  const iso = /^(\d{4}-\d{2}-\d{2})/.exec(s);
  return iso ? iso[1] : null;
}

export function formatCnae(code: unknown): string {
  const d = String(code ?? "").replace(/\D/g, "").padStart(7, "0");
  return `${d.slice(0, 2)}.${d.slice(2, 4)}-${d.slice(4, 5)}-${d.slice(5, 7)}`;
}

export function onlyDigits(v: unknown): string {
  return String(v ?? "").replace(/\D/g, "");
}

export function nullIfEmpty(v: unknown): string | null {
  const s = String(v ?? "").trim();
  return s ? s : null;
}

const ADMIN_PATTERNS = /administrador|diretor|presidente|titular|empres[áa]rio|s[óo]cio-gerente|procurador|inventariante|liquidante/i;

export function isAdministrador(qualificacao: string): boolean {
  return ADMIN_PATTERNS.test(qualificacao);
}

export function buildSocio(input: Omit<Socio, "administrador">): Socio {
  return { ...input, administrador: isAdministrador(input.qualificacao) };
}
