"use client";

import React, { useState } from "react";
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import type { OportunidadeStatus } from "@/db/schema";

interface LostReasonDialogProps {
  open: boolean;
  targetStatus: OportunidadeStatus | null;
  onCancel: () => void;
  onConfirm: (motivoPerda: string | null) => void;
}

export function LostReasonDialog({
  open,
  targetStatus,
  onCancel,
  onConfirm,
}: LostReasonDialogProps) {
  const [motivo, setMotivo] = useState("");

  const isDescartada = targetStatus === "DESCARTADA";

  const handleConfirm = (e: React.FormEvent) => {
    e.preventDefault();
    onConfirm(motivo.trim() || null);
    setMotivo("");
  };

  const handleSkip = () => {
    onConfirm(null);
    setMotivo("");
  };

  return (
    <Dialog open={open} onOpenChange={(o) => !o && onCancel()}>
      <DialogContent>
        <DialogHeader>
          <DialogTitle>
            {isDescartada
              ? "Registrar motivo do descarte"
              : "Registrar motivo da perda"}
          </DialogTitle>
          <DialogDescription>
            Opcional: documente por que esta oportunidade foi marcada como{" "}
            <strong>{isDescartada ? "Descartada" : "Perdida"}</strong> para
            análises futuras.
          </DialogDescription>
        </DialogHeader>

        <form onSubmit={handleConfirm} className="space-y-4">
          <div className="space-y-1.5">
            <Label htmlFor="motivo-perda">Motivo (opcional)</Label>
            <Textarea
              id="motivo-perda"
              value={motivo}
              onChange={(e) => setMotivo(e.target.value)}
              placeholder="Ex.: Preço acima do lance vencedor, exigência técnica fora do portfólio..."
            />
          </div>

          <DialogFooter>
            <Button type="button" variant="outline" onClick={handleSkip}>
              Pular
            </Button>
            <Button type="submit" variant="primary">
              Confirmar
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
}
