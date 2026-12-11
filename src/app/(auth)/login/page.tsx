"use client";

import React, { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { Eye, EyeOff, Shirt } from "lucide-react";
import { useAuth } from "@/hooks/useAuth";

export default function LoginPage() {
  const router = useRouter();
  const {
    isAuthenticated,
    loading,
    isConfigured,
    signInWithGoogle,
    signInWithEmail,
    signUpWithEmail,
    enterDemoMode,
  } = useAuth();

  const [mode, setMode] = useState<"signin" | "signup">("signin");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [showPassword, setShowPassword] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);

  useEffect(() => {
    if (!loading && isAuthenticated) {
      router.replace("/armario");
    }
  }, [loading, isAuthenticated, router]);

  const handleSubmit = async (event: React.FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    setErrorMessage(null);
    setSubmitting(true);
    try {
      if (mode === "signin") {
        await signInWithEmail(email, password);
      } else {
        await signUpWithEmail(email, password);
      }
      router.replace("/armario");
    } catch (error) {
      setErrorMessage(
        error instanceof Error ? error.message : "Ocurrió un error inesperado."
      );
    } finally {
      setSubmitting(false);
    }
  };

  const handleGoogleSignIn = async () => {
    setErrorMessage(null);
    setSubmitting(true);
    try {
      await signInWithGoogle();
      router.replace("/armario");
    } catch (error) {
      setErrorMessage(
        error instanceof Error ? error.message : "No se pudo conectar con Google."
      );
    } finally {
      setSubmitting(false);
    }
  };

  const handleDemoMode = () => {
    enterDemoMode();
    router.replace("/armario");
  };

  if (loading) {
    return (
      <main className="flex min-h-screen items-center justify-center bg-white px-4">
        <p className="text-[13px] text-[#767676]">Cargando…</p>
      </main>
    );
  }

  return (
    <main className="flex min-h-screen flex-col items-center justify-center bg-white px-4 py-10">
      <div className="w-full max-w-sm">
        <div className="mb-8 text-center">
          <div className="mx-auto mb-4 flex h-12 w-12 items-center justify-center rounded-[12px] bg-[#111111] text-white">
            <Shirt className="h-5 w-5" strokeWidth={1.75} />
          </div>
          <h1 className="text-[20px] font-semibold tracking-tight text-[#111111]">
            Armario &amp; Compras
          </h1>
          <p className="mt-1 text-[13px] text-[#767676]">
            {mode === "signin"
              ? "Inicia sesión para sincronizar tu armario y lista de compras."
              : "Crea tu cuenta para guardar y sincronizar tus prendas."}
          </p>
        </div>

        {!isConfigured ? (
          <div className="mb-6 rounded-[12px] border border-[#EAEAEA] bg-[#F5F5F5] p-4">
            <p className="text-[13px] font-semibold text-[#111111]">
              Firebase aún no configurado en `.env.local`
            </p>
            <p className="mt-1 text-[12px] leading-relaxed text-[#767676]">
              Copia `.env.local.example` a `.env.local` con las llaves de tu
              proyecto Firebase Spark para activar el inicio de sesión y la
              sincronización móvil–PC.
            </p>
            <button
              type="button"
              onClick={handleDemoMode}
              className="mt-3.5 w-full rounded-full bg-[#111111] px-4 py-2.5 text-[13px] font-medium text-white transition-opacity hover:opacity-90"
            >
              Explorar interfaz (Vista Previa)
            </button>
          </div>
        ) : null}

        <form onSubmit={handleSubmit} className="space-y-4">
          <div>
            <label
              htmlFor="email"
              className="mb-1.5 block text-[12px] font-medium text-[#111111]"
            >
              Correo electrónico
            </label>
            <input
              id="email"
              name="email"
              type="email"
              autoComplete="username"
              spellCheck={false}
              enterKeyHint="next"
              required
              disabled={!isConfigured || submitting}
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              placeholder="tu@correo.com"
              className="w-full rounded-[10px] border border-[#EAEAEA] bg-[#F5F5F5] px-3.5 py-2.5 text-[14px] text-[#111111] placeholder:text-[#767676]/70 focus:border-[#111111] focus:bg-white focus:outline-none disabled:opacity-50"
            />
          </div>

          <div>
            <label
              htmlFor="password"
              className="mb-1.5 block text-[12px] font-medium text-[#111111]"
            >
              Contraseña
            </label>
            <div className="relative">
              <input
                id="password"
                name="password"
                type={showPassword ? "text" : "password"}
                autoComplete={
                  mode === "signin" ? "current-password" : "new-password"
                }
                enterKeyHint="done"
                minLength={6}
                required
                disabled={!isConfigured || submitting}
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                placeholder="Mínimo 6 caracteres"
                className="w-full rounded-[10px] border border-[#EAEAEA] bg-[#F5F5F5] py-2.5 pl-3.5 pr-10 text-[14px] text-[#111111] placeholder:text-[#767676]/70 focus:border-[#111111] focus:bg-white focus:outline-none disabled:opacity-50"
              />
              <button
                type="button"
                onClick={() => setShowPassword((prev) => !prev)}
                aria-label={
                  showPassword ? "Ocultar contraseña" : "Mostrar contraseña"
                }
                className="absolute inset-y-0 right-0 flex items-center px-3 text-[#767676] hover:text-[#111111]"
              >
                {showPassword ? (
                  <EyeOff className="h-4 w-4" strokeWidth={1.75} />
                ) : (
                  <Eye className="h-4 w-4" strokeWidth={1.75} />
                )}
              </button>
            </div>
          </div>

          {errorMessage ? (
            <p
              role="alert"
              className="rounded-[8px] border border-[#E5484D]/30 bg-[#FDF2F2] px-3 py-2 text-[12px] text-[#E5484D]"
            >
              {errorMessage}
            </p>
          ) : null}

          <button
            type="submit"
            disabled={!isConfigured || submitting}
            className="w-full rounded-full bg-[#111111] px-4 py-2.5 text-[14px] font-medium text-white transition-opacity hover:opacity-90 disabled:cursor-not-allowed disabled:opacity-40"
          >
            {submitting
              ? "Procesando…"
              : mode === "signin"
                ? "Iniciar sesión"
                : "Crear cuenta"}
          </button>
        </form>

        <div className="my-5 flex items-center gap-3">
          <div className="h-px flex-1 bg-[#EAEAEA]" />
          <span className="text-[11px] uppercase tracking-wider text-[#767676]">
            o continúa con
          </span>
          <div className="h-px flex-1 bg-[#EAEAEA]" />
        </div>

        <button
          type="button"
          onClick={handleGoogleSignIn}
          disabled={!isConfigured || submitting}
          className="flex w-full items-center justify-center gap-2 rounded-full border border-[#EAEAEA] bg-white px-4 py-2.5 text-[13px] font-medium text-[#111111] transition-colors hover:bg-[#F5F5F5] disabled:cursor-not-allowed disabled:opacity-40"
        >
          <span>Continuar con Google</span>
        </button>

        <div className="mt-6 text-center">
          <button
            type="button"
            onClick={() => {
              setMode((prev) => (prev === "signin" ? "signup" : "signin"));
              setErrorMessage(null);
            }}
            className="text-[13px] text-[#767676] underline-offset-4 hover:text-[#111111] hover:underline"
          >
            {mode === "signin"
              ? "¿No tienes cuenta? Crear una cuenta"
              : "¿Ya tienes cuenta? Iniciar sesión"}
          </button>
        </div>
      </div>
    </main>
  );
}
