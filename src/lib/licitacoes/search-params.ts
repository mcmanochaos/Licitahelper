import { z } from "zod";

export const SORT_OPTIONS = [
  { value: "prazo", label: "Prazo mais próximo" },
  { value: "recentes", label: "Mais recentes" },
  { value: "maior_valor", label: "Maior valor" },
  { value: "menor_valor", label: "Menor valor" },
] as const;

export type LicitacaoSort = (typeof SORT_OPTIONS)[number]["value"];

export interface LicitacaoSearchFilters {
  q: string;
  exclude: string[];
  ufs: string[];
  modalidades: string[];
  aberturaDe?: string;
  aberturaAte?: string;
  valorMin?: number;
  valorMax?: number;
  sort: LicitacaoSort;
  page: number;
  pageSize: number;
  smart?: boolean;
}

function splitList(raw: string | string[] | undefined): string[] {
  if (!raw) return [];
  const arr = Array.isArray(raw) ? raw : [raw];
  return Array.from(
    new Set(
      arr
        .flatMap((v) => v.split(","))
        .map((s) => s.trim())
        .filter(Boolean),
    ),
  );
}

function parseOptionalNumber(raw: string | undefined): number | undefined {
  if (!raw) return undefined;
  const normalized = raw.replace(/\./g, "").replace(",", ".").trim();
  if (!normalized) return undefined;
  const num = Number(normalized);
  return Number.isFinite(num) && num >= 0 ? num : undefined;
}

function parseSimpleNumber(raw: string | undefined): number | undefined {
  if (!raw) return undefined;
  const num = Number(raw.trim());
  return Number.isFinite(num) && num >= 0 ? num : undefined;
}

export function extractInlineTerms(q: string, explicitExcludes: string[]) {
  const includeTerms: string[] = [];
  const excludeSet = new Set(explicitExcludes.map((t) => t.toLowerCase()));

  const tokens = q
    .split(/\s+/)
    .map((t) => t.trim())
    .filter(Boolean);

  for (const token of tokens) {
    if (token.startsWith("-") && token.length > 1) {
      excludeSet.add(token.slice(1).toLowerCase());
    } else {
      includeTerms.push(token);
    }
  }

  return {
    includeTerms,
    excludeTerms: Array.from(excludeSet),
  };
}

export function parseLicitacaoSearchParams(
  input: Record<string, string | string[] | undefined>,
): LicitacaoSearchFilters {
  const getOne = (key: string) => {
    const val = input[key];
    return Array.isArray(val) ? val[0] : val;
  };

  const q = (getOne("q") ?? "").trim();
  const exclude = splitList(input.exclude);
  const ufs = splitList(input.uf).map((u) => u.toUpperCase());
  const modalidades = splitList(input.modalidade);
  const aberturaDe = getOne("aberturaDe")?.trim() || undefined;
  const aberturaAte = getOne("aberturaAte")?.trim() || undefined;

  const valorMinRaw = getOne("valorMin");
  const valorMaxRaw = getOne("valorMax");
  const valorMin =
    parseSimpleNumber(valorMinRaw) ?? parseOptionalNumber(valorMinRaw);
  const valorMax =
    parseSimpleNumber(valorMaxRaw) ?? parseOptionalNumber(valorMaxRaw);

  const rawSort = getOne("sort");
  const sortSchema = z.enum(["prazo", "recentes", "maior_valor", "menor_valor"]);
  const sortParsed = sortSchema.safeParse(rawSort);
  const sort: LicitacaoSort = sortParsed.success ? sortParsed.data : "prazo";

  const pageRaw = Number(getOne("page") ?? 1);
  const page = Number.isInteger(pageRaw) && pageRaw > 0 ? pageRaw : 1;

  const pageSizeRaw = Number(getOne("pageSize") ?? 12);
  const pageSize =
    Number.isInteger(pageSizeRaw) && pageSizeRaw >= 5 && pageSizeRaw <= 50
      ? pageSizeRaw
      : 12;

  const smart = getOne("smart") === "1" || getOne("smart") === "true";

  return {
    q,
    exclude,
    ufs,
    modalidades,
    aberturaDe,
    aberturaAte,
    valorMin,
    valorMax,
    sort,
    page,
    pageSize,
    smart,
  };
}

export function serializeLicitacaoFilters(
  filters: Partial<LicitacaoSearchFilters>,
): string {
  const params = new URLSearchParams();
  if (filters.q) params.set("q", filters.q);
  if (filters.exclude && filters.exclude.length > 0) {
    params.set("exclude", filters.exclude.join(","));
  }
  if (filters.ufs && filters.ufs.length > 0) {
    params.set("uf", filters.ufs.join(","));
  }
  if (filters.modalidades && filters.modalidades.length > 0) {
    params.set("modalidade", filters.modalidades.join(","));
  }
  if (filters.aberturaDe) params.set("aberturaDe", filters.aberturaDe);
  if (filters.aberturaAte) params.set("aberturaAte", filters.aberturaAte);
  if (filters.valorMin !== undefined) {
    params.set("valorMin", String(filters.valorMin));
  }
  if (filters.valorMax !== undefined) {
    params.set("valorMax", String(filters.valorMax));
  }
  if (filters.sort && filters.sort !== "prazo") {
    params.set("sort", filters.sort);
  }
  if (filters.page && filters.page > 1) {
    params.set("page", String(filters.page));
  }
  if (filters.smart) {
    params.set("smart", "1");
  }
  return params.toString();
}
