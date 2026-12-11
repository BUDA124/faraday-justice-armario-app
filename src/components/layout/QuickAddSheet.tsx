"use client";

import React, { useEffect, useRef, useState } from "react";
import { Camera, ImagePlus, Shirt, ShoppingBag, X } from "lucide-react";
import { prewarmBgRemoval } from "@/lib/image/bgRemoval";

export type QuickAddTarget = "armario" | "compras";

interface QuickAddSheetProps {
  open: boolean;
  defaultTarget?: QuickAddTarget | null;
  onClose: () => void;
  onFilesSelected: (target: QuickAddTarget, files: File[]) => void;
}

export function QuickAddSheet({
  open,
  defaultTarget = null,
  onClose,
  onFilesSelected,
}: QuickAddSheetProps) {
  const dialogRef = useRef<HTMLDialogElement | null>(null);
  const cameraInputRef = useRef<HTMLInputElement | null>(null);
  const galleryInputRef = useRef<HTMLInputElement | null>(null);

  const [selectedTarget, setSelectedTarget] = useState<QuickAddTarget | null>(
    defaultTarget
  );

  useEffect(() => {
    setSelectedTarget(defaultTarget);
    if (open && defaultTarget !== "compras") {
      prewarmBgRemoval();
    }
  }, [defaultTarget, open]);

  useEffect(() => {
    const dialog = dialogRef.current;
    if (!dialog) return;

    if (open) {
      if (!dialog.open) {
        dialog.showModal();
      }
    } else if (dialog.open) {
      dialog.close();
    }
  }, [open]);

  // Safari fallback for declarative closedby="any"
  useEffect(() => {
    const dialog = dialogRef.current;
    if (!dialog) return;
    if ("closedBy" in HTMLDialogElement.prototype) return;

    const handleBackdropClick = (event: MouseEvent) => {
      if (event.target !== dialog) return;
      const rect = dialog.getBoundingClientRect();
      const inside =
        rect.top <= event.clientY &&
        event.clientY <= rect.top + rect.height &&
        rect.left <= event.clientX &&
        event.clientX <= rect.left + rect.width;
      if (!inside) {
        dialog.close();
      }
    };

    dialog.addEventListener("click", handleBackdropClick);
    return () => dialog.removeEventListener("click", handleBackdropClick);
  }, []);

  const handleFileChange = (event: React.ChangeEvent<HTMLInputElement>) => {
    const files = Array.from(event.target.files ?? []);
    event.target.value = "";
    if (files.length === 0 || !selectedTarget) return;
    const target = selectedTarget;
    dialogRef.current?.close();
    onFilesSelected(target, files);
  };

  const targetLabel =
    selectedTarget === "armario"
      ? "Mi Armario"
      : selectedTarget === "compras"
        ? "Compras"
        : null;

  return (
    <dialog
      ref={dialogRef}
      {...({ closedby: "any" } as Record<string, string>)}
      aria-labelledby="quick-add-title"
      onClose={onClose}
      className="fixed inset-x-0 bottom-0 top-auto m-0 w-full max-w-none rounded-t-[16px] border border-[#EAEAEA] bg-white p-0 text-[#111111] shadow-none md:inset-0 md:m-auto md:max-w-md md:rounded-[12px]"
    >
      <div className="p-5 pb-safe md:p-6">
        <div className="mb-4 flex items-start justify-between gap-3">
          <div>
            <h2
              id="quick-add-title"
              className="text-[16px] font-semibold text-[#111111]"
            >
              {targetLabel
                ? `Agregar a ${targetLabel}`
                : "¿Agregar a Mi Armario o a Compras?"}
            </h2>
            <p className="mt-0.5 text-[13px] text-[#767676]">
              {targetLabel
                ? "Toma una foto o elige una o varias imágenes de tu galería."
                : "Separa la ropa que ya tienes de tus futuras compras."}
            </p>
          </div>
          <button
            type="button"
            onClick={() => dialogRef.current?.close()}
            aria-label="Cerrar selector"
            className="flex h-8 w-8 items-center justify-center rounded-full border border-[#EAEAEA] bg-[#F5F5F5] text-[#111111] transition-colors hover:bg-[#EAEAEA]"
          >
            <X className="h-4 w-4" strokeWidth={1.75} />
          </button>
        </div>

        <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-2">
          <button
            type="button"
            onClick={() => setSelectedTarget("armario")}
            className={`flex items-start gap-3 rounded-[10px] border p-3.5 text-left transition-colors ${
              selectedTarget === "armario"
                ? "border-[#111111] bg-[#111111] text-white"
                : "border-[#EAEAEA] bg-[#F5F5F5] text-[#111111] hover:bg-[#F7F7F7]"
            }`}
          >
            <Shirt className="mt-0.5 h-5 w-5 shrink-0" strokeWidth={1.6} />
            <div>
              <p className="text-[14px] font-semibold">Mi Armario</p>
              <p
                className={`mt-0.5 text-[12px] leading-snug ${
                  selectedTarget === "armario"
                    ? "text-white/80"
                    : "text-[#767676]"
                }`}
              >
                Prenda que ya posees (recorte automático)
              </p>
            </div>
          </button>

          <button
            type="button"
            onClick={() => setSelectedTarget("compras")}
            className={`flex items-start gap-3 rounded-[10px] border p-3.5 text-left transition-colors ${
              selectedTarget === "compras"
                ? "border-[#111111] bg-[#111111] text-white"
                : "border-[#EAEAEA] bg-[#F5F5F5] text-[#111111] hover:bg-[#F7F7F7]"
            }`}
          >
            <ShoppingBag className="mt-0.5 h-5 w-5 shrink-0" strokeWidth={1.6} />
            <div>
              <p className="text-[14px] font-semibold">Compras</p>
              <p
                className={`mt-0.5 text-[12px] leading-snug ${
                  selectedTarget === "compras"
                    ? "text-white/80"
                    : "text-[#767676]"
                }`}
              >
                Referencia, presupuesto y notas
              </p>
            </div>
          </button>
        </div>

        {selectedTarget ? (
          <div className="mt-4 border-t border-[#EAEAEA] pt-4">
            <div className="grid grid-cols-2 gap-2.5">
              <button
                type="button"
                onClick={() => cameraInputRef.current?.click()}
                className="flex items-center justify-center gap-2 rounded-[10px] border border-[#111111] bg-[#111111] px-4 py-3 text-[13px] font-medium text-white transition-opacity hover:opacity-90"
              >
                <Camera className="h-4 w-4" strokeWidth={1.75} />
                <span>Tomar foto</span>
              </button>
              <button
                type="button"
                onClick={() => galleryInputRef.current?.click()}
                className="flex items-center justify-center gap-2 rounded-[10px] border border-[#EAEAEA] bg-[#F5F5F5] px-4 py-3 text-[13px] font-medium text-[#111111] transition-colors hover:bg-[#EAEAEA]/60"
              >
                <ImagePlus className="h-4 w-4" strokeWidth={1.75} />
                <span>Galería</span>
              </button>
            </div>

            <input
              ref={cameraInputRef}
              type="file"
              accept="image/*"
              capture="environment"
              onChange={handleFileChange}
              className="sr-only"
            />
            <input
              ref={galleryInputRef}
              type="file"
              accept="image/*"
              multiple
              onChange={handleFileChange}
              className="sr-only"
            />
          </div>
        ) : null}
      </div>
    </dialog>
  );
}
