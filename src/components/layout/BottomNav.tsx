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

  return (
    <nav
      aria-label="Navegación principal móvil"
      className="fixed inset-x-0 bottom-0 z-40 border-t border-[#EAEAEA] bg-white/95 backdrop-blur-sm pb-safe md:hidden"
    >
      <div className="mx-auto grid h-16 max-w-md grid-cols-4 items-center px-2">
        <Link
          href="/armario"
          className={`flex flex-col items-center justify-center gap-1 py-1 text-[11px] font-medium transition-colors ${
            isArmario ? "text-[#111111]" : "text-[#767676]"
          }`}
        >
          <Shirt className="h-5 w-5" strokeWidth={isArmario ? 2 : 1.5} />
          <span>Mi Armario</span>
        </Link>

        <Link
          href="/planificador"
          className={`flex flex-col items-center justify-center gap-1 py-1 text-[11px] font-medium transition-colors ${
            isPlanificador ? "text-[#111111]" : "text-[#767676]"
          }`}
        >
          <CalendarDays
            className="h-5 w-5"
            strokeWidth={isPlanificador ? 2 : 1.5}
          />
          <span>Planificador</span>
        </Link>

        <div className="flex items-center justify-center">
          <button
            type="button"
            onClick={onOpenQuickAdd}
            aria-label="Agregar prenda o referencia de compra"
            className="flex h-11 w-11 items-center justify-center rounded-full bg-[#111111] text-white transition-transform active:scale-95"
          >
            <Plus className="h-5 w-5" strokeWidth={2} />
          </button>
        </div>

        <Link
          href="/compras"
          className={`flex flex-col items-center justify-center gap-1 py-1 text-[11px] font-medium transition-colors ${
            isCompras ? "text-[#111111]" : "text-[#767676]"
          }`}
        >
          <ShoppingBag className="h-5 w-5" strokeWidth={isCompras ? 2 : 1.5} />
          <span>Compras</span>
        </Link>
      </div>
    </nav>
  );
}
