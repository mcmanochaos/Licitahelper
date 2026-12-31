import { NextResponse, type NextRequest } from "next/server";
import {
  SESSION_COOKIE,
  authRequired,
  getAppPassword,
  verifySessionToken,
} from "@/lib/auth";

/** Rotas com segredo próprio (Bearer), chamadas por cron/integrações. */
const SECRET_ROUTES = [
  "/api/cron/",
  "/api/sync/pncp",
  "/api/chat/ingest",
];

export async function middleware(request: NextRequest) {
  const { pathname } = request.nextUrl;

  if (!authRequired()) return NextResponse.next();
  if (pathname === "/login" || pathname.startsWith("/api/auth/")) {
    return NextResponse.next();
  }
  if (SECRET_ROUTES.some((prefix) => pathname.startsWith(prefix))) {
    return NextResponse.next();
  }

  if (!getAppPassword()) {
    return new NextResponse(
      "Licitahelper bloqueado: defina a variável APP_PASSWORD no Worker (Cloudflare > Workers > licitahelper > Settings > Variables and Secrets) para liberar o acesso.",
      { status: 503, headers: { "content-type": "text/plain; charset=utf-8" } },
    );
  }

  const token = request.cookies.get(SESSION_COOKIE)?.value;
  if (await verifySessionToken(token)) return NextResponse.next();

  if (pathname.startsWith("/api/")) {
    return NextResponse.json({ error: "Não autorizado." }, { status: 401 });
  }
  const loginUrl = new URL("/login", request.url);
  loginUrl.searchParams.set("next", pathname);
  return NextResponse.redirect(loginUrl);
}

export const config = {
  matcher: ["/((?!_next/static|_next/image|favicon.ico).*)"],
};
