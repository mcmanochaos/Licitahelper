import { z } from "zod";

export const oportunidadeStatusValues = [
  "TRIAGEM",
  "ANALISE",
  "PROPOSTA",
  "DISPUTA",
  "GANHA",
  "PERDIDA",
  "DESCARTADA",
] as const;

export const oportunidadePrioridadeValues = ["BAIXA", "MEDIA", "ALTA"] as const;

export const oportunidadeEventoTipoValues = [
  "ABERTURA",
  "IMPUGNACAO",
  "ESCLARECIMENTO",
  "DISPUTA",
  "ENTREGA",
  "OUTRO",
] as const;

export const oportunidadeDocumentoStatusValues = [
  "PENDENTE",
  "ANEXADO",
  "NAO_APLICAVEL",
] as const;

export const createOportunidadeSchema = z.object({
  licitacaoId: z.string().uuid("ID de licitação inválido."),
  status: z.enum(oportunidadeStatusValues).optional(),
  favorito: z.boolean().optional(),
  prioridade: z.enum(oportunidadePrioridadeValues).optional(),
  responsavel: z.string().trim().max(120).optional().nullable(),
});

export const updateOportunidadeSchema = z.object({
  status: z.enum(oportunidadeStatusValues).optional(),
  favorito: z.boolean().optional(),
  prioridade: z.enum(oportunidadePrioridadeValues).optional(),
  valorProposta: z
    .union([z.number().nonnegative(), z.string(), z.null()])
    .optional()
    .transform((val) => {
      if (val === undefined) return undefined;
      if (val === null || val === "") return null;
      const num =
        typeof val === "number"
          ? val
          : Number(val.replace(/\./g, "").replace(",", "."));
      return Number.isFinite(num) && num >= 0 ? num.toFixed(2) : null;
    }),
  motivoPerda: z.string().trim().max(1000).optional().nullable(),
  responsavel: z.string().trim().max(120).optional().nullable(),
});

export const reorderOportunidadesSchema = z.object({
  oportunidadeId: z.string().uuid(),
  targetStatus: z.enum(oportunidadeStatusValues),
  motivoPerda: z.string().trim().max(1000).optional().nullable(),
  columns: z
    .array(
      z.object({
        status: z.enum(oportunidadeStatusValues),
        orderedIds: z.array(z.string().uuid()),
      }),
    )
    .min(1),
});

export const createNotaSchema = z.object({
  autor: z.string().trim().min(1).max(120).optional().default("Equipe"),
  conteudo: z
    .string()
    .trim()
    .min(1, "Escreva o conteúdo da nota.")
    .max(4000, "Nota muito longa."),
});

export const createEventoSchema = z.object({
  titulo: z
    .string()
    .trim()
    .min(2, "Informe o título do prazo/evento.")
    .max(200),
  tipo: z.enum(oportunidadeEventoTipoValues).default("OUTRO"),
  dataHora: z.string().min(1, "Informe a data e hora."),
  concluido: z.boolean().optional().default(false),
});

export const updateEventoSchema = z.object({
  titulo: z.string().trim().min(2).max(200).optional(),
  tipo: z.enum(oportunidadeEventoTipoValues).optional(),
  dataHora: z.string().min(1).optional(),
  concluido: z.boolean().optional(),
});

export const createChecklistItemSchema = z.object({
  nomeExigido: z
    .string()
    .trim()
    .min(2, "Informe o nome do documento exigido.")
    .max(200),
  obrigatorio: z.boolean().optional().default(true),
  documentoId: z.string().uuid().optional().nullable(),
  status: z.enum(oportunidadeDocumentoStatusValues).optional(),
});

export const updateChecklistItemSchema = z.object({
  nomeExigido: z.string().trim().min(2).max(200).optional(),
  obrigatorio: z.boolean().optional(),
  documentoId: z.string().uuid().optional().nullable(),
  status: z.enum(oportunidadeDocumentoStatusValues).optional(),
});
