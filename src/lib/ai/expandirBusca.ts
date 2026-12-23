import { z } from "zod";
import { getGeminiClient, getGeminiModel, isGeminiConfigured } from "./client";

const CACHE_TTL_MS = 60 * 60 * 1000; // 1h
const synonymCache = new Map<string, { terms: string[]; expiresAt: number }>();

const synonymsSchema = z.object({
  sinonimos: z.array(z.string().min(1)).max(8),
});

export interface ExpandedSearchResult {
  originalTerm: string;
  synonyms: string[];
  usedAI: boolean;
  warning: string | null;
}

/**
 * Expande um termo de busca usando sinônimos técnicos de licitações públicas brasileiras.
 * Se GEMINI_API_KEY não estiver configurada, degrada graciosamente sem quebrar a busca.
 */
export async function expandirBuscaComIA(
  rawQuery: string,
): Promise<ExpandedSearchResult> {
  const cleaned = rawQuery
    .split(/\s+/)
    .filter((t) => t && !t.startsWith("-"))
    .join(" ")
    .trim();

  if (!cleaned) {
    return {
      originalTerm: "",
      synonyms: [],
      usedAI: false,
      warning: null,
    };
  }

  if (!isGeminiConfigured()) {
    return {
      originalTerm: cleaned,
      synonyms: [],
      usedAI: false,
      warning:
        "Configure GEMINI_API_KEY no .env para ativar a expansão automática por sinônimos.",
    };
  }

  const cacheKey = cleaned.toLowerCase();
  const cached = synonymCache.get(cacheKey);
  if (cached && cached.expiresAt > Date.now()) {
    return {
      originalTerm: cleaned,
      synonyms: cached.terms,
      usedAI: true,
      warning: null,
    };
  }

  try {
    const ai = getGeminiClient();
    const model = getGeminiModel();
    const response = await ai.models.generateContent({
      model,
      contents: [
        {
          role: "user",
          parts: [
            {
              text: `Liste até 5 sinônimos ou termos técnicos equivalentes muito usados em editais e licitações públicas brasileiras (CATMAT/CATSER/PNCP) para a busca: "${cleaned}".
Responda SOMENTE em JSON válido no formato: { "sinonimos": ["termo1", "termo2"] }.
Não inclua o termo original.`,
            },
          ],
        },
      ],
      config: {
        responseMimeType: "application/json",
      },
    });

    const parsed = synonymsSchema.safeParse(
      JSON.parse(response.text?.trim() || "{}"),
    );
    const terms = parsed.success
      ? Array.from(
          new Set(
            parsed.data.sinonimos
              .map((s) => s.trim())
              .filter(
                (s) =>
                  s.length >= 2 && s.toLowerCase() !== cleaned.toLowerCase(),
              ),
          ),
        ).slice(0, 5)
      : [];

    synonymCache.set(cacheKey, {
      terms,
      expiresAt: Date.now() + CACHE_TTL_MS,
    });

    return {
      originalTerm: cleaned,
      synonyms: terms,
      usedAI: true,
      warning: null,
    };
  } catch {
    return {
      originalTerm: cleaned,
      synonyms: [],
      usedAI: false,
      warning:
        "Não foi possível expandir sinônimos agora. Exibindo resultados da busca padrão.",
    };
  }
}
