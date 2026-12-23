export type StatusValidadeDocumento =
  | "SEM_VALIDADE"
  | "VENCIDO"
  | "CRITICO"
  | "ATENCAO"
  | "VALIDO";

export interface DocumentoStatusResult {
  status: StatusValidadeDocumento;
  diasRestantes: number | null;
  label: string;
  detalhe: string;
  badgeClass: string;
}

const MS_PER_DAY = 24 * 60 * 60 * 1000;

function toUtcDayMs(input: Date | string): number | null {
  if (input instanceof Date) {
    if (Number.isNaN(input.getTime())) return null;
    return Date.UTC(
      input.getUTCFullYear(),
      input.getUTCMonth(),
      input.getUTCDate(),
    );
  }

  const trimmed = input.trim();
  if (!trimmed) return null;

  const isoDateMatch = /^(\d{4})-(\d{2})-(\d{2})/.exec(trimmed);
  if (isoDateMatch) {
    const year = Number(isoDateMatch[1]);
    const month = Number(isoDateMatch[2]) - 1;
    const day = Number(isoDateMatch[3]);
    return Date.UTC(year, month, day);
  }

  const parsed = new Date(trimmed);
  if (Number.isNaN(parsed.getTime())) return null;
  return Date.UTC(
    parsed.getUTCFullYear(),
    parsed.getUTCMonth(),
    parsed.getUTCDate(),
  );
}

/**
 * Helper puro para classificar a validade de uma certidão/documento.
 * - Sem dataValidade -> SEM_VALIDADE
 * - < hoje           -> VENCIDO (vermelho)
 * - <= 7 dias        -> CRITICO (laranja/vermelho)
 * - <= 30 dias       -> ATENCAO (amarelo)
 * - > 30 dias        -> VALIDO (verde)
 */
export function calcularStatusDocumento(
  dataValidade: Date | string | null | undefined,
  referencia: Date = new Date(),
): DocumentoStatusResult {
  if (!dataValidade) {
    return {
      status: "SEM_VALIDADE",
      diasRestantes: null,
      label: "Sem validade",
      detalhe: "Validade indeterminada",
      badgeClass: "bg-slate-100 text-slate-600 border-slate-200",
    };
  }

  const validadeDay = toUtcDayMs(dataValidade);
  const hojeDay = Date.UTC(
    referencia.getFullYear(),
    referencia.getMonth(),
    referencia.getDate(),
  );

  if (validadeDay === null) {
    return {
      status: "SEM_VALIDADE",
      diasRestantes: null,
      label: "Sem validade",
      detalhe: "Data inválida",
      badgeClass: "bg-slate-100 text-slate-600 border-slate-200",
    };
  }

  const diasRestantes = Math.round((validadeDay - hojeDay) / MS_PER_DAY);

  if (diasRestantes < 0) {
    const atraso = Math.abs(diasRestantes);
    return {
      status: "VENCIDO",
      diasRestantes,
      label: "Vencido",
      detalhe: atraso === 1 ? "Venceu ontem" : `Vencido há ${atraso} dias`,
      badgeClass: "bg-red-100 text-red-800 border-red-200",
    };
  }

  if (diasRestantes <= 7) {
    return {
      status: "CRITICO",
      diasRestantes,
      label: "Crítico",
      detalhe:
        diasRestantes === 0
          ? "Vence hoje"
          : diasRestantes === 1
            ? "Vence amanhã"
            : `Vence em ${diasRestantes} dias`,
      badgeClass: "bg-orange-100 text-orange-800 border-orange-300",
    };
  }

  if (diasRestantes <= 30) {
    return {
      status: "ATENCAO",
      diasRestantes,
      label: "Atenção",
      detalhe: `Vence em ${diasRestantes} dias`,
      badgeClass: "bg-amber-100 text-amber-800 border-amber-200",
    };
  }

  return {
    status: "VALIDO",
    diasRestantes,
    label: "Válido",
    detalhe: `${diasRestantes} dias restantes`,
    badgeClass: "bg-emerald-100 text-emerald-800 border-emerald-200",
  };
}

export function isDocumentoAlertaMenu(
  status: StatusValidadeDocumento,
): boolean {
  return status === "VENCIDO" || status === "CRITICO";
}

export function resumirDocumentos(
  datasValidade: (Date | string | null | undefined)[],
  referencia: Date = new Date(),
) {
  let validos = 0;
  let vencendo30d = 0;
  let vencidos = 0;
  let criticos = 0;
  let semValidade = 0;

  for (const dataValidade of datasValidade) {
    const info = calcularStatusDocumento(dataValidade, referencia);
    switch (info.status) {
      case "VALIDO":
        validos += 1;
        break;
      case "ATENCAO":
        vencendo30d += 1;
        break;
      case "CRITICO":
        criticos += 1;
        vencendo30d += 1;
        break;
      case "VENCIDO":
        vencidos += 1;
        break;
      case "SEM_VALIDADE":
        semValidade += 1;
        break;
    }
  }

  return {
    total: datasValidade.length,
    validos,
    vencendo30d,
    vencidos,
    criticos,
    semValidade,
    alertasMenu: vencidos + criticos,
  };
}
