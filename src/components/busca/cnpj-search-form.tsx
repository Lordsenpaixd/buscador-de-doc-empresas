"use client";

import { useEffect, useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { History, Loader2, Search } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { formatCnpj, isValidCnpj, maskCnpjInput, sanitizeCnpj } from "@/lib/cnpj";

const RECENTES_KEY = "doclicita:recentes";

interface Recente {
  cnpj: string;
  nome: string;
}

export function lerRecentes(): Recente[] {
  try {
    return JSON.parse(localStorage.getItem(RECENTES_KEY) ?? "[]");
  } catch {
    return [];
  }
}

export function registrarRecente(r: Recente) {
  try {
    const lista = [r, ...lerRecentes().filter((x) => x.cnpj !== r.cnpj)].slice(0, 6);
    localStorage.setItem(RECENTES_KEY, JSON.stringify(lista));
  } catch {
    /* ignore */
  }
}

export function CnpjSearchForm({ autoFocus, defaultValue = "" }: { autoFocus?: boolean; defaultValue?: string }) {
  const router = useRouter();
  const [value, setValue] = useState(maskCnpjInput(defaultValue));
  const [error, setError] = useState<string | null>(null);
  const [pending, startTransition] = useTransition();
  const [recentes, setRecentes] = useState<Recente[]>([]);

  useEffect(() => setRecentes(lerRecentes()), []);

  function submit(raw: string) {
    const cnpj = sanitizeCnpj(raw);
    if (cnpj.length !== 14) return setError("O CNPJ deve ter 14 caracteres.");
    if (!isValidCnpj(cnpj)) return setError("CNPJ inválido — confira os dígitos verificadores.");
    setError(null);
    startTransition(() => router.push(`/empresa/?cnpj=${cnpj}`));
  }

  return (
    <div className="space-y-3 text-left">
      <form
        onSubmit={(e) => {
          e.preventDefault();
          submit(value);
        }}
        className="flex flex-col gap-2 rounded-xl border bg-card p-2 shadow-lg shadow-primary/5 sm:flex-row"
      >
        <label htmlFor="cnpj" className="sr-only">CNPJ</label>
        <Input
          id="cnpj"
          name="cnpj"
          inputMode="text"
          autoComplete="off"
          autoFocus={autoFocus}
          placeholder="00.000.000/0000-00"
          value={value}
          aria-invalid={Boolean(error)}
          onChange={(e) => {
            setValue(maskCnpjInput(e.target.value));
            setError(null);
          }}
          onPaste={(e) => {
            const pasted = e.clipboardData.getData("text");
            if (sanitizeCnpj(pasted).length === 14) {
              e.preventDefault();
              setValue(maskCnpjInput(pasted));
            }
          }}
          className="h-12 border-0 font-mono text-lg tracking-wide shadow-none focus-visible:ring-0"
        />
        <Button type="submit" size="lg" disabled={pending} className="h-12 sm:px-8">
          {pending ? <Loader2 className="animate-spin" /> : <Search />}
          {pending ? "Consultando…" : "Consultar"}
        </Button>
      </form>
      {error && <p className="px-1 text-sm text-destructive">{error}</p>}

      {recentes.length > 0 && (
        <div className="flex flex-wrap items-center gap-2 px-1 text-xs text-muted-foreground">
          <History className="size-3.5" /> Recentes:
          {recentes.map((r) => (
            <button
              key={r.cnpj}
              type="button"
              onClick={() => submit(r.cnpj)}
              className="rounded-full border bg-background px-2.5 py-1 hover:border-primary hover:text-foreground"
              title={formatCnpj(r.cnpj)}
            >
              {r.nome.length > 28 ? `${r.nome.slice(0, 28)}…` : r.nome}
            </button>
          ))}
        </div>
      )}
    </div>
  );
}
