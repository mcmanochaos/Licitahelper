const RETRYABLE_STATUSES = new Set([408, 425, 429, 500, 502, 503, 504]);

export interface PncpFetchOptions {
  rateLimitMs?: number;
  maxRetries?: number;
  timeoutMs?: number;
}

let lastRequestAt = 0;
let rateLimitQueue: Promise<void> = Promise.resolve();

function sleep(ms: number): Promise<void> {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

/** Rate limit global, seguro com chamadas concorrentes (fila serializada). */
function enforceRateLimit(rateLimitMs: number): Promise<void> {
  const turn = rateLimitQueue.then(async () => {
    const elapsed = Date.now() - lastRequestAt;
    if (elapsed < rateLimitMs) {
      await sleep(rateLimitMs - elapsed);
    }
    lastRequestAt = Date.now();
  });
  rateLimitQueue = turn.catch(() => undefined);
  return turn;
}

function parseRetryAfterMs(headerValue: string | null): number | null {
  if (!headerValue) return null;
  const seconds = Number(headerValue);
  if (Number.isFinite(seconds) && seconds >= 0) {
    return Math.min(seconds * 1000, 30_000);
  }
  const dateMs = Date.parse(headerValue);
  if (!Number.isNaN(dateMs)) {
    const delta = dateMs - Date.now();
    return delta > 0 ? Math.min(delta, 30_000) : 0;
  }
  return null;
}

export class PncpHttpError extends Error {
  constructor(
    public readonly status: number,
    public readonly url: string,
    message?: string,
  ) {
    super(message ?? `Erro HTTP ${status} ao consultar PNCP: ${url}`);
    this.name = "PncpHttpError";
  }
}

/**
 * Cliente HTTP resiliente para as APIs públicas do PNCP:
 * - Rate limit educado entre chamadas
 * - Retry com backoff exponencial + jitter (respeitando Retry-After)
 * - Timeout por tentativa via AbortController
 * - Retorno `null` para HTTP 204 No Content
 */
export async function pncpFetchJson<T>(
  url: string,
  options: PncpFetchOptions = {},
): Promise<T | null> {
  const rateLimitMs =
    options.rateLimitMs ??
    Number(process.env.PNCP_RATE_LIMIT_MS ?? 400);
  const maxRetries = options.maxRetries ?? 5;
  const timeoutMs = options.timeoutMs ?? 20_000;

  let lastError: unknown;

  for (let attempt = 0; attempt <= maxRetries; attempt++) {
    await enforceRateLimit(rateLimitMs);

    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), timeoutMs);

    try {
      const response = await fetch(url, {
        method: "GET",
        headers: {
          accept: "application/json",
          "user-agent": "LicitaHelper/1.0 (+dados-abertos-pncp)",
        },
        signal: controller.signal,
        cache: "no-store",
      });

      clearTimeout(timer);

      if (response.status === 204) {
        return null;
      }

      if (response.ok) {
        return (await response.json()) as T;
      }

      if (RETRYABLE_STATUSES.has(response.status) && attempt < maxRetries) {
        const retryAfter = parseRetryAfterMs(
          response.headers.get("retry-after"),
        );
        const expDelay = 1000 * 2 ** attempt;
        const jitter = Math.floor(Math.random() * 400);
        const waitMs = retryAfter ?? Math.min(expDelay + jitter, 20_000);
        await sleep(waitMs);
        continue;
      }

      throw new PncpHttpError(
        response.status,
        url,
        `PNCP respondeu HTTP ${response.status} (${response.statusText})`,
      );
    } catch (err) {
      clearTimeout(timer);
      lastError = err;

      if (err instanceof PncpHttpError && !RETRYABLE_STATUSES.has(err.status)) {
        throw err;
      }

      if (attempt < maxRetries) {
        const expDelay = 1000 * 2 ** attempt;
        const jitter = Math.floor(Math.random() * 400);
        await sleep(Math.min(expDelay + jitter, 20_000));
        continue;
      }
    }
  }

  throw lastError instanceof Error
    ? lastError
    : new Error(`Falha ao consultar PNCP: ${url}`);
}
