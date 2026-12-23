import { NextResponse } from "next/server";
import { getPerfilEmpresa, upsertPerfilEmpresa } from "@/lib/perfil/queries";
import { perfilEmpresaSchema } from "@/lib/perfil/validation";

export async function GET() {
  try {
    const perfil = await getPerfilEmpresa();
    return NextResponse.json({ perfil });
  } catch (err) {
    console.error("[GET /api/perfil-empresa]", err);
    return NextResponse.json(
      { error: "Erro ao carregar perfil da empresa." },
      { status: 500 },
    );
  }
}

export async function PUT(request: Request) {
  try {
    const body = await request.json();
    const parsed = perfilEmpresaSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        { error: parsed.error.issues[0]?.message ?? "Dados inválidos." },
        { status: 400 },
      );
    }
    const perfil = await upsertPerfilEmpresa(parsed.data);
    return NextResponse.json({ perfil });
  } catch (err) {
    console.error("[PUT /api/perfil-empresa]", err);
    return NextResponse.json(
      { error: "Erro ao salvar perfil da empresa." },
      { status: 500 },
    );
  }
}
