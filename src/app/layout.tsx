import type { Metadata } from "next";
import Link from "next/link";
import { FileCheck2 } from "lucide-react";
import "./globals.css";

export const metadata: Metadata = {
  title: { default: "DocLicita — Habilitação para Licitações", template: "%s · DocLicita" },
  description:
    "Digite o CNPJ e obtenha o checklist completo de habilitação (Lei nº 14.133/2021): certidões, sanções, índices contábeis, declarações e dossiê em ZIP.",
};

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="pt-BR">
      <body className="min-h-screen flex flex-col">
        <header className="sticky top-0 z-30 border-b bg-background/85 backdrop-blur">
          <div className="mx-auto flex h-14 max-w-7xl items-center justify-between px-4">
            <Link href="/" className="flex items-center gap-2 font-semibold tracking-tight">
              <span className="grid size-8 place-items-center rounded-lg bg-primary text-primary-foreground">
                <FileCheck2 className="size-4.5" />
              </span>
              DocLicita
              <span className="hidden rounded bg-muted px-1.5 py-0.5 text-[10px] font-medium text-muted-foreground sm:inline">
                Lei 14.133/2021
              </span>
            </Link>
            <nav className="flex items-center gap-4 text-sm text-muted-foreground">
              <Link href="/" className="hover:text-foreground">Nova consulta</Link>
              <a href="https://www.gov.br/compras/pt-br" target="_blank" rel="noreferrer" className="hidden hover:text-foreground sm:inline">
                Compras.gov.br
              </a>
            </nav>
          </div>
        </header>
        <main className="flex-1">{children}</main>
        <footer className="border-t py-6 text-center text-xs text-muted-foreground">
          DocLicita — dados de fontes públicas (RFB, CGU, TCU, CNJ). Sempre confira as certidões nos portais oficiais e as exigências do edital.
        </footer>
      </body>
    </html>
  );
}
