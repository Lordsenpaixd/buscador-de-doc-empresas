"use client";

import { useState } from "react";
import { Loader2, Upload } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import type { TipoDocumento } from "@/lib/domain/documentos";
import { salvarUpload, type DocumentoUpload } from "@/lib/storage/uploads";
import { addDaysISO, todayISO } from "@/lib/utils";

const MAX_MB = 15;

const CATEGORIA_LABEL: Record<string, string> = {
  atestados_capacidade: "Objeto / categoria do atestado",
  balanco_dre: "Exercício social (ex.: 2025)",
  docs_socios: "Nome do sócio/administrador",
  registro_conselho: "Conselho (CREA, CAU, CRA...)",
};

export function UploadForm({ cnpj, doc, onSaved }: { cnpj: string; doc: TipoDocumento; onSaved: (u: DocumentoUpload) => void }) {
  const [file, setFile] = useState<File | null>(null);
  const [emissao, setEmissao] = useState(todayISO());
  const [validade, setValidade] = useState(doc.validadeDias ? addDaysISO(todayISO(), doc.validadeDias) : "");
  const [categoria, setCategoria] = useState("");
  const [saving, setSaving] = useState(false);
  const [erro, setErro] = useState<string | null>(null);
  const catLabel = CATEGORIA_LABEL[doc.id];

  async function onSubmit(e: React.FormEvent) {
    e.preventDefault();
    if (!file) return setErro("Selecione um arquivo.");
    if (file.size > MAX_MB * 1024 * 1024) return setErro(`Arquivo maior que ${MAX_MB} MB.`);
    setSaving(true);
    setErro(null);
    try {
      const saved = await salvarUpload({
        cnpj,
        documentoId: doc.id,
        nomeArquivo: file.name,
        mime: file.type || "application/octet-stream",
        tamanho: file.size,
        blob: file,
        dataEmissao: emissao || null,
        dataValidade: validade || null,
        categoria: categoria.trim() || null,
      });
      onSaved(saved);
      setFile(null);
      setCategoria("");
      (e.target as HTMLFormElement).reset();
    } catch (err) {
      setErro(`Falha ao salvar: ${(err as Error).message}`);
    } finally {
      setSaving(false);
    }
  }

  return (
    <form onSubmit={onSubmit} className="grid gap-3 rounded-lg border border-dashed bg-muted/40 p-3 sm:grid-cols-2 lg:grid-cols-[2fr_1fr_1fr_auto] lg:items-end">
      <div className="space-y-1.5 sm:col-span-2 lg:col-span-1">
        <Label htmlFor={`file-${doc.id}`} className="text-xs">Arquivo (PDF ou imagem)</Label>
        <Input id={`file-${doc.id}`} type="file" accept="application/pdf,image/*" onChange={(e) => setFile(e.target.files?.[0] ?? null)} />
      </div>
      <div className="space-y-1.5">
        <Label htmlFor={`em-${doc.id}`} className="text-xs">Emissão</Label>
        <Input id={`em-${doc.id}`} type="date" value={emissao} onChange={(e) => {
          setEmissao(e.target.value);
          if (doc.validadeDias && e.target.value) setValidade(addDaysISO(e.target.value, doc.validadeDias));
        }} />
      </div>
      <div className="space-y-1.5">
        <Label htmlFor={`val-${doc.id}`} className="text-xs">
          Validade {doc.validadeDias ? <span className="text-muted-foreground">(padrão {doc.validadeDias}d)</span> : null}
        </Label>
        <Input id={`val-${doc.id}`} type="date" value={validade} onChange={(e) => setValidade(e.target.value)} />
      </div>
      <Button type="submit" disabled={saving || !file} className="sm:col-span-2 lg:col-span-1">
        {saving ? <Loader2 className="animate-spin" /> : <Upload />} Anexar
      </Button>
      {catLabel && (
        <div className="space-y-1.5 sm:col-span-2 lg:col-span-4">
          <Label htmlFor={`cat-${doc.id}`} className="text-xs">{catLabel}</Label>
          <Input id={`cat-${doc.id}`} value={categoria} onChange={(e) => setCategoria(e.target.value)} placeholder={catLabel} />
        </div>
      )}
      {erro && <p className="text-xs text-destructive sm:col-span-2 lg:col-span-4">{erro}</p>}
    </form>
  );
}
