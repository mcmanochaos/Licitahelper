import Link from "next/link";
import { Button } from "@/components/ui/button";

export default function LicitacaoNotFound() {
  return (
    <div className="mx-auto max-w-lg px-4 py-20 text-center">
      <h1 className="text-2xl font-bold text-slate-900">
        Licitação não encontrada
      </h1>
      <p className="mt-2 text-sm text-slate-500">
        O registro solicitado não existe ou foi removido da base local.
      </p>
      <Button asChild variant="primary" className="mt-6">
        <Link href="/">Voltar para a busca</Link>
      </Button>
    </div>
  );
}
