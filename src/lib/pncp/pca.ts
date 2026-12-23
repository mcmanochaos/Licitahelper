export interface PcaItem {
  id: string;
  anoPca: number;
  orgao: string;
  cnpj: string;
  uf: string;
  categoria: string;
  descricao: string;
  valorEstimado: number | null;
  dataDesejada: string | null;
}

export interface PcaQueryResult {
  items: PcaItem[];
  warning: string | null;
  cachedAt: string;
  source: "PNCP" | "CACHE";
}

const CACHE_TTL_MS = 10 * 60 * 1000;
const pcaCache = new Map<string, { data: PcaItem[]; cachedAt: string; expiresAt: number }>();

export async function fetchPcaRadar(options: {
  ano?: number;
  uf?: string;
  q?: string;
  idUsuario?: number;
}): Promise<PcaQueryResult> {
  const ano = options.ano ?? new Date().getFullYear();
  const idUsuario = options.idUsuario ?? 3; // Compras.gov.br (padrão público do PNCP)
  const cacheKey = `${ano}:${idUsuario}`;

  const filterItems = (list: PcaItem[]) => {
    return list.filter((item) => {
      if (options.uf && options.uf !== "ALL" && item.uf !== options.uf) {
        return false;
      }
      if (options.q && options.q.trim()) {
        const needle = options.q.trim().toLowerCase();
        const hay = `${item.descricao} ${item.orgao} ${item.categoria}`.toLowerCase();
        if (!hay.includes(needle)) return false;
      }
      return true;
    });
  };

  const cached = pcaCache.get(cacheKey);
  if (cached && cached.expiresAt > Date.now()) {
    return {
      items: filterItems(cached.data),
      warning: null,
      cachedAt: cached.cachedAt,
      source: "CACHE",
    };
  }

  const url = `https://pncp.gov.br/api/consulta/v1/pca/usuario?anoPca=${ano}&idUsuario=${idUsuario}&pagina=1&tamanhoPagina=50`;

  try {
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), 9000);
    const res = await fetch(url, {
      headers: { accept: "application/json" },
      signal: controller.signal,
      cache: "no-store",
    });
    clearTimeout(timer);

    if (res.status === 204) {
      return {
        items: [],
        warning: `Nenhum item de PCA encontrado para o ano ${ano} (idUsuario=${idUsuario}).`,
        cachedAt: new Date().toISOString(),
        source: "PNCP",
      };
    }

    if (!res.ok) {
      return {
        items: cached ? filterItems(cached.data) : [],
        warning: `A API pública de PCA do PNCP respondeu HTTP ${res.status}. Tente novamente em alguns instantes.`,
        cachedAt: cached?.cachedAt ?? new Date().toISOString(),
        source: cached ? "CACHE" : "PNCP",
      };
    }

    const json = (await res.json()) as { data?: Record<string, unknown>[] };
    const rawList = Array.isArray(json?.data) ? json.data : [];

    const items: PcaItem[] = rawList.map((row, idx) => ({
      id: String(row.idPcaItem ?? row.numeroItem ?? `${ano}-${idx}`),
      anoPca: Number(row.anoPca ?? ano),
      orgao: String(
        row.orgaoEntidadeRazaoSocial ??
          (row.orgaoEntidade as { razaoSocial?: string } | undefined)
            ?.razaoSocial ??
          "Órgão público",
      ),
      cnpj: String(
        row.orgaoEntidadeCnpj ??
          (row.orgaoEntidade as { cnpj?: string } | undefined)?.cnpj ??
          "",
      ),
      uf: String(
        row.ufSigla ??
          (row.unidadeOrgao as { ufSigla?: string } | undefined)?.ufSigla ??
          "—",
      ).toUpperCase(),
      categoria: String(
        row.nomeClassificacaoSuperior ??
          row.categoriaItemPcaNome ??
          "Geral",
      ),
      descricao: String(
        row.descricaoItem ?? row.nomeItem ?? "Sem descrição detalhada",
      ),
      valorEstimado:
        typeof row.valorTotal === "number"
          ? row.valorTotal
          : typeof row.valorOrcamentoExercicio === "number"
            ? row.valorOrcamentoExercicio
            : null,
      dataDesejada: row.dataDesejada ? String(row.dataDesejada) : null,
    }));

    const cachedAt = new Date().toISOString();
    pcaCache.set(cacheKey, {
      data: items,
      cachedAt,
      expiresAt: Date.now() + CACHE_TTL_MS,
    });

    return {
      items: filterItems(items),
      warning: null,
      cachedAt,
      source: "PNCP",
    };
  } catch {
    return {
      items: cached ? filterItems(cached.data) : [],
      warning:
        "A API pública de PCA do PNCP está lenta ou indisponível no momento. Tente atualizar novamente em breve.",
      cachedAt: cached?.cachedAt ?? new Date().toISOString(),
      source: cached ? "CACHE" : "PNCP",
    };
  }
}
