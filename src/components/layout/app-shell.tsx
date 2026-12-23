"use client";

import React, { useState } from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import {
  KanbanSquare,
  LayoutDashboard,
  Mail,
  Menu,
  MessageSquareWarning,
  Search,
  Settings,
  ShieldCheck,
  Sparkles,
  X,
} from "lucide-react";
import { cn } from "@/lib/utils";
import { NotificationBell } from "./notification-bell";

interface AppShellProps {
  boletimUnreadCount: number;
  chatUnreadCount: number;
  docAlertCount: number;
  unreadNotificationsCount: number;
  children: React.ReactNode;
}

export function AppShell({
  boletimUnreadCount,
  chatUnreadCount,
  docAlertCount,
  unreadNotificationsCount,
  children,
}: AppShellProps) {
  const pathname = usePathname();
  const [mobileOpen, setMobileOpen] = useState(false);

  const mainNav = [
    { href: "/", label: "Painel", icon: LayoutDashboard, exact: true },
    {
      href: "/boletim",
      label: "Boletim",
      icon: Mail,
      exact: false,
      badge: boletimUnreadCount,
      badgeClass: "bg-blue-600 text-white",
      badgeTestId: "nav-boletim-badge",
    },
    { href: "/kanban", label: "Gerenciar", icon: KanbanSquare, exact: false },
    {
      href: "/chat",
      label: "Chat",
      icon: MessageSquareWarning,
      exact: false,
      badge: chatUnreadCount,
      badgeClass: "bg-red-600 text-white",
      badgeTestId: "nav-chat-badge",
    },
    { href: "/buscar", label: "Buscar", icon: Search, exact: false },
  ];

  const secondaryNav = [
    {
      href: "/documentos",
      label: "Documentos",
      icon: ShieldCheck,
      badge: docAlertCount,
      badgeTestId: "nav-doc-alert-badge",
    },
    { href: "/alertas", label: "Configurações", icon: Settings, badge: 0 },
  ];

  const isActive = (href: string, exact: boolean) => {
    if (exact) return pathname === href;
    if (href === "/buscar") {
      return pathname === "/buscar" || pathname.startsWith("/licitacoes/");
    }
    return pathname === href || pathname.startsWith(`${href}/`);
  };

  return (
    <div className="min-h-screen flex flex-col bg-slate-50">
      <header className="sticky top-0 z-40 h-14 border-b border-slate-200 bg-white/95 backdrop-blur-sm">
        <div className="mx-auto flex h-full max-w-[1600px] items-center justify-between gap-4 px-4 sm:px-6">
          <div className="flex items-center gap-5">
            <Link
              href="/"
              className="flex items-center gap-2 font-semibold text-slate-900 shrink-0"
            >
              <span className="flex h-8 w-8 items-center justify-center rounded-lg bg-blue-600 text-white shadow-xs">
                <Sparkles className="h-4 w-4" />
              </span>
              <span className="text-base tracking-tight">
                Licita<span className="text-blue-600">Helper</span>
              </span>
            </Link>

            <nav
              className="hidden lg:flex items-center gap-1"
              aria-label="Navegação principal"
            >
              {mainNav.map((item) => {
                const active = isActive(item.href, item.exact);
                const Icon = item.icon;
                return (
                  <Link
                    key={item.href}
                    href={item.href}
                    className={cn(
                      "inline-flex items-center gap-1.5 rounded-md px-2.5 py-1.5 text-sm font-medium transition-colors whitespace-nowrap",
                      active
                        ? "bg-blue-50 text-blue-700"
                        : "text-slate-600 hover:bg-slate-100 hover:text-slate-900",
                    )}
                  >
                    <Icon className="h-4 w-4" />
                    <span>{item.label}</span>
                    {Boolean(item.badge && item.badge > 0) && (
                      <span
                        data-testid={item.badgeTestId}
                        className={cn(
                          "ml-0.5 inline-flex h-5 min-w-5 items-center justify-center rounded-full px-1.5 text-[11px] font-semibold",
                          item.badgeClass,
                        )}
                      >
                        {item.badge}
                      </span>
                    )}
                  </Link>
                );
              })}
            </nav>
          </div>

          <div className="flex items-center gap-2">
            <div className="hidden lg:flex items-center gap-1 border-r border-slate-200 pr-2.5 mr-0.5">
              {secondaryNav.map((item) => {
                const active = isActive(item.href, false);
                const Icon = item.icon;
                return (
                  <Link
                    key={item.href}
                    href={item.href}
                    className={cn(
                      "inline-flex items-center gap-1 rounded-md px-2 py-1 text-xs font-medium transition-colors whitespace-nowrap",
                      active
                        ? "bg-slate-100 text-slate-900"
                        : "text-slate-500 hover:bg-slate-100 hover:text-slate-900",
                    )}
                  >
                    <Icon className="h-3.5 w-3.5" />
                    <span>{item.label}</span>
                    {item.badge > 0 && (
                      <span
                        data-testid={item.badgeTestId}
                        title={`${item.badge} certidão(ões) vencida(s) ou vencendo em até 7 dias`}
                        className="inline-flex h-4 min-w-4 items-center justify-center rounded-full bg-red-600 px-1 text-[10px] font-semibold text-white"
                      >
                        {item.badge}
                      </span>
                    )}
                  </Link>
                );
              })}
            </div>

            <NotificationBell initialUnreadCount={unreadNotificationsCount} />

            <button
              type="button"
              onClick={() => setMobileOpen((prev) => !prev)}
              className="inline-flex lg:hidden items-center justify-center rounded-md p-2 text-slate-600 hover:bg-slate-100"
              aria-label="Abrir menu"
            >
              {mobileOpen ? (
                <X className="h-5 w-5" />
              ) : (
                <Menu className="h-5 w-5" />
              )}
            </button>
          </div>
        </div>

        {mobileOpen && (
          <nav className="lg:hidden border-b border-slate-200 bg-white px-4 py-3 shadow-md">
            <div className="flex flex-col gap-1">
              {[...mainNav, ...secondaryNav].map((item) => {
                const active = isActive(item.href, "exact" in item ? Boolean(item.exact) : false);
                const Icon = item.icon;
                return (
                  <Link
                    key={item.href}
                    href={item.href}
                    onClick={() => setMobileOpen(false)}
                    className={cn(
                      "flex items-center justify-between rounded-md px-3 py-2 text-sm font-medium",
                      active
                        ? "bg-blue-50 text-blue-700"
                        : "text-slate-700 hover:bg-slate-100",
                    )}
                  >
                    <span className="flex items-center gap-2">
                      <Icon className="h-4 w-4" />
                      {item.label}
                    </span>
                    {Boolean(item.badge && item.badge > 0) && (
                      <span className="inline-flex h-5 min-w-5 items-center justify-center rounded-full bg-red-600 px-1.5 text-[11px] font-semibold text-white">
                        {item.badge}
                      </span>
                    )}
                  </Link>
                );
              })}
            </div>
          </nav>
        )}
      </header>

      <main className="flex-1">{children}</main>
    </div>
  );
}
