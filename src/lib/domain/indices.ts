/**
 * Índices contábeis de qualificação econômico-financeira (Art. 69, §1º, Lei 14.133/2021).
 * Fórmulas consagradas (IN SEGES/MP nº 3/2018 — SICAF):
 *
 *   LG = (Ativo Circulante + Realizável a Longo Prazo) / (Passivo Circulante + Passivo Não Circulante)
 *   LC = Ativo Circulante / Passivo Circulante
 *   SG = Ativo Total / (Passivo Circulante + Passivo Não Circulante)
 *
 * Quando algum índice ≤ 1, o edital costuma admitir comprovação alternativa de
 * Patrimônio Líquido (ou capital social) mínimo de até 10% do valor estimado (Art. 69, §4º).
 */

export interface DadosBalanco {
  ativoCirculante: number;
  realizavelLongoPrazo: number;
  ativoTotal: number;
  passivoCirculante: number;
  passivoNaoCirculante: number;
  patrimonioLiquido: number;
}

export type IndiceId = "LG" | "LC" | "SG";

export interface ResultadoIndice {
  id: IndiceId;
  nome: string;
  formula: string;
  valor: number | null;
  atende: boolean | null;
}

export interface ResultadoIndices {
  indices: ResultadoIndice[];
  todosAtendem: boolean | null;
  patrimonioLiquido: {
    exigido: number | null;
    apresentado: number;
    atende: boolean | null;
  };
  /** Habilitado se todos os índices atendem OU (quando houver valor estimado) o PL mínimo é atendido. */
  habilitado: boolean | null;
  alertas: string[];
}

const div = (a: number, b: number): number | null => (b > 0 ? a / b : null);

export function arredondar(v: number | null, casas = 2): number | null {
  if (v == null || !Number.isFinite(v)) return null;
  const f = 10 ** casas;
  return Math.round(v * f) / f;
}

export function calcularIndices(
  d: DadosBalanco,
  opts: { minimo?: number; valorEstimado?: number | null; percentualPL?: number } = {},
): ResultadoIndices {
  const minimo = opts.minimo ?? 1;
  const percentualPL = opts.percentualPL ?? 0.1;
  const exigivelTotal = d.passivoCirculante + d.passivoNaoCirculante;
  const alertas: string[] = [];

  const lg = div(d.ativoCirculante + d.realizavelLongoPrazo, exigivelTotal);
  const lc = div(d.ativoCirculante, d.passivoCirculante);
  const sg = div(d.ativoTotal, exigivelTotal);

  if (exigivelTotal === 0) alertas.push("Passivo exigível igual a zero: LG e SG são indeterminados (situação de solvência plena). Confirme os valores.");
  if (d.passivoCirculante === 0) alertas.push("Passivo circulante igual a zero: LC indeterminado.");

  const somaPassivo = exigivelTotal + d.patrimonioLiquido;
  if (d.ativoTotal > 0 && Math.abs(somaPassivo - d.ativoTotal) > Math.max(1, d.ativoTotal * 0.005)) {
    alertas.push(
      `Ativo Total (${d.ativoTotal.toLocaleString("pt-BR")}) difere de Passivo + PL (${somaPassivo.toLocaleString("pt-BR")}). Verifique o balanço.`,
    );
  }
  if (d.ativoCirculante + d.realizavelLongoPrazo > d.ativoTotal && d.ativoTotal > 0) {
    alertas.push("AC + RLP maior que o Ativo Total: valores inconsistentes.");
  }
  if (d.patrimonioLiquido < 0) alertas.push("Patrimônio Líquido negativo (passivo a descoberto).");

  // Índice indeterminado por divisor zero com numerador positivo ⇒ considera atendido.
  const avalia = (v: number | null, numerador: number): boolean | null =>
    v == null ? (numerador > 0 ? true : null) : v >= minimo - 1e-9;

  const indices: ResultadoIndice[] = [
    { id: "LG", nome: "Liquidez Geral", formula: "(AC + RLP) ÷ (PC + PNC)", valor: arredondar(lg), atende: avalia(lg, d.ativoCirculante + d.realizavelLongoPrazo) },
    { id: "LC", nome: "Liquidez Corrente", formula: "AC ÷ PC", valor: arredondar(lc), atende: avalia(lc, d.ativoCirculante) },
    { id: "SG", nome: "Solvência Geral", formula: "AT ÷ (PC + PNC)", valor: arredondar(sg), atende: avalia(sg, d.ativoTotal) },
  ];

  const avaliados = indices.map((i) => i.atende);
  const todosAtendem = avaliados.some((a) => a === null) ? null : avaliados.every(Boolean);

  const exigidoPL = opts.valorEstimado && opts.valorEstimado > 0 ? opts.valorEstimado * percentualPL : null;
  const plAtende = exigidoPL == null ? null : d.patrimonioLiquido >= exigidoPL;

  let habilitado: boolean | null = todosAtendem;
  if (todosAtendem === false && plAtende === true) {
    habilitado = true;
    alertas.push("Índices abaixo do mínimo, mas o PL atende ao mínimo exigido — confirme se o edital admite essa alternativa (Art. 69, §4º).");
  }

  return {
    indices,
    todosAtendem,
    patrimonioLiquido: { exigido: exigidoPL, apresentado: d.patrimonioLiquido, atende: plAtende },
    habilitado,
    alertas,
  };
}
