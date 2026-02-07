"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";

export default function LoginPage() {
  const router = useRouter();
  const [email, setEmail] = useState("romario.seds@prosegurpay.local");
  const [password, setPassword] = useState("demo123");
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);

  async function onSubmit(e: React.FormEvent) {
    e.preventDefault();
    setLoading(true);
    setError(null);

    const res = await fetch("/api/auth/login", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ email, password }),
    });

    const json = await res.json().catch(() => null);
    if (!res.ok) {
      setError(json?.error ?? "Login inválido");
      setLoading(false);
      return;
    }

    router.push("/dashboard");
    router.refresh();
  }

  return (
    <div className="relative flex min-h-screen items-center justify-center overflow-hidden bg-zinc-950 px-4 py-10">
      <div className="absolute inset-0 bg-[radial-gradient(circle_at_10%_10%,#ffd10055,transparent_35%),radial-gradient(circle_at_80%_20%,#ffd10030,transparent_40%),linear-gradient(135deg,#060606_0%,#121212_55%,#1f1f1f_100%)]" />
      <div className="pointer-events-none absolute -left-28 top-14 h-80 w-80 rounded-full border border-[#ffd100]/35" />
      <div className="pointer-events-none absolute right-12 top-20 h-36 w-36 rotate-12 rounded-3xl border border-[#ffd100]/30" />
      <div className="pointer-events-none absolute -bottom-14 right-24 h-64 w-64 rounded-full border border-[#ffd100]/20" />

      <div className="relative z-10 grid w-full max-w-6xl gap-8 lg:grid-cols-[1.25fr_0.75fr]">
        <section className="space-y-6 rounded-3xl border border-zinc-800 bg-zinc-900/55 p-8 backdrop-blur-sm md:p-10">
          <div className="inline-flex items-center rounded-full border border-[#ffd100]/40 bg-[#ffd100]/10 px-3 py-1 text-xs font-semibold tracking-wide text-[#ffd100]">
            PROSEGUR PAY
          </div>
          <h1 className="max-w-2xl text-4xl font-semibold leading-tight text-white md:text-5xl">
            Customer Service Pay
          </h1>
          <p className="max-w-2xl text-lg text-zinc-200">
            Desde la venta hasta la instalación, optimiza cada hito del proceso con visibilidad total y ejecución coordinada.
          </p>
          <div className="grid gap-3 md:grid-cols-3">
            <div className="rounded-2xl border border-zinc-700 bg-black/35 p-4">
              <div className="text-xs uppercase tracking-wide text-zinc-400">Operación</div>
              <div className="mt-2 text-base font-semibold text-white">Gestión integral de casos</div>
            </div>
            <div className="rounded-2xl border border-zinc-700 bg-black/35 p-4">
              <div className="text-xs uppercase tracking-wide text-zinc-400">Dirección</div>
              <div className="mt-2 text-base font-semibold text-white">Vista ejecutiva en tiempo real</div>
            </div>
            <div className="rounded-2xl border border-zinc-700 bg-black/35 p-4">
              <div className="text-xs uppercase tracking-wide text-zinc-400">Trazabilidad</div>
              <div className="mt-2 text-base font-semibold text-white">Documentos y estados unificados</div>
            </div>
          </div>
        </section>

        <section className="flex items-center">
          <Card className="w-full border-zinc-700 bg-zinc-900/70 text-zinc-100 shadow-2xl backdrop-blur-sm">
            <CardHeader>
              <CardTitle className="text-zinc-100">Acceso seguro</CardTitle>
              <CardDescription className="text-zinc-400">Ingresa con tu usuario autorizado</CardDescription>
            </CardHeader>
            <CardContent>
              <form onSubmit={onSubmit} className="space-y-4">
                <label className="space-y-1 text-sm">
                  <span>Email</span>
                  <Input className="border-zinc-700 bg-zinc-950 text-zinc-100" value={email} onChange={(e) => setEmail(e.target.value)} />
                </label>
                <label className="space-y-1 text-sm">
                  <span>Contraseña</span>
                  <Input className="border-zinc-700 bg-zinc-950 text-zinc-100" type="password" value={password} onChange={(e) => setPassword(e.target.value)} />
                </label>
                {error && <div className="rounded-md border border-red-800 bg-red-950/40 px-3 py-2 text-sm text-red-200">{error}</div>}
                <Button className="w-full bg-[#ffd100] font-semibold text-zinc-950 hover:bg-[#f0c400]" disabled={loading}>
                  {loading ? "Ingresando..." : "Entrar a Customer Service Pay"}
                </Button>
              </form>
            </CardContent>
          </Card>
        </section>
      </div>
    </div>
  );
}
