import type { NewItemLicitacao, NewLicitacao } from "@/db/schema";
import { MODALIDADE_BY_CODE } from "@/lib/constants/pncp";
import type { PncpContratacao, PncpItem } from "./types";

export interface PncpIdentificador {
  cnpj: string;
  ano: number;
  sequencial: number;
}

export function parseNumeroControlePNCP(
  numeroControlePNCP: string,
): PncpIdentificador | null {
  const match = /^(\d{14})-\d+-(\d+)\/(\d{4})$/.exec(numeroControlePNCP.trim());
  if (!match) return null;
  return {
    cnpj: match[1],
    sequencial: Number(match[2]),
    ano: Number(match[3]),
  };
}

export function buildPncpEditalUrl(
  cnpj: string,
  ano: number,
  sequencial: number,
): string {
  return `https://pncp.gov.br/app/editais/${cnpj}/${ano}/${sequencial}`;
}

function parseDateSafe(raw: string | null | undefined): Date | null {
  if (!raw) return null;
  const parsed = new Date(raw);
  return Number.isNaN(parsed.getTime()) ? null : parsed;
}

function isValidHttpUrl(raw: string | null | undefined): raw is string {
  if (!raw) return false;
  try {
    const parsed = new URL(raw.trim());
    return parsed.protocol === "http:" || parsed.protocol === "https:";
  } catch {
    return false;
  }
}

function formatDecimal(
  val: number | null | undefined,
  decimals: number,
): string | null {
  if (val === null || val === undefined || !Number.isFinite(val)) return null;
  return val.toFixed(decimals);
}

export function mapPncpContratacaoToRow(
  item: PncpContratacao,
  fallbackModalidadeCodigo?: number,
): NewLicitacao {
  const numeroControlePNCP = item.numeroControlePNCP.trim();
  const parsedId = parseNumeroControlePNCP(numeroControlePNCP);

  const rawCnpj = item.orgaoEntidade?.cnpj ?? parsedId?.cnpj ?? "";
  const cnpjOrgao = rawCnpj.replace(/\D/g, "").padStart(14, "0").slice(0, 14);

  const anoCompra = item.anoCompra ?? parsedId?.ano ?? null;
  const sequencialCompra =
    item.sequencialCompra ?? parsedId?.sequencial ?? null;

  const codigoModalidade =
    item.modalidadeId ??
    item.codigoModalidadeContratacao ??
    fallbackModalidadeCodigo ??
    null;

  const modalidade =
    item.modalidadeNome?.trim() ||
    (codigoModalidade !== null
      ? MODALIDADE_BY_CODE.get(codigoModalidade)
      : undefined) ||
    "Outra modalidade";

  const ufRaw = (item.unidadeOrgao?.ufSigla ?? "DF").trim().toUpperCase();
  const uf = ufRaw.length === 2 ? ufRaw : "DF";

  const fallbackUrl =
    cnpjOrgao.length === 14 && anoCompra && sequencialCompra
      ? buildPncpEditalUrl(cnpjOrgao, anoCompra, sequencialCompra)
      : null;

  const urlEdital = isValidHttpUrl(item.linkSistemaOrigem)
    ? item.linkSistemaOrigem.trim()
    : fallbackUrl;

  return {
    numeroControlePNCP,
    cnpjOrgao,
    razaoSocialOrgao:
      item.orgaoEntidade?.razaoSocial?.trim() || "Órgão não informado",
    uf,
    municipio: item.unidadeOrgao?.municipioNome?.trim() || null,
    modalidade,
    codigoModalidade,
    objeto: item.objetoCompra?.trim() || "Objeto não informado",
    valorEstimado: formatDecimal(item.valorTotalEstimado, 2),
    dataPublicacao: parseDateSafe(item.dataPublicacaoPncp),
    dataAberturaProposta: parseDateSafe(item.dataAberturaProposta),
    dataEncerramentoProposta: parseDateSafe(item.dataEncerramentoProposta),
    status: item.situacaoCompraNome?.trim() || "Divulgada no PNCP",
    urlEdital,
    origem: "PNCP",
    anoCompra,
    sequencialCompra,
    numeroCompra:
      item.numeroCompra !== null && item.numeroCompra !== undefined
        ? String(item.numeroCompra).trim()
        : null,
    modoDisputa: item.modoDisputaNome?.trim() || null,
    srp: item.srp ?? null,
    updatedAt: new Date(),
  };
}

export function mapPncpItemToRow(
  licitacaoId: string,
  item: PncpItem,
): NewItemLicitacao {
  return {
    licitacaoId,
    numeroItem: item.numeroItem,
    descricao: item.descricao?.trim() || `Item ${item.numeroItem}`,
    quantidade: formatDecimal(item.quantidade, 4),
    unidade: item.unidadeMedida?.trim() || null,
    valorUnitarioEstimado: formatDecimal(item.valorUnitarioEstimado, 4),
    valorTotal: formatDecimal(item.valorTotal, 2),
  };
}
