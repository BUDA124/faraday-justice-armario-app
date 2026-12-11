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
    `flex h-12 flex-col items-center justify-center gap-0.5 rounded-[10px] px-1 text-[11px] leading-tight transition-colors ${
      active
        ? "bg-[#F5F5F5] font-semibold text-[#111111]"
        : "font-medium text-[#767676] hover:bg-[#F5F5F5]/60 hover:text-[#111111]"
    }`;

  return (
    <nav
      aria-label="Navegación principal móvil"
      className="fixed inset-x-0 bottom-0 z-40 border-t border-[#EAEAEA] bg-white/95 px-3 pt-2 pb-[calc(0.5rem+env(safe-area-inset-bottom,0px))] backdrop-blur-sm md:hidden"
    >
      <div className="mx-auto grid w-full max-w-lg grid-cols-4 gap-2">
        <Link href="/armario" className={tabClass(isArmario)}>
          <Shirt className="h-[18px] w-[18px] shrink-0" strokeWidth={isArmario ? 2 : 1.6} />
          <span className="max-w-full truncate">Mi Armario</span>
        </Link>

        <Link href="/planificador" className={tabClass(isPlanificador)}>
          <CalendarDays
            className="h-[18px] w-[18px] shrink-0"
            strokeWidth={isPlanificador ? 2 : 1.6}
          />
          <span className="max-w-full truncate">Planificador</span>
        </Link>

        <Link href="/compras" className={tabClass(isCompras)}>
          <ShoppingBag
            className="h-[18px] w-[18px] shrink-0"
            strokeWidth={isCompras ? 2 : 1.6}
          />
          <span className="max-w-full truncate">Compras</span>
        </Link>

        <button
          type="button"
          onClick={onOpenQuickAdd}
          aria-label="Agregar prenda o referencia de compra"
          className="flex h-12 items-center justify-center rounded-[10px] bg-[#111111] text-white transition-transform active:scale-[0.97]"
        >
          <Plus className="h-5 w-5" strokeWidth={2.25} />
        </button>
      </div>
    </nav>
  );
}
