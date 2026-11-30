"use client";

/**
 * Armazenamento local (IndexedDB) dos documentos enviados pelo usuário.
 * MVP sem backend de arquivos: os PDFs ficam no navegador e entram no dossiê ZIP.
 * Em produção, substitua por upload para S3/R2/Supabase Storage + tabela
 * `DocumentoEmpresa` (ver prisma/schema.prisma) mantendo esta mesma interface.
 */

export interface DocumentoUpload {
  id: string;
  cnpj: string;
  documentoId: string;
  nomeArquivo: string;
  mime: string;
  tamanho: number;
  blob: Blob;
  dataEmissao: string | null;
  dataValidade: string | null;
  /** Ex.: objeto do atestado ("Manutenção predial", "Fornecimento de TI") ou exercício do balanço ("2025"). */
  categoria: string | null;
  criadoEm: string;
}

const DB_NAME = "doclicita";
const STORE = "uploads";

function openDb(): Promise<IDBDatabase> {
  return new Promise((resolve, reject) => {
    const req = indexedDB.open(DB_NAME, 1);
    req.onupgradeneeded = () => {
      const store = req.result.createObjectStore(STORE, { keyPath: "id" });
      store.createIndex("cnpj", "cnpj", { unique: false });
    };
    req.onsuccess = () => resolve(req.result);
    req.onerror = () => reject(req.error);
  });
}

async function tx<T>(mode: IDBTransactionMode, fn: (s: IDBObjectStore) => IDBRequest<T>): Promise<T> {
  const db = await openDb();
  return new Promise((resolve, reject) => {
    const t = db.transaction(STORE, mode);
    const req = fn(t.objectStore(STORE));
    req.onsuccess = () => resolve(req.result);
    req.onerror = () => reject(req.error);
  });
}

export async function listarUploads(cnpj: string): Promise<DocumentoUpload[]> {
  const all = await tx<DocumentoUpload[]>("readonly", (s) => s.index("cnpj").getAll(cnpj));
  return all.sort((a, b) => b.criadoEm.localeCompare(a.criadoEm));
}

export async function salvarUpload(u: Omit<DocumentoUpload, "id" | "criadoEm">): Promise<DocumentoUpload> {
  const full: DocumentoUpload = { ...u, id: crypto.randomUUID(), criadoEm: new Date().toISOString() };
  await tx("readwrite", (s) => s.put(full));
  return full;
}

export async function removerUpload(id: string): Promise<void> {
  await tx("readwrite", (s) => s.delete(id));
}

/** Preferências por CNPJ (representante, dados do edital, balanço) — localStorage. */
export function lerPreferencia<T>(cnpj: string, chave: string, fallback: T): T {
  try {
    const raw = localStorage.getItem(`doclicita:${cnpj}:${chave}`);
    return raw ? { ...fallback, ...JSON.parse(raw) } : fallback;
  } catch {
    return fallback;
  }
}

export function gravarPreferencia(cnpj: string, chave: string, valor: unknown) {
  try {
    localStorage.setItem(`doclicita:${cnpj}:${chave}`, JSON.stringify(valor));
  } catch {
    /* storage cheio / modo privado */
  }
}
