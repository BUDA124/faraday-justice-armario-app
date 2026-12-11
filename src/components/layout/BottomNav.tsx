"use client";

import React from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { CalendarDays, Plus, Shirt, ShoppingBag } from "lucide-react";

interface BottomNavProps {
  onOpenQuickAdd: () => void;
}

export function BottomNav({ onOpenQuickAdd }: BottomNavProps) {
  const pathname = usePathname();

  const isArmario = pathname.startsWith("/armario");
  const isPlanificador = pathname.startsWith("/planificador");
  const isCompras = pathname.startsWith("/compras");

  const tabClass = (active: boolean) =>
    `flex min-h-[60px] flex-col items-center justify-center gap-1 px-1 pb-[env(safe-area-inset-bottom,0px)] text-[11px] leading-tight transition-colors ${
      active
        ? "bg-[#F5F5F5] font-semibold text-[#111111]"
        : "bg-white font-medium text-[#767676] active:bg-[#F5F5F5]/70"
    }`;

  return (
    <nav
      aria-label="Navegación principal móvil"
      className="fixed inset-x-0 bottom-0 z-40 border-t border-[#EAEAEA] bg-white md:hidden"
    >
      <div className="grid w-full grid-cols-4 divide-x divide-[#EAEAEA]">
        <Link href="/armario" className={tabClass(isArmario)}>
          <Shirt
            className="h-[19px] w-[19px] shrink-0"
            strokeWidth={isArmario ? 2 : 1.6}
          />
          <span className="max-w-full truncate">Mi Armario</span>
        </Link>

        <Link href="/planificador" className={tabClass(isPlanificador)}>
          <CalendarDays
            className="h-[19px] w-[19px] shrink-0"
            strokeWidth={isPlanificador ? 2 : 1.6}
          />
          <span className="max-w-full truncate">Planificador</span>
        </Link>

        <Link href="/compras" className={tabClass(isCompras)}>
          <ShoppingBag
            className="h-[19px] w-[19px] shrink-0"
            strokeWidth={isCompras ? 2 : 1.6}
          />
          <span className="max-w-full truncate">Compras</span>
        </Link>

        <button
          type="button"
          onClick={onOpenQuickAdd}
          aria-label="Agregar prenda o referencia de compra"
          className="flex min-h-[60px] items-center justify-center bg-[#111111] pb-[env(safe-area-inset-bottom,0px)] text-white transition-opacity active:opacity-85"
        >
          <Plus className="h-6 w-6" strokeWidth={2.25} />
        </button>
      </div>
    </nav>
  );
}
