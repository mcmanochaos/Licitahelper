/**
 * Autenticação simples por senha (produção Cloudflare).
 * O app não tinha login; publicado na internet, exige APP_PASSWORD.
 * Sessão: cookie httpOnly com expiração assinada via HMAC-SHA256
 * (WebCrypto, compatível com middleware edge e Workers).
 */

export const SESSION_COOKIE = "lh_session";
const SESSION_DAYS = 30;

export function getAppPassword(): string | null {
  const pwd = process.env.APP_PASSWORD?.trim();
  return pwd ? pwd : null;
}

/** Em desenvolvimento local sem senha, libera (uso só no PC). */
export function authRequired(): boolean {
  if (getAppPassword()) return true;
  return process.env.NODE_ENV === "production";
}

async function hmacHex(key: string, message: string): Promise<string> {
  const cryptoKey = await crypto.subtle.importKey(
    "raw",
    new TextEncoder().encode(key),
    { name: "HMAC", hash: "SHA-256" },
    false,
    ["sign"],
  );
  const sig = await crypto.subtle.sign(
    "HMAC",
    cryptoKey,
    new TextEncoder().encode(message),
  );
  return Array.from(new Uint8Array(sig))
    .map((b) => b.toString(16).padStart(2, "0"))
    .join("");
}

function timingSafeEqual(a: string, b: string): boolean {
  if (a.length !== b.length) return false;
  let diff = 0;
  for (let i = 0; i < a.length; i++) diff |= a.charCodeAt(i) ^ b.charCodeAt(i);
  return diff === 0;
}

export async function createSessionToken(): Promise<string> {
  const pwd = getAppPassword();
  if (!pwd) throw new Error("APP_PASSWORD não configurada.");
  const exp = Date.now() + SESSION_DAYS * 24 * 60 * 60 * 1000;
  const sig = await hmacHex(pwd, `lh:${exp}`);
  return `${exp}.${sig}`;
}

export async function verifySessionToken(
  token: string | undefined | null,
): Promise<boolean> {
  const pwd = getAppPassword();
  if (!pwd || !token) return false;
  const [expRaw, sig] = token.split(".");
  const exp = Number(expRaw);
  if (!Number.isFinite(exp) || exp < Date.now() || !sig) return false;
  const expected = await hmacHex(pwd, `lh:${exp}`);
  return timingSafeEqual(sig, expected);
}

export function checkPassword(candidate: string): boolean {
  const pwd = getAppPassword();
  if (!pwd) return false;
  return timingSafeEqual(candidate, pwd);
}

export const SESSION_MAX_AGE = SESSION_DAYS * 24 * 60 * 60;
