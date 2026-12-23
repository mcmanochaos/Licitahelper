import { z } from "zod";
import { DOCUMENTO_CATEGORIA_OPTIONS } from "@/lib/constants/gestao";
import type { DocumentoCategoria } from "@/db/schema";

export const MAX_UPLOAD_SIZE_BYTES = 15 * 1024 * 1024; // 15 MB

const ALLOWED_EXTENSIONS = new Set([
  ".pdf",
  ".png",
  ".jpg",
  ".jpeg",
  ".doc",
  ".docx",
  ".zip",
]);

const ALLOWED_MIME_TYPES = new Set([
  "application/pdf",
  "image/png",
  "image/jpeg",
  "image/jpg",
  "application/msword",
  "application/vnd.openxmlformats-officedocument.wordprocessingml.document",
  "application/zip",
  "application/x-zip-compressed",
]);

export function sanitizeFileName(rawName: string): string {
  const base = rawName.split(/[/\\]/).pop() ?? "documento";
  const lastDot = base.lastIndexOf(".");
  const namePart = lastDot > 0 ? base.slice(0, lastDot) : base;
  const extPart = lastDot > 0 ? base.slice(lastDot).toLowerCase() : "";

  const cleanName = namePart
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .replace(/[^a-zA-Z0-9_-]+/g, "-")
    .replace(/-+/g, "-")
    .replace(/^-|-$/g, "")
    .slice(0, 80);

  const cleanExt = extPart.replace(/[^a-z0-9.]/g, "");
  return `${cleanName || "arquivo"}${cleanExt}`;
}

export function getFileExtension(fileName: string): string {
  const base = fileName.split(/[/\\]/).pop() ?? "";
  const idx = base.lastIndexOf(".");
  if (idx <= 0) return "";
  return base.slice(idx).toLowerCase();
}

export function validateUploadedFile(file: {
  name: string;
  type: string;
  size: number;
}): { ok: true; safeName: string } | { ok: false; error: string } {
  if (!file || file.size <= 0) {
    return { ok: false, error: "Arquivo vazio ou ausente." };
  }

  if (file.size > MAX_UPLOAD_SIZE_BYTES) {
    return {
      ok: false,
      error: "Arquivo excede o limite máximo de 15 MB.",
    };
  }

  const ext = getFileExtension(file.name);
  if (!ALLOWED_EXTENSIONS.has(ext)) {
    return {
      ok: false,
      error:
        "Tipo de arquivo não permitido. Envie PDF, PNG, JPG, DOC, DOCX ou ZIP.",
    };
  }

  if (file.type && !ALLOWED_MIME_TYPES.has(file.type.toLowerCase())) {
    return {
      ok: false,
      error:
        "Formato MIME inválido. Envie apenas PDF, PNG, JPG, DOC, DOCX ou ZIP.",
    };
  }

  return { ok: true, safeName: sanitizeFileName(file.name) };
}

const CATEGORIA_VALUES = DOCUMENTO_CATEGORIA_OPTIONS.map((o) => o.value) as [
  DocumentoCategoria,
  ...DocumentoCategoria[],
];

const optionalDateString = z
  .string()
  .trim()
  .optional()
  .transform((val) => (val && val.length > 0 ? val : null))
  .refine(
    (val) => val === null || /^\d{4}-\d{2}-\d{2}$/.test(val),
    "Data inválida (use o formato AAAA-MM-DD).",
  );

const optionalText = z
  .string()
  .trim()
  .optional()
  .transform((val) => (val && val.length > 0 ? val : null));

export const documentoMetadataSchema = z.object({
  nome: z
    .string()
    .trim()
    .min(2, "Informe o nome do documento (mín. 2 caracteres).")
    .max(160, "Nome muito longo."),
  categoria: z.enum(CATEGORIA_VALUES, {
    message: "Selecione uma categoria válida.",
  }),
  numeroDocumento: optionalText,
  orgaoEmissor: optionalText,
  dataEmissao: optionalDateString,
  dataValidade: optionalDateString,
  observacoes: optionalText,
});

export type DocumentoMetadataInput = z.infer<typeof documentoMetadataSchema>;
