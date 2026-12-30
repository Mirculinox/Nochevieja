"use client";

import { useState, useEffect } from "react";
import { useRouter } from "next/navigation";
import { KeyRound, ShieldAlert, Sparkles, Wine } from "lucide-react";

export default function HomePage() {
  const router = useRouter();
  const [code, setCode] = useState("");
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");

  useEffect(() => {
    const savedRole = localStorage.getItem("competa_role");
    const savedCode = localStorage.getItem("competa_code");
    if (savedRole === "player" && savedCode) {
      setCode(savedCode);
    }
  }, []);

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    setError("");
    const cleaned = code.trim().toUpperCase();
    if (!cleaned) {
      setError("Introduce el código de tu sobre lacrado.");
      return;
    }

    setLoading(true);
    try {
      const res = await fetch("/api/auth", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ code: cleaned }),
      });
      const data = await res.json();

      if (!res.ok) {
        setError(data.error || "Código no válido.");
        setLoading(false);
        return;
      }

      if (data.role === "admin") {
        localStorage.setItem("competa_role", "admin");
        localStorage.setItem("competa_admin_code", cleaned);
        router.push("/admin");
      } else {
        localStorage.setItem("competa_role", "player");
        localStorage.setItem("competa_code", data.code);
        router.push(`/jugador/${encodeURIComponent(data.code)}`);
      }
    } catch {
      setError("No se pudo conectar con la casa rural. Reintenta.");
      setLoading(false);
    }
  }

  return (
    <main className="min-h-screen flex flex-col items-center justify-center px-4 py-10 relative overflow-hidden">
      {/* Ornamento superior */}
      <div className="w-full max-w-md space-y-6">
        <div className="text-center space-y-3">
          <div className="inline-flex items-center gap-2 px-3.5 py-1 rounded-full border border-[#c9a24b]/35 bg-[#191b26]/80 text-[#d9b86c] text-xs tracking-[0.2em] uppercase">
            <Wine className="w-3.5 h-3.5" />
            Cómpeta · Nochevieja
          </div>

          <h1 className="font-serif text-3xl sm:text-4xl font-bold tracking-wide text-[#f6eedc] leading-tight">
            El Crimen de las{" "}
            <span className="text-[#d9b86c]">Campanadas</span>
          </h1>

          <p className="text-sm text-[#b5a78c] max-w-sm mx-auto leading-relaxed">
            Diez invitados aristocráticos, un anfitrión sin vida en el Salón y
            solo una verdad entre las sombras.
          </p>
        </div>

        {/* Sobre Lacrado de Acceso */}
        <div className="dossier-card rounded-2xl p-6 sm:p-7 relative">
          <div className="flex justify-center -mt-11 mb-4">
            <div className="wax-seal w-14 h-14 rounded-full flex items-center justify-center border-2 border-[#e0b86b]/50">
              <KeyRound className="w-6 h-6 text-[#f6eedc]" />
            </div>
          </div>

          <div className="text-center mb-5">
            <h2 className="font-serif text-lg text-[#f3ead8] tracking-wide">
              Abrir Expediente Privado
            </h2>
            <p className="text-xs text-[#9c8f77] mt-1">
              Introduce el código secreto de tu personaje o el código de árbitro
            </p>
          </div>

          <form onSubmit={handleSubmit} className="space-y-4">
            <div>
              <label
                htmlFor="code"
                className="block text-[11px] uppercase tracking-[0.18em] text-[#c9a24b] mb-2 font-medium"
              >
                Código de invitación
              </label>
              <input
                id="code"
                type="text"
                autoComplete="off"
                autoCapitalize="characters"
                placeholder="Ej: AGUA-01"
                value={code}
                onChange={(e) => setCode(e.target.value.toUpperCase())}
                className="w-full rounded-xl bg-[#0e1017] border border-[#c9a24b]/35 px-4 py-3.5 text-center font-mono text-lg tracking-[0.2em] text-[#f6eedc] placeholder:text-[#575045] focus:outline-none focus:border-[#d9b86c] focus:ring-2 focus:ring-[#c9a24b]/25 transition"
              />
            </div>

            {error && (
              <div className="flex items-start gap-2.5 rounded-xl bg-[#8b1e2d]/20 border border-[#c12f42]/45 px-3.5 py-2.5 text-xs text-[#f7b2bc]">
                <ShieldAlert className="w-4 h-4 shrink-0 mt-0.5 text-[#e65c6f]" />
                <span>{error}</span>
              </div>
            )}

            <button
              type="submit"
              disabled={loading}
              className="w-full py-3.5 px-5 rounded-xl font-serif font-semibold tracking-wider uppercase text-sm text-[#14110b] bg-gradient-to-r from-[#c9a24b] via-[#e2c278] to-[#c9a24b] hover:brightness-110 active:scale-[0.99] transition disabled:opacity-50 shadow-lg shadow-[#c9a24b]/15 cursor-pointer"
            >
              {loading ? "Abriendo sobre..." : "Entrar a la Mansión"}
            </button>
          </form>

          <div className="gold-divider my-5" />

          <div className="flex items-center justify-center gap-2 text-[11px] text-[#8d816b]">
            <Sparkles className="w-3.5 h-3.5 text-[#c9a24b]/70" />
            <span>No enseñes tu pantalla a ningún otro invitado</span>
          </div>
        </div>
      </div>
    </main>
  );
}
