import { PDFDocument, PDFFont, PDFPage, PageSizes, StandardFonts, rgb, type RGB } from "pdf-lib";

/**
 * Construtor de PDFs A4 com fluxo de texto (quebra automática de linha e de
 * página, parágrafos justificados, tabelas chave/valor e bloco de assinatura).
 * Usa fontes padrão (Helvetica / WinAnsi) — sem download de fontes, roda no
 * navegador e no servidor.
 */

const WINANSI_EXTRA = new Set("€‚ƒ„…†‡ˆ‰Š‹ŒŽ‘’“”•–—˜™š›œžŸ");

/** Garante que o texto é codificável em WinAnsi (fontes padrão do PDF). */
export function toWinAnsi(text: string): string {
  return Array.from((text ?? "").normalize("NFC"))
    .map((ch) => {
      const code = ch.codePointAt(0)!;
      if (ch === "\n" || ch === "\t") return ch === "\t" ? "    " : ch;
      if ((code >= 0x20 && code <= 0x7e) || (code >= 0xa0 && code <= 0xff) || WINANSI_EXTRA.has(ch)) return ch;
      if (ch === "≥") return ">=";
      if (ch === "≤") return "<=";
      if (ch === "✓" || ch === "✔") return "[x]";
      const base = ch.normalize("NFD").replace(/[̀-ͯ]/g, "");
      return base && base.codePointAt(0)! <= 0xff ? base : "?";
    })
    .join("");
}

export const COLORS = {
  text: rgb(0.1, 0.12, 0.16),
  muted: rgb(0.4, 0.43, 0.48),
  primary: rgb(0.05, 0.27, 0.55),
  line: rgb(0.8, 0.82, 0.86),
  green: rgb(0.08, 0.55, 0.3),
  yellow: rgb(0.75, 0.55, 0.05),
  red: rgb(0.75, 0.15, 0.15),
  gray: rgb(0.45, 0.47, 0.5),
};

export interface TextOpts {
  size?: number;
  bold?: boolean;
  color?: RGB;
  align?: "left" | "center" | "right" | "justify";
  indent?: number;
  spacingAfter?: number;
  lineHeight?: number;
}

export class PdfBuilder {
  private doc!: PDFDocument;
  private font!: PDFFont;
  private bold!: PDFFont;
  private page!: PDFPage;
  private y = 0;
  readonly margin = { top: 64, bottom: 64, left: 64, right: 64 };
  private constructor(private footerText: string) {}

  static async create(opts: { title: string; footer?: string; author?: string }): Promise<PdfBuilder> {
    const b = new PdfBuilder(opts.footer ?? "Documento gerado pelo DocLicita");
    b.doc = await PDFDocument.create();
    b.doc.setTitle(toWinAnsi(opts.title));
    b.doc.setAuthor(toWinAnsi(opts.author ?? "DocLicita"));
    b.doc.setProducer("DocLicita (pdf-lib)");
    b.doc.setCreator("DocLicita");
    b.doc.setCreationDate(new Date());
    b.font = await b.doc.embedFont(StandardFonts.Helvetica);
    b.bold = await b.doc.embedFont(StandardFonts.HelveticaBold);
    b.newPage();
    return b;
  }

  get width() {
    return this.page.getWidth() - this.margin.left - this.margin.right;
  }

  newPage() {
    this.page = this.doc.addPage(PageSizes.A4);
    this.y = this.page.getHeight() - this.margin.top;
  }

  private ensureSpace(h: number) {
    if (this.y - h < this.margin.bottom) this.newPage();
  }

  space(h = 12) {
    this.y -= h;
    if (this.y < this.margin.bottom) this.newPage();
  }

  private wrap(text: string, font: PDFFont, size: number, maxWidth: number): string[] {
    const lines: string[] = [];
    for (const paragraph of text.split("\n")) {
      const words = paragraph.split(/\s+/).filter(Boolean);
      let line = "";
      for (const w of words) {
        const test = line ? `${line} ${w}` : w;
        if (font.widthOfTextAtSize(test, size) <= maxWidth) {
          line = test;
        } else {
          if (line) lines.push(line);
          // palavra maior que a linha: quebra forçada
          let rest = w;
          while (font.widthOfTextAtSize(rest, size) > maxWidth) {
            let i = rest.length;
            while (i > 1 && font.widthOfTextAtSize(rest.slice(0, i), size) > maxWidth) i--;
            lines.push(rest.slice(0, i));
            rest = rest.slice(i);
          }
          line = rest;
        }
      }
      lines.push(line);
    }
    return lines;
  }

  text(raw: string, o: TextOpts = {}) {
    const size = o.size ?? 11;
    const font = o.bold ? this.bold : this.font;
    const lh = o.lineHeight ?? size * 1.45;
    const indent = o.indent ?? 0;
    const maxW = this.width - indent;
    const lines = this.wrap(toWinAnsi(raw), font, size, maxW);

    lines.forEach((line, idx) => {
      this.ensureSpace(lh);
      const lineW = font.widthOfTextAtSize(line, size);
      const isLast = idx === lines.length - 1;
      let x = this.margin.left + indent;
      if (o.align === "center") x = this.margin.left + (this.width - lineW) / 2;
      if (o.align === "right") x = this.margin.left + this.width - lineW;

      if (o.align === "justify" && !isLast && line.includes(" ")) {
        const words = line.split(" ");
        const wordsW = words.reduce((s, w) => s + font.widthOfTextAtSize(w, size), 0);
        const gap = (maxW - wordsW) / (words.length - 1);
        let cx = x;
        for (const w of words) {
          this.page.drawText(w, { x: cx, y: this.y - size, size, font, color: o.color ?? COLORS.text });
          cx += font.widthOfTextAtSize(w, size) + gap;
        }
      } else {
        this.page.drawText(line, { x, y: this.y - size, size, font, color: o.color ?? COLORS.text });
      }
      this.y -= lh;
    });
    this.y -= o.spacingAfter ?? 4;
  }

  heading(text: string, size = 14) {
    this.ensureSpace(size * 3);
    this.text(text, { size, bold: true, color: COLORS.primary, spacingAfter: 6 });
  }

  rule(color = COLORS.line) {
    this.ensureSpace(10);
    this.page.drawLine({
      start: { x: this.margin.left, y: this.y },
      end: { x: this.margin.left + this.width, y: this.y },
      thickness: 0.7,
      color,
    });
    this.y -= 10;
  }

  /** Tabela simples de 2 colunas (rótulo | valor). */
  keyValues(rows: [string, string][], labelWidth = 150) {
    const size = 9.5;
    for (const [k, v] of rows) {
      const valueLines = this.wrap(toWinAnsi(v || "—"), this.font, size, this.width - labelWidth);
      const h = valueLines.length * size * 1.4 + 4;
      this.ensureSpace(h);
      this.page.drawText(toWinAnsi(k), { x: this.margin.left, y: this.y - size, size, font: this.bold, color: COLORS.muted });
      valueLines.forEach((l, i) =>
        this.page.drawText(l, { x: this.margin.left + labelWidth, y: this.y - size - i * size * 1.4, size, font: this.font, color: COLORS.text }),
      );
      this.y -= h;
    }
    this.y -= 4;
  }

  /** Linha com "pílula" de status colorida à direita. */
  statusRow(label: string, status: string, color: RGB, detail?: string) {
    const size = 9.5;
    const badgeW = 78;
    const lines = this.wrap(toWinAnsi(label), this.bold, size, this.width - badgeW - 10);
    const detailLines = detail ? this.wrap(toWinAnsi(detail), this.font, 8.5, this.width - badgeW - 10) : [];
    const h = lines.length * size * 1.35 + detailLines.length * 8.5 * 1.35 + 6;
    this.ensureSpace(h);
    const top = this.y;
    lines.forEach((l, i) => this.page.drawText(l, { x: this.margin.left, y: top - size - i * size * 1.35, size, font: this.bold, color: COLORS.text }));
    detailLines.forEach((l, i) =>
      this.page.drawText(l, { x: this.margin.left, y: top - size - lines.length * size * 1.35 - i * 8.5 * 1.35, size: 8.5, font: this.font, color: COLORS.muted }),
    );
    const bx = this.margin.left + this.width - badgeW;
    this.page.drawRectangle({ x: bx, y: top - 14, width: badgeW, height: 14, color, opacity: 0.12, borderColor: color, borderWidth: 0.6 });
    const st = toWinAnsi(status);
    const tw = this.bold.widthOfTextAtSize(st, 7.5);
    this.page.drawText(st, { x: bx + (badgeW - tw) / 2, y: top - 10.5, size: 7.5, font: this.bold, color });
    this.y -= h;
  }

  signature(nome: string, linhas: string[]) {
    this.ensureSpace(110);
    this.space(48);
    const w = 260;
    const x = this.margin.left + (this.width - w) / 2;
    this.page.drawLine({ start: { x, y: this.y }, end: { x: x + w, y: this.y }, thickness: 0.8, color: COLORS.text });
    this.y -= 6;
    this.text(nome, { align: "center", bold: true, size: 10.5, spacingAfter: 0 });
    for (const l of linhas.filter(Boolean)) this.text(l, { align: "center", size: 9.5, color: COLORS.muted, spacingAfter: 0 });
  }

  async save(): Promise<Uint8Array> {
    const pages = this.doc.getPages();
    const footer = toWinAnsi(this.footerText);
    pages.forEach((p, i) => {
      const txt = `${footer}  •  Página ${i + 1} de ${pages.length}`;
      const w = this.font.widthOfTextAtSize(txt, 7.5);
      p.drawText(txt, { x: (p.getWidth() - w) / 2, y: 30, size: 7.5, font: this.font, color: COLORS.gray });
    });
    return this.doc.save();
  }
}

/** Mescla vários PDFs (ex.: "Declarações Unificadas"). */
export async function mergePdfs(files: Uint8Array[], title: string): Promise<Uint8Array> {
  const out = await PDFDocument.create();
  out.setTitle(toWinAnsi(title));
  for (const bytes of files) {
    const src = await PDFDocument.load(bytes);
    const pages = await out.copyPages(src, src.getPageIndices());
    pages.forEach((p) => out.addPage(p));
  }
  return out.save();
}
