import { and, asc, eq } from "drizzle-orm";
import { db } from "@/db";
import {
  documentos,
  type Documento,
  type DocumentoCategoria,
} from "@/db/schema";
import { getOrganizationId } from "@/lib/tenant";
import {
  calcularStatusDocumento,
  isDocumentoAlertaMenu,
  resumirDocumentos,
  type StatusValidadeDocumento,
} from "./status";

export interface DocumentoComStatus extends Documento {
  statusValidade: StatusValidadeDocumento;
  diasRestantes: number | null;
  statusLabel: string;
  statusDetalhe: string;
  statusBadgeClass: string;
}

export interface DocumentosResumo {
  total: number;
  validos: number;
  vencendo30d: number;
  vencidos: number;
  criticos: number;
  semValidade: number;
  alertasMenu: number;
}

export async function listDocumentosComStatus(
  filters: {
    q?: string;
    categoria?: DocumentoCategoria;
    status?: StatusValidadeDocumento;
  } = {},
  organizationId: string = getOrganizationId(),
): Promise<{ items: DocumentoComStatus[]; resumo: DocumentosResumo }> {
  const conditions = [eq(documentos.organizationId, organizationId)];
  if (filters.categoria) {
    conditions.push(eq(documentos.categoria, filters.categoria));
  }

  const allOrgDocs = await db
    .select()
    .from(documentos)
    .where(eq(documentos.organizationId, organizationId))
    .orderBy(asc(documentos.dataValidade), asc(documentos.nome));

  const resumo = resumirDocumentos(allOrgDocs.map((d) => d.dataValidade));

  const filteredDocs = allOrgDocs.filter((doc) => {
    if (filters.categoria && doc.categoria !== filters.categoria) {
      return false;
    }
    if (filters.q && filters.q.trim().length > 0) {
      const needle = filters.q.trim().toLowerCase();
      const hay = [doc.nome, doc.orgaoEmissor ?? "", doc.numeroDocumento ?? ""]
        .join(" ")
        .toLowerCase();
      if (!hay.includes(needle)) return false;
    }
    return true;
  });

  const enriched: DocumentoComStatus[] = filteredDocs
    .map((doc) => {
      const info = calcularStatusDocumento(doc.dataValidade);
      return {
        ...doc,
        statusValidade: info.status,
        diasRestantes: info.diasRestantes,
        statusLabel: info.label,
        statusDetalhe: info.detalhe,
        statusBadgeClass: info.badgeClass,
      };
    })
    .filter((doc) => !filters.status || doc.statusValidade === filters.status);

  return { items: enriched, resumo };
}

export async function countDocumentosAlertaMenu(
  organizationId: string = getOrganizationId(),
): Promise<number> {
  const rows = await db
    .select({ dataValidade: documentos.dataValidade })
    .from(documentos)
    .where(eq(documentos.organizationId, organizationId));

  let total = 0;
  for (const row of rows) {
    const info = calcularStatusDocumento(row.dataValidade);
    if (isDocumentoAlertaMenu(info.status)) {
      total += 1;
    }
  }
  return total;
}

export async function getDocumentoById(
  id: string,
  organizationId: string = getOrganizationId(),
): Promise<Documento | null> {
  const [doc] = await db
    .select()
    .from(documentos)
    .where(
      and(
        eq(documentos.id, id),
        eq(documentos.organizationId, organizationId),
      ),
    )
    .limit(1);
  return doc ?? null;
}
