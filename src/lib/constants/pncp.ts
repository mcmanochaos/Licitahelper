export const UFS_BRASIL = [
  "AC",
  "AL",
  "AM",
  "AP",
  "BA",
  "CE",
  "DF",
  "ES",
  "GO",
  "MA",
  "MG",
  "MS",
  "MT",
  "PA",
  "PB",
  "PE",
  "PI",
  "PR",
  "RJ",
  "RN",
  "RO",
  "RR",
  "RS",
  "SC",
  "SE",
  "SP",
  "TO",
] as const;

export const MODALIDADES_PNCP = [
  { codigo: 6, nome: "Pregão - Eletrônico" },
  { codigo: 4, nome: "Concorrência - Eletrônica" },
  { codigo: 8, nome: "Dispensa de Licitação" },
  { codigo: 5, nome: "Concorrência - Presencial" },
  { codigo: 7, nome: "Pregão - Presencial" },
  { codigo: 1, nome: "Leilão - Eletrônico" },
  { codigo: 2, nome: "Diálogo Competitivo" },
  { codigo: 3, nome: "Concurso" },
  { codigo: 9, nome: "Inexigibilidade" },
  { codigo: 10, nome: "Manifestação de Interesse" },
  { codigo: 11, nome: "Pré-qualificação" },
  { codigo: 12, nome: "Credenciamento" },
  { codigo: 13, nome: "Leilão - Presencial" },
] as const;

export const MODALIDADE_BY_CODE = new Map<number, string>(
  MODALIDADES_PNCP.map((m) => [m.codigo, m.nome]),
);

/**
 * Modalidades varridas por padrão, pensando no perfil PrimeUp (TI/serviços):
 * pregão, concorrência, dispensa, inexigibilidade e diálogo competitivo são
 * onde a oportunidade nasce; manifestação de interesse (10), pré-qualificação
 * (11) e credenciamento (12) entram porque costumam anteceder contratações de
 * TI e servem de radar. Leilão (1 e 13, alienação de bens) e concurso (3)
 * ficam fora da varredura padrão — continuam disponíveis via --modalidades.
 */
export const DEFAULT_MODALIDADES_SYNC = [6, 4, 8, 5, 7, 9, 2, 10, 11, 12];
