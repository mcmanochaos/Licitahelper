"use client";

import React, { useCallback, useEffect, useRef, useState } from "react";
import Link from "next/link";
import { Bell, CheckCheck } from "lucide-react";
import type { Notificacao } from "@/db/schema";
import { Button } from "@/components/ui/button";
import { formatDateTimePtBr } from "@/lib/licitacoes/format";
import { cn } from "@/lib/utils";

interface NotificationBellProps {
  initialUnreadCount: number;
}

export function NotificationBell({ initialUnreadCount }: NotificationBellProps) {
  const [open, setOpen] = useState(false);
  const [unreadCount, setUnreadCount] = useState(initialUnreadCount);
  const [items, setItems] = useState<Notificacao[]>([]);
  const [loading, setLoading] = useState(false);
  const containerRef = useRef<HTMLDivElement>(null);

  const loadNotifications = useCallback(async () => {
    setLoading(true);
    try {
      const res = await fetch("/api/notificacoes");
      if (res.ok) {
        const data = await res.json();
        setItems(data.items ?? []);
        setUnreadCount(Number(data.unreadCount ?? 0));
      }
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    if (open) {
      loadNotifications();
    }
  }, [open, loadNotifications]);

  useEffect(() => {
    const handleClickOutside = (e: MouseEvent) => {
      if (
        containerRef.current &&
        !containerRef.current.contains(e.target as Node)
      ) {
        setOpen(false);
      }
    };
    if (open) {
      document.addEventListener("mousedown", handleClickOutside);
    }
    return () => document.removeEventListener("mousedown", handleClickOutside);
  }, [open]);

  // Permite que outras telas (ex.: /alertas -> Executar verificação agora) atualizem o badge
  useEffect(() => {
    const handleRefresh = () => {
      loadNotifications();
    };
    window.addEventListener("licitahelper:notifications-updated", handleRefresh);
    return () =>
      window.removeEventListener(
        "licitahelper:notifications-updated",
        handleRefresh,
      );
  }, [loadNotifications]);

  const handleMarkAllRead = async () => {
    const res = await fetch("/api/notificacoes", { method: "POST" });
    if (res.ok) {
      setUnreadCount(0);
      setItems((prev) => prev.map((n) => ({ ...n, lida: true })));
    }
  };

  const handleClickItem = async (item: Notificacao) => {
    if (!item.lida) {
      await fetch(`/api/notificacoes/${item.id}`, { method: "PATCH" });
      setUnreadCount((c) => Math.max(0, c - 1));
      setItems((prev) =>
        prev.map((n) => (n.id === item.id ? { ...n, lida: true } : n)),
      );
    }
    setOpen(false);
  };

  return (
    <div ref={containerRef} className="relative">
      <button
        type="button"
        onClick={() => setOpen((o) => !o)}
        data-testid="notification-bell"
        className="relative inline-flex h-9 w-9 items-center justify-center rounded-md border border-slate-200 bg-white text-slate-600 transition-colors hover:bg-slate-100 hover:text-slate-900 cursor-pointer"
        aria-label="Notificações"
      >
        <Bell className="h-4 w-4" />
        {unreadCount > 0 && (
          <span
            data-testid="notification-bell-badge"
            className="absolute -right-1.5 -top-1.5 inline-flex h-5 min-w-5 items-center justify-center rounded-full bg-blue-600 px-1 text-[10px] font-bold text-white shadow-xs"
          >
            {unreadCount > 99 ? "99+" : unreadCount}
          </span>
        )}
      </button>

      {open && (
        <div className="absolute right-0 top-11 z-50 w-80 sm:w-96 rounded-xl border border-slate-200 bg-white shadow-xl overflow-hidden">
          <div className="flex items-center justify-between border-b border-slate-100 px-4 py-2.5 bg-slate-50/70">
            <span className="text-xs font-semibold text-slate-800">
              Notificações ({unreadCount} não lidas)
            </span>
            {unreadCount > 0 && (
              <Button
                type="button"
                variant="ghost"
                size="sm"
                onClick={handleMarkAllRead}
                className="h-7 px-2 text-[11px] text-blue-600"
              >
                <CheckCheck className="h-3.5 w-3.5" />
                Marcar todas
              </Button>
            )}
          </div>

          <div className="max-h-80 overflow-y-auto divide-y divide-slate-100">
            {loading && items.length === 0 ? (
              <div className="p-6 text-center text-xs text-slate-400">
                Carregando...
              </div>
            ) : items.length === 0 ? (
              <div className="p-6 text-center text-xs text-slate-400">
                Nenhuma notificação ainda.
              </div>
            ) : (
              items.map((item) => {
                const content = (
                  <div
                    className={cn(
                      "px-4 py-3 text-left transition-colors hover:bg-slate-50",
                      !item.lida && "bg-blue-50/40",
                    )}
                  >
                    <div className="flex items-center justify-between gap-2">
                      <span className="text-xs font-semibold text-slate-900 line-clamp-1">
                        {item.titulo}
                      </span>
                      {!item.lida && (
                        <span className="h-2 w-2 shrink-0 rounded-full bg-blue-600" />
                      )}
                    </div>
                    <p className="mt-0.5 text-[11px] text-slate-600 line-clamp-2">
                      {item.mensagem}
                    </p>
                    <span className="mt-1 block text-[10px] text-slate-400">
                      {formatDateTimePtBr(item.createdAt)}
                    </span>
                  </div>
                );

                return item.linkInterno ? (
                  <Link
                    key={item.id}
                    href={item.linkInterno}
                    onClick={() => handleClickItem(item)}
                    className="block"
                  >
                    {content}
                  </Link>
                ) : (
                  <button
                    key={item.id}
                    type="button"
                    onClick={() => handleClickItem(item)}
                    className="block w-full cursor-pointer"
                  >
                    {content}
                  </button>
                );
              })
            )}
          </div>

          <div className="border-t border-slate-100 bg-slate-50/50 px-4 py-2 text-center">
            <Link
              href="/alertas"
              onClick={() => setOpen(false)}
              className="text-xs font-medium text-blue-600 hover:underline"
            >
              Gerenciar regras e monitoramento →
            </Link>
          </div>
        </div>
      )}
    </div>
  );
}
