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
] as const;

export const MODALIDADE_BY_CODE = new Map<number, string>(
  MODALIDADES_PNCP.map((m) => [m.codigo, m.nome]),
);

export const DEFAULT_MODALIDADES_SYNC = [6, 4, 8, 5, 7, 1, 2, 3, 9];
