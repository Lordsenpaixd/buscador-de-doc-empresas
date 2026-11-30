/**
 * Utilitários de CNPJ — validação de dígitos verificadores e formatação.
 * Suporta também o CNPJ alfanumérico (IN RFB nº 2.229/2024, vigente a partir de jul/2026):
 * os 12 primeiros caracteres podem ser [0-9A-Z]; os 2 DVs continuam numéricos.
 */

export function sanitizeCnpj(input: string): string {
  return (input ?? "").toUpperCase().replace(/[^0-9A-Z]/g, "");
}

function charValue(c: string): number {
  // Regra RFB: valor = código ASCII - 48 (0-9 => 0-9, A => 17, B => 18, ...)
  return c.charCodeAt(0) - 48;
}

function calcDV(base: string): number {
  const weights = base.length === 12
    ? [5, 4, 3, 2, 9, 8, 7, 6, 5, 4, 3, 2]
    : [6, 5, 4, 3, 2, 9, 8, 7, 6, 5, 4, 3, 2];
  const sum = base.split("").reduce((acc, c, i) => acc + charValue(c) * weights[i], 0);
  const rest = sum % 11;
  return rest < 2 ? 0 : 11 - rest;
}

export function isValidCnpj(input: string): boolean {
  const cnpj = sanitizeCnpj(input);
  if (!/^[0-9A-Z]{12}[0-9]{2}$/.test(cnpj)) return false;
  if (/^(\d)\1{13}$/.test(cnpj)) return false; // 00000000000000, 11111111111111...
  const dv1 = calcDV(cnpj.slice(0, 12));
  const dv2 = calcDV(cnpj.slice(0, 12) + dv1);
  return cnpj.endsWith(`${dv1}${dv2}`);
}

export function formatCnpj(input: string): string {
  const c = sanitizeCnpj(input).slice(0, 14);
  return c
    .replace(/^(\w{2})(\w)/, "$1.$2")
    .replace(/^(\w{2})\.(\w{3})(\w)/, "$1.$2.$3")
    .replace(/\.(\w{3})(\w)/, ".$1/$2")
    .replace(/(\w{4})(\w)/, "$1-$2");
}

/** Máscara progressiva para campos de input (aceita digitação parcial). */
export function maskCnpjInput(input: string): string {
  const c = sanitizeCnpj(input).slice(0, 14);
  let out = c.slice(0, 2);
  if (c.length > 2) out += "." + c.slice(2, 5);
  if (c.length > 5) out += "." + c.slice(5, 8);
  if (c.length > 8) out += "/" + c.slice(8, 12);
  if (c.length > 12) out += "-" + c.slice(12, 14);
  return out;
}

export function isMatriz(cnpj: string): boolean {
  return sanitizeCnpj(cnpj).slice(8, 12) === "0001";
}

/** Raiz do CNPJ (8 primeiros caracteres) — usada em consultas de sanções por grupo econômico. */
export function cnpjRaiz(cnpj: string): string {
  return sanitizeCnpj(cnpj).slice(0, 8);
}
