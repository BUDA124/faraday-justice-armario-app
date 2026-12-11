"use client";

import React from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { Download, LogOut, Plus, WifiOff } from "lucide-react";
import { useAuth } from "@/hooks/useAuth";
import { useOnlineStatus } from "@/hooks/useOnlineStatus";
import { usePwaInstall } from "@/hooks/usePwaInstall";

interface TopNavProps {
  onOpenQuickAdd: () => void;
}

const NAV_LINKS = [
  { href: "/armario", label: "Mi Armario" },
  { href: "/planificador", label: "Planificador" },
  { href: "/compras", label: "Compras" },
];

export function TopNav({ onOpenQuickAdd }: TopNavProps) {
  const pathname = usePathname();
  const { user, isDemoMode, signOut } = useAuth();
  const isOnline = useOnlineStatus();
  const { canInstall, promptInstall } = usePwaInstall();

  return (
    <header className="sticky top-0 z-30 border-b border-[#EAEAEA] bg-white/95 pt-safe backdrop-blur-sm">
      <div className="mx-auto flex h-14 max-w-7xl items-center justify-between px-5 sm:px-6 lg:px-8">
        <div className="flex items-center gap-8">
          <Link
            href="/armario"
            className="flex items-center gap-2 text-[15px] font-semibold tracking-tight text-[#111111]"
          >
            <span className="inline-flex h-6 w-6 items-center justify-center rounded-[6px] bg-[#111111] text-[11px] font-semibold text-white">
              A
            </span>
            <span>Armario</span>
          </Link>

          <nav
            aria-label="Navegación de escritorio"
            className="hidden md:flex md:items-center md:gap-6"
          >
            {NAV_LINKS.map((link) => {
              const isActive = pathname.startsWith(link.href);
              return (
                <Link
                  key={link.href}
                  href={link.href}
                  className={`relative py-4 text-[14px] font-medium transition-colors ${
                    isActive
                      ? "text-[#111111]"
                      : "text-[#767676] hover:text-[#111111]"
                  }`}
                >
                  {link.label}
                  {isActive ? (
                    <span className="absolute inset-x-0 bottom-0 h-[2px] bg-[#111111]" />
                  ) : null}
                </Link>
              );
            })}
          </nav>
        </div>

        <div className="flex items-center gap-2">
          {!isOnline ? (
            <span
              role="status"
              title="Usando caché local de Firestore"
              className="inline-flex items-center gap-1 rounded-full border border-[#F5A623]/40 bg-[#FEF8EC] px-2.5 py-1 text-[11px] font-medium text-[#8A5A00]"
            >
              <WifiOff className="h-3 w-3" strokeWidth={2} />
              <span>Sin conexión</span>
            </span>
          ) : null}

          {isDemoMode ? (
            <span className="rounded-full border border-[#EAEAEA] bg-[#F5F5F5] px-2.5 py-1 text-[11px] font-medium text-[#767676]">
              Vista Previa Local
            </span>
          ) : user?.email ? (
            <span className="hidden text-[12px] text-[#767676] lg:inline">
              {user.email}
            </span>
          ) : null}

          {canInstall ? (
            <button
              type="button"
              onClick={() => void promptInstall()}
              className="inline-flex h-9 items-center gap-1.5 rounded-full border border-[#EAEAEA] bg-[#F5F5F5] px-3 text-[12px] font-medium text-[#111111] transition-colors hover:bg-[#EAEAEA]/70"
            >
              <Download className="h-3.5 w-3.5" strokeWidth={1.75} />
              <span>Instalar</span>
            </button>
          ) : null}

          <button
            type="button"
            onClick={onOpenQuickAdd}
            className="hidden h-9 items-center gap-1.5 rounded-full bg-[#111111] px-4 text-[13px] font-medium text-white transition-opacity hover:opacity-90 md:inline-flex"
          >
            <Plus className="h-4 w-4" strokeWidth={2} />
            <span>Agregar</span>
          </button>

          <button
            type="button"
            onClick={() => void signOut()}
            title="Cerrar sesión"
            aria-label="Cerrar sesión"
            className="inline-flex h-9 items-center gap-1.5 rounded-full border border-[#EAEAEA] bg-white px-3 text-[12px] font-medium text-[#767676] transition-colors hover:bg-[#F5F5F5] hover:text-[#111111]"
          >
            <LogOut className="h-3.5 w-3.5" strokeWidth={1.75} />
            <span className="hidden sm:inline">Salir</span>
          </button>
        </div>
      </div>
    </header>
  );
}
