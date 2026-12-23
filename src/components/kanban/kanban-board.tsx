"use client";

import React, { useCallback, useEffect, useMemo, useState } from "react";
import {
  closestCorners,
  DndContext,
  DragOverlay,
  KeyboardSensor,
  PointerSensor,
  useSensor,
  useSensors,
  type DragEndEvent,
  type DragOverEvent,
  type DragStartEvent,
} from "@dnd-kit/core";
import { arrayMove, sortableKeyboardCoordinates } from "@dnd-kit/sortable";
import { Archive, Search, Star } from "lucide-react";
import type {
  OportunidadePrioridade,
  OportunidadeStatus,
} from "@/db/schema";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { KANBAN_COLUMNS } from "@/lib/constants/gestao";
import { UFS_BRASIL } from "@/lib/constants/pncp";
import type { DocumentoComStatus } from "@/lib/documentos/queries";
import type { OportunidadeCardData } from "@/lib/oportunidades/queries";
import { cn } from "@/lib/utils";
import { KanbanCard } from "./kanban-card";
import { KanbanColumn } from "./kanban-column";
import { LostReasonDialog } from "./lost-reason-dialog";
import { OportunidadeDrawer } from "./oportunidade-drawer";

interface KanbanBoardProps {
  initialCards: OportunidadeCardData[];
  cofreDocumentos: DocumentoComStatus[];
  initialOpenId?: string | null;
}

const COLUMN_IDS = new Set<string>(KANBAN_COLUMNS.map((c) => c.id));

export function KanbanBoard({
  initialCards,
  cofreDocumentos,
  initialOpenId = null,
}: KanbanBoardProps) {
  const [cards, setCards] = useState<OportunidadeCardData[]>(initialCards);
  const [activeCardId, setActiveCardId] = useState<string | null>(null);
  const [snapshotBeforeDrag, setSnapshotBeforeDrag] = useState<
    OportunidadeCardData[] | null
  >(null);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  // Filtros
  const [search, setSearch] = useState("");
  const [onlyFav, setOnlyFav] = useState(false);
  const [prioridade, setPrioridade] = useState<string>("ALL");
  const [uf, setUf] = useState<string>("ALL");
  const [showDescartadas, setShowDescartadas] = useState(false);

  // Drawer & Dialog de motivo de perda
  const [openId, setOpenId] = useState<string | null>(initialOpenId);
  const [pendingLoss, setPendingLoss] = useState<{
    cardId: string;
    targetStatus: OportunidadeStatus;
    columnsPayload: { status: OportunidadeStatus; orderedIds: string[] }[];
    previousCards: OportunidadeCardData[];
  } | null>(null);

  const sensors = useSensors(
    useSensor(PointerSensor, { activationConstraint: { distance: 6 } }),
    useSensor(KeyboardSensor, {
      coordinateGetter: sortableKeyboardCoordinates,
    }),
  );

  const reloadCards = useCallback(async () => {
    const res = await fetch(
      `/api/oportunidades?includeDescartadas=${showDescartadas ? "true" : "false"}`,
    );
    if (res.ok) {
      const data = await res.json();
      setCards(data.items ?? []);
    }
  }, [showDescartadas]);

  useEffect(() => {
    if (showDescartadas) {
      reloadCards();
    }
  }, [showDescartadas, reloadCards]);

  const filteredCards = useMemo(() => {
    return cards.filter((card) => {
      if (onlyFav && !card.favorito) return false;
      if (prioridade !== "ALL" && card.prioridade !== (prioridade as OportunidadePrioridade)) {
        return false;
      }
      if (uf !== "ALL" && card.licitacao.uf !== uf) return false;
      if (search.trim()) {
        const needle = search.trim().toLowerCase();
        const hay = [
          card.licitacao.razaoSocialOrgao,
          card.licitacao.objeto,
          card.licitacao.numeroControlePNCP,
          card.responsavel ?? "",
        ]
          .join(" ")
          .toLowerCase();
        if (!hay.includes(needle)) return false;
      }
      return true;
    });
  }, [cards, onlyFav, prioridade, uf, search]);

  const cardsByStatus = useMemo(() => {
    const map = new Map<OportunidadeStatus, OportunidadeCardData[]>();
    for (const col of KANBAN_COLUMNS) {
      map.set(col.id, []);
    }
    map.set("DESCARTADA", []);
    for (const card of filteredCards) {
      const list = map.get(card.status) ?? [];
      list.push(card);
      map.set(card.status, list);
    }
    return map;
  }, [filteredCards]);

  const persistReorder = async (
    oportunidadeId: string,
    targetStatus: OportunidadeStatus,
    columnsPayload: { status: OportunidadeStatus; orderedIds: string[] }[],
    previousCards: OportunidadeCardData[],
    motivoPerda?: string | null,
  ) => {
    setErrorMsg(null);
    try {
      const res = await fetch("/api/oportunidades/reorder", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          oportunidadeId,
          targetStatus,
          motivoPerda: motivoPerda ?? undefined,
          columns: columnsPayload,
        }),
      });
      if (!res.ok) {
        const data = await res.json().catch(() => ({}));
        throw new Error(data.error ?? "Falha ao persistir movimentação.");
      }
    } catch (err) {
      setCards(previousCards);
      setErrorMsg(
        err instanceof Error
          ? err.message
          : "Erro ao salvar posição do card. Alteração revertida.",
      );
    }
  };

  const findCardStatus = (
    list: OportunidadeCardData[],
    id: string,
  ): OportunidadeStatus | null => {
    if (COLUMN_IDS.has(id) || id === "DESCARTADA") {
      return id as OportunidadeStatus;
    }
    return list.find((c) => c.id === id)?.status ?? null;
  };

  const buildColumnsPayload = (
    list: OportunidadeCardData[],
    statuses: OportunidadeStatus[],
  ) => {
    const unique = Array.from(new Set(statuses));
    return unique.map((st) => ({
      status: st,
      orderedIds: list.filter((c) => c.status === st).map((c) => c.id),
    }));
  };

  const handleDragStart = (event: DragStartEvent) => {
    setActiveCardId(String(event.active.id));
    setSnapshotBeforeDrag(cards);
  };

  const handleDragOver = (event: DragOverEvent) => {
    const { active, over } = event;
    if (!over) return;
    const activeId = String(active.id);
    const overId = String(over.id);
    if (activeId === overId) return;

    setCards((prev) => {
      const activeStatus = findCardStatus(prev, activeId);
      const overStatus = findCardStatus(prev, overId);
      if (!activeStatus || !overStatus || activeStatus === overStatus) {
        return prev;
      }

      const activeIndex = prev.findIndex((c) => c.id === activeId);
      if (activeIndex === -1) return prev;

      const updated = [...prev];
      const moving = { ...updated[activeIndex], status: overStatus };
      updated.splice(activeIndex, 1);

      const overIndex = updated.findIndex((c) => c.id === overId);
      if (overIndex >= 0) {
        updated.splice(overIndex, 0, moving);
      } else {
        updated.push(moving);
      }
      return updated;
    });
  };

  const handleDragEnd = (event: DragEndEvent) => {
    const { active, over } = event;
    const previous = snapshotBeforeDrag ?? cards;
    setActiveCardId(null);
    setSnapshotBeforeDrag(null);

    if (!over) {
      setCards(previous);
      return;
    }

    const activeId = String(active.id);
    const overId = String(over.id);

    const originStatus = previous.find((c) => c.id === activeId)?.status;
    const targetStatus = findCardStatus(cards, overId);
    if (!originStatus || !targetStatus) {
      setCards(previous);
      return;
    }

    let finalList = cards;
    if (activeId !== overId && originStatus === targetStatus) {
      const columnCards = cards.filter((c) => c.status === targetStatus);
      const oldIdx = columnCards.findIndex((c) => c.id === activeId);
      const newIdx = columnCards.findIndex((c) => c.id === overId);
      if (oldIdx !== -1 && newIdx !== -1) {
        const reorderedCol = arrayMove(columnCards, oldIdx, newIdx);
        const others = cards.filter((c) => c.status !== targetStatus);
        finalList = [...others, ...reorderedCol];
        setCards(finalList);
      }
    }

    const columnsPayload = buildColumnsPayload(finalList, [
      originStatus,
      targetStatus,
    ]);

    if (
      (targetStatus === "PERDIDA" || targetStatus === "DESCARTADA") &&
      originStatus !== targetStatus
    ) {
      setPendingLoss({
        cardId: activeId,
        targetStatus,
        columnsPayload,
        previousCards: previous,
      });
      return;
    }

    persistReorder(activeId, targetStatus, columnsPayload, previous);
  };

  const handleToggleFavorito = async (card: OportunidadeCardData) => {
    const nextFav = !card.favorito;
    setCards((prev) =>
      prev.map((c) => (c.id === card.id ? { ...c, favorito: nextFav } : c)),
    );
    const res = await fetch(`/api/oportunidades/${card.id}`, {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ favorito: nextFav }),
    });
    if (!res.ok) {
      setCards((prev) =>
        prev.map((c) =>
          c.id === card.id ? { ...c, favorito: card.favorito } : c,
        ),
      );
    }
  };

  const activeCard = activeCardId
    ? cards.find((c) => c.id === activeCardId) ?? null
    : null;

  const visibleColumns = showDescartadas
    ? [
        ...KANBAN_COLUMNS,
        {
          id: "DESCARTADA" as OportunidadeStatus,
          label: "Descartadas",
          colorClass: "border-t-zinc-400",
          headerBg: "bg-zinc-100",
          badgeClass: "bg-zinc-100 text-zinc-600 border-zinc-200",
        },
      ]
    : KANBAN_COLUMNS;

  return (
    <div className="space-y-4 px-4 py-5 sm:px-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-xl font-bold text-slate-900">
            Pipeline de Licitações (Kanban)
          </h1>
          <p className="text-xs text-slate-500">
            Arraste cards entre colunas para atualizar a etapa. Clique em um
            card para gerenciar notas, checklist e prazos.
          </p>
        </div>

        <Button
          type="button"
          variant="outline"
          size="sm"
          onClick={() => setShowDescartadas((v) => !v)}
          className={cn(showDescartadas && "border-slate-400 bg-slate-100")}
        >
          <Archive className="h-3.5 w-3.5" />
          {showDescartadas ? "Ocultar descartadas" : "Mostrar descartadas"}
        </Button>
      </div>

      {/* Filtros do topo */}
      <div className="flex flex-wrap items-center gap-2 rounded-xl border border-slate-200 bg-white p-3 shadow-xs">
        <div className="relative flex-1 min-w-[200px] max-w-sm">
          <Search className="absolute left-2.5 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-slate-400" />
          <Input
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Buscar órgão, objeto ou responsável..."
            className="h-8 pl-8 text-xs"
          />
        </div>

        <Button
          type="button"
          variant="outline"
          size="sm"
          onClick={() => setOnlyFav((prev) => !prev)}
          className={cn(
            "h-8 text-xs",
            onlyFav && "border-amber-300 bg-amber-50 text-amber-700",
          )}
        >
          <Star className={cn("h-3.5 w-3.5", onlyFav && "fill-amber-400")} />
          Apenas favoritos
        </Button>

        <Select value={prioridade} onValueChange={setPrioridade}>
          <SelectTrigger className="h-8 w-[150px] text-xs">
            <SelectValue placeholder="Prioridade" />
          </SelectTrigger>
          <SelectContent>
            <SelectItem value="ALL">Todas prioridades</SelectItem>
            <SelectItem value="ALTA">Alta</SelectItem>
            <SelectItem value="MEDIA">Média</SelectItem>
            <SelectItem value="BAIXA">Baixa</SelectItem>
          </SelectContent>
        </Select>

        <Select value={uf} onValueChange={setUf}>
          <SelectTrigger className="h-8 w-[120px] text-xs">
            <SelectValue placeholder="UF" />
          </SelectTrigger>
          <SelectContent>
            <SelectItem value="ALL">Todas UFs</SelectItem>
            {UFS_BRASIL.map((state) => (
              <SelectItem key={state} value={state}>
                {state}
              </SelectItem>
            ))}
          </SelectContent>
        </Select>
      </div>

      {errorMsg && (
        <div className="rounded-lg border border-red-200 bg-red-50 px-4 py-2 text-xs text-red-700">
          {errorMsg}
        </div>
      )}

      {/* Board horizontal */}
      <DndContext
        sensors={sensors}
        collisionDetection={closestCorners}
        onDragStart={handleDragStart}
        onDragOver={handleDragOver}
        onDragEnd={handleDragEnd}
      >
        <div className="flex gap-4 overflow-x-auto pb-4">
          {visibleColumns.map((col) => (
            <KanbanColumn
              key={col.id}
              id={col.id}
              label={col.label}
              colorClass={col.colorClass}
              headerBg={col.headerBg}
              cards={cardsByStatus.get(col.id) ?? []}
              onOpenCard={(c) => setOpenId(c.id)}
              onToggleFavorito={handleToggleFavorito}
            />
          ))}
        </div>

        <DragOverlay>
          {activeCard ? (
            <div className="w-[270px]">
              <KanbanCard
                card={activeCard}
                onOpen={() => {}}
                onToggleFavorito={() => {}}
                isDraggingOverlay
              />
            </div>
          ) : null}
        </DragOverlay>
      </DndContext>

      <LostReasonDialog
        open={Boolean(pendingLoss)}
        targetStatus={pendingLoss?.targetStatus ?? null}
        onCancel={() => {
          if (pendingLoss) {
            setCards(pendingLoss.previousCards);
          }
          setPendingLoss(null);
        }}
        onConfirm={(motivoPerda) => {
          if (!pendingLoss) return;
          const { cardId, targetStatus, columnsPayload, previousCards } =
            pendingLoss;
          setCards((prev) =>
            prev.map((c) =>
              c.id === cardId
                ? { ...c, motivoPerda: motivoPerda ?? c.motivoPerda }
                : c,
            ),
          );
          setPendingLoss(null);
          persistReorder(
            cardId,
            targetStatus,
            columnsPayload,
            previousCards,
            motivoPerda,
          );
        }}
      />

      <OportunidadeDrawer
        oportunidadeId={openId}
        cofreDocumentos={cofreDocumentos}
        onClose={() => setOpenId(null)}
        onUpdated={reloadCards}
      />
    </div>
  );
}
