import type {
  DocumentoCategoria,
  OportunidadeDocumentoStatus,
  OportunidadeEventoTipo,
  OportunidadePrioridade,
  OportunidadeStatus,
} from "@/db/schema";

export const KANBAN_COLUMNS: {
  id: OportunidadeStatus;
  label: string;
  colorClass: string;
  headerBg: string;
  badgeClass: string;
}[] = [
  {
    id: "TRIAGEM",
    label: "Triagem",
    colorClass: "border-t-slate-400",
    headerBg: "bg-slate-50",
    badgeClass: "bg-slate-100 text-slate-700 border-slate-200",
  },
  {
    id: "ANALISE",
    label: "Análise",
    colorClass: "border-t-blue-500",
    headerBg: "bg-blue-50/70",
    badgeClass: "bg-blue-50 text-blue-700 border-blue-200",
  },
  {
    id: "PROPOSTA",
    label: "Proposta",
    colorClass: "border-t-indigo-500",
    headerBg: "bg-indigo-50/70",
    badgeClass: "bg-indigo-50 text-indigo-700 border-indigo-200",
  },
  {
    id: "DISPUTA",
    label: "Disputa",
    colorClass: "border-t-amber-500",
    headerBg: "bg-amber-50/70",
    badgeClass: "bg-amber-50 text-amber-800 border-amber-200",
  },
  {
    id: "GANHA",
    label: "Ganha",
    colorClass: "border-t-emerald-500",
    headerBg: "bg-emerald-50/70",
    badgeClass: "bg-emerald-50 text-emerald-700 border-emerald-200",
  },
  {
    id: "PERDIDA",
    label: "Perdida",
    colorClass: "border-t-rose-500",
    headerBg: "bg-rose-50/70",
    badgeClass: "bg-rose-50 text-rose-700 border-rose-200",
  },
];

export const OPORTUNIDADE_STATUS_META: Record<
  OportunidadeStatus,
  { label: string; badgeClass: string }
> = {
  TRIAGEM: {
    label: "Triagem",
    badgeClass: "bg-slate-100 text-slate-700 border-slate-200",
  },
  ANALISE: {
    label: "Análise",
    badgeClass: "bg-blue-50 text-blue-700 border-blue-200",
  },
  PROPOSTA: {
    label: "Proposta",
    badgeClass: "bg-indigo-50 text-indigo-700 border-indigo-200",
  },
  DISPUTA: {
    label: "Disputa",
    badgeClass: "bg-amber-50 text-amber-800 border-amber-200",
  },
  GANHA: {
    label: "Ganha",
    badgeClass: "bg-emerald-50 text-emerald-700 border-emerald-200",
  },
  PERDIDA: {
    label: "Perdida",
    badgeClass: "bg-rose-50 text-rose-700 border-rose-200",
  },
  DESCARTADA: {
    label: "Descartada",
    badgeClass: "bg-zinc-100 text-zinc-600 border-zinc-200",
  },
};

export const OPORTUNIDADE_PRIORIDADE_META: Record<
  OportunidadePrioridade,
  { label: string; badgeClass: string }
> = {
  BAIXA: {
    label: "Baixa",
    badgeClass: "bg-slate-100 text-slate-600 border-slate-200",
  },
  MEDIA: {
    label: "Média",
    badgeClass: "bg-amber-50 text-amber-700 border-amber-200",
  },
  ALTA: {
    label: "Alta",
    badgeClass: "bg-red-50 text-red-700 border-red-200",
  },
};

export const EVENTO_TIPO_META: Record<
  OportunidadeEventoTipo,
  { label: string; badgeClass: string }
> = {
  ABERTURA: {
    label: "Abertura",
    badgeClass: "bg-blue-50 text-blue-700 border-blue-200",
  },
  IMPUGNACAO: {
    label: "Impugnação",
    badgeClass: "bg-rose-50 text-rose-700 border-rose-200",
  },
  ESCLARECIMENTO: {
    label: "Esclarecimento",
    badgeClass: "bg-amber-50 text-amber-800 border-amber-200",
  },
  DISPUTA: {
    label: "Disputa",
    badgeClass: "bg-purple-50 text-purple-700 border-purple-200",
  },
  ENTREGA: {
    label: "Entrega",
    badgeClass: "bg-emerald-50 text-emerald-700 border-emerald-200",
  },
  OUTRO: {
    label: "Outro",
    badgeClass: "bg-slate-100 text-slate-700 border-slate-200",
  },
};

export const DOCUMENTO_CATEGORIA_OPTIONS: {
  value: DocumentoCategoria;
  label: string;
}[] = [
  { value: "CERTIDAO_FEDERAL", label: "Certidão Federal" },
  { value: "CERTIDAO_ESTADUAL", label: "Certidão Estadual" },
  { value: "CERTIDAO_MUNICIPAL", label: "Certidão Municipal" },
  { value: "FGTS", label: "FGTS (CRF)" },
  { value: "TRABALHISTA", label: "Trabalhista (CNDT)" },
  { value: "BALANCO", label: "Balanço Patrimonial" },
  { value: "CONTRATO_SOCIAL", label: "Contrato Social" },
  { value: "ATESTADO_TECNICO", label: "Atestado Técnico" },
  { value: "PROCURACAO", label: "Procuração" },
  { value: "OUTRO", label: "Outro" },
];

export const DOCUMENTO_CATEGORIA_LABELS = Object.fromEntries(
  DOCUMENTO_CATEGORIA_OPTIONS.map((item) => [item.value, item.label]),
) as Record<DocumentoCategoria, string>;

export const CHECKLIST_STATUS_META: Record<
  OportunidadeDocumentoStatus,
  { label: string; badgeClass: string }
> = {
  PENDENTE: {
    label: "Pendente",
    badgeClass: "bg-amber-50 text-amber-800 border-amber-200",
  },
  ANEXADO: {
    label: "Anexado",
    badgeClass: "bg-emerald-50 text-emerald-700 border-emerald-200",
  },
  NAO_APLICAVEL: {
    label: "Não aplicável",
    badgeClass: "bg-slate-100 text-slate-600 border-slate-200",
  },
};
