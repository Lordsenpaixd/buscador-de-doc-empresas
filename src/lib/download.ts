"use client";

export function downloadBlob(blob: Blob, filename: string) {
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url;
  a.download = filename;
  document.body.appendChild(a);
  a.click();
  a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 2_000);
}

export function downloadPdf(bytes: Uint8Array, filename: string) {
  downloadBlob(new Blob([bytes as BlobPart], { type: "application/pdf" }), filename);
}
