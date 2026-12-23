import crypto from "node:crypto";

export const CRITICAL_CHAT_KEYWORDS = [
  "convoca",
  "proposta",
  "habilita",
  "prazo",
  "recurso",
  "suspens",
  "retom",
  "dilig",
  "negocia",
  "desclassif",
  "inabilit",
  "desempate",
] as const;

function normalize(text: string): string {
  return text
    .toLowerCase()
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "");
}

export function isMensagemCritica(conteudo: string): boolean {
  const clean = normalize(conteudo);
  return CRITICAL_CHAT_KEYWORDS.some((kw) => clean.includes(kw));
}

export function buildChatMessageHash(input: {
  monitoramentoId: string;
  remetente: string;
  autorNome?: string | null;
  conteudo: string;
  enviadaEm: string | Date;
}): string {
  const ts =
    input.enviadaEm instanceof Date
      ? input.enviadaEm.toISOString()
      : new Date(input.enviadaEm).toISOString();
  const payload = [
    input.monitoramentoId,
    input.remetente.toUpperCase(),
    (input.autorNome ?? "").trim().toLowerCase(),
    input.conteudo.trim().replace(/\s+/g, " "),
    ts,
  ].join("|");
  return crypto.createHash("sha256").update(payload).digest("hex");
}
