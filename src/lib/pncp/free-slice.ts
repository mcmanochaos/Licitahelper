import { IS_D1 } from "@/db/schema";

/**
 * Fatiamento da varredura para o plano Free da Cloudflare
 * (10ms de CPU e 50 subrequisições por invocação).
 *
 * Em vez de varrer as 10 modalidades de uma vez (centenas de páginas),
 * cada invocação cobre um grupo de modalidades, em rotação por hora.
 * O checkpoint por modalidade/endpoint só avança com cobertura completa;
 * fatia parcial fica registrada como PARCIAL em execucoes_sync e a
 * próxima rotação retoma a janela. Local (PGlite) varre tudo de uma vez.
 */
const GRUPOS_MODALIDADES: number[][] = [
  [6], // Pregão eletrônico (maior volume)
  [8], // Dispensa (segundo maior volume)
  [4, 9], // Concorrência eletrônica + Inexigibilidade
  [5, 7, 2], // Concorrência/pregão presencial + Diálogo competitivo
  [10, 11, 12], // Manifestação de interesse, pré-qualificação, credenciamento
];

export const FREE_MAX_PAGES = 10;

export function modalidadesDaRotacao(date: Date = new Date()): number[] {
  const idx = Math.floor(date.getTime() / 3_600_000) % GRUPOS_MODALIDADES.length;
  return GRUPOS_MODALIDADES[idx];
}

/** Opções de sync adequadas ao ambiente (Free fatiado; local completo). */
export function syncOptionsAmbiente(date: Date = new Date()): {
  modalidades?: number[];
  maxPages?: number;
} {
  if (!IS_D1) return {};
  return { modalidades: modalidadesDaRotacao(date), maxPages: FREE_MAX_PAGES };
}
