"use client";

import React, { useCallback, useEffect, useState } from "react";
import dynamic from "next/dynamic";
import { usePathname, useRouter } from "next/navigation";
import { useAuth } from "@/hooks/useAuth";
import { TopNav } from "@/components/layout/TopNav";
import { BottomNav } from "@/components/layout/BottomNav";
import {
  QuickAddSheet,
  type QuickAddTarget,
} from "@/components/layout/QuickAddSheet";
import {
  QuickAddContext,
  type QuickAddPreset,
} from "@/components/layout/QuickAddContext";

const PhotoProcessorModal = dynamic(
  () =>
    import("@/components/media/PhotoProcessorModal").then(
      (mod) => mod.PhotoProcessorModal
    ),
  { ssr: false }
);

export default function MainLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  const router = useRouter();
  const pathname = usePathname();
  const { isAuthenticated, loading } = useAuth();
  const [quickAddOpen, setQuickAddOpen] = useState(false);
  const [quickAddTarget, setQuickAddTarget] = useState<QuickAddTarget | null>(
    null
  );
  const [quickAddPreset, setQuickAddPreset] = useState<QuickAddPreset | null>(
    null
  );
  const [processorSession, setProcessorSession] = useState<{
    target: QuickAddTarget;
    file: File;
    preset: QuickAddPreset | null;
  } | null>(null);

  useEffect(() => {
    if (!loading && !isAuthenticated) {
      router.replace("/login");
    }
  }, [loading, isAuthenticated, router]);

  const openQuickAdd = useCallback(
    (
      target: QuickAddTarget | null = null,
      preset: QuickAddPreset | null = null
    ) => {
      setQuickAddTarget(target);
      setQuickAddPreset(preset);
      setQuickAddOpen(true);
    },
    []
  );

  const handleFileSelected = useCallback(
    (target: QuickAddTarget, file: File) => {
      setQuickAddOpen(false);
      setProcessorSession({ target, file, preset: quickAddPreset });
      setQuickAddPreset(null);
    },
    [quickAddPreset]
  );

  const handleSaved = useCallback(
    (savedTarget: QuickAddTarget) => {
      const expectedRoute =
        savedTarget === "armario" ? "/armario" : "/compras";
      if (!pathname.startsWith(expectedRoute)) {
        router.push(expectedRoute);
      }
    },
    [pathname, router]
  );

  if (loading || !isAuthenticated) {
    return (
      <div className="flex min-h-screen items-center justify-center bg-white">
        <p className="text-[13px] text-[#767676]">Cargando tu espacio…</p>
      </div>
    );
  }

  return (
    <QuickAddContext.Provider value={{ openQuickAdd }}>
      <div className="min-h-screen bg-white text-[#111111]">
        <TopNav onOpenQuickAdd={() => openQuickAdd(null)} />
        <main className="mx-auto max-w-7xl px-4 pb-24 pt-5 sm:px-6 md:pb-12 lg:px-8">
          {children}
        </main>
        <BottomNav onOpenQuickAdd={() => openQuickAdd(null)} />
        <QuickAddSheet
          open={quickAddOpen}
          defaultTarget={quickAddTarget}
          onClose={() => {
            setQuickAddOpen(false);
            setQuickAddPreset(null);
          }}
          onFileSelected={handleFileSelected}
        />
        {processorSession ? (
          <PhotoProcessorModal
            open={true}
            target={processorSession.target}
            file={processorSession.file}
            preset={processorSession.preset}
            onClose={() => setProcessorSession(null)}
            onSaved={handleSaved}
          />
        ) : null}
      </div>
    </QuickAddContext.Provider>
  );
}
