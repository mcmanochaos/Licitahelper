/**
 * Conector preparado para a API oficial do Portal de Compras Públicas.
 * Habilitado apenas quando `PCP_API_KEY` estiver configurada no `.env`.
 */
export interface PortalCpFetchResult {
  enabled: boolean;
  messages: {
    remetente: "PREGOEIRO" | "SISTEMA" | "LICITANTE" | "OUTRO";
    autorNome: string | null;
    conteudo: string;
    enviadaEm: string;
  }[];
  warning?: string;
}

export function isPortalCpConfigured(): boolean {
  return Boolean(process.env.PCP_API_KEY?.trim());
}

export async function fetchPortalCpMensagens(
  identificadorExterno: string,
): Promise<PortalCpFetchResult> {
  if (!isPortalCpConfigured()) {
    return {
      enabled: false,
      messages: [],
      warning:
        "PCP_API_KEY não configurada. Use o webhook/extensão Chrome em POST /api/chat/ingest.",
    };
  }

  return {
    enabled: true,
    messages: [],
    warning: `Conector PCP pronto para o identificador ${identificadorExterno} (configure o endpoint de contrato conforme seu credenciamento).`,
  };
}
