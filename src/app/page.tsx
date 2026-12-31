"use client";

import { useState, useEffect } from "react";
import { useRouter } from "next/navigation";
import ThemeToggle from "@/components/ThemeToggle";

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
      setError("Introduce el código de tu sobre.");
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
        setError(data.error || "Código no reconocido.");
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
      setError("No se pudo conectar. Inténtalo de nuevo.");
      setLoading(false);
    }
  }

  return (
    <main className="min-h-screen flex flex-col bg-[#100f0d]">
      {/* Ilustración de cabecera del Cortijo */}
      <div className="relative w-full h-56 sm:h-72 overflow-hidden">
        <div className="absolute top-3 right-3 z-20 bg-[#100f0d]/70 border hairline px-1 py-0.5">
          <ThemeToggle />
        </div>
        <img
          src="/images/manor-competa.jpg"
          alt="Cortijo La Viña de las Estrellas en Cómpeta"
          className="w-full h-full object-cover object-center opacity-85"
        />
        <div className="absolute inset-0 bg-gradient-to-t from-[#100f0d] via-[#100f0d]/55 to-transparent" />
      </div>

      {/* Contenido editorial centrado */}
      <div className="flex-1 w-full max-w-md mx-auto px-6 -mt-12 relative z-10 pb-12 flex flex-col justify-between">
        <div className="space-y-8">
          <header className="text-center space-y-2.5">
            <p className="font-mono text-[10px] tracking-[0.28em] uppercase text-[#c49e58]">
              Cómpeta · 31 de diciembre · 00:01
            </p>
            <h1 className="font-serif text-4xl sm:text-5xl font-semibold text-[#efe6d5] leading-[1.05] tracking-tight">
              El Crimen de las Campanadas
            </h1>
            <p className="font-serif italic text-base text-[#a69a86] pt-1 leading-snug">
              Don Aurelio yace sin vida en el Salón. La cancela sigue cerrada y
              uno de los diez invitados es el asesino.
            </p>
          </header>

          <div className="border-t border-[#c49e58]/20 pt-7">
            <form onSubmit={handleSubmit} className="space-y-5">
              <div>
                <label
                  htmlFor="code"
                  className="block font-mono text-[10px] uppercase tracking-[0.22em] text-[#a69a86] mb-2 text-center"
                >
                  Código de expediente o árbitro
                </label>
                <input
                  id="code"
                  type="text"
                  autoComplete="off"
                  autoCapitalize="characters"
                  placeholder="XXXX-00"
                  value={code}
                  onChange={(e) => setCode(e.target.value.toUpperCase())}
                  className="w-full bg-transparent border-b border-[#c49e58]/45 py-3 text-center font-mono text-xl tracking-[0.25em] text-[#efe6d5] placeholder:text-[#474036] focus:outline-none focus:border-[#c49e58] transition"
                />
              </div>

              {error && (
                <p className="text-center text-xs text-[#e07a84] bg-[#7c1d26]/20 border border-[#7c1d26]/50 px-3 py-2.5">
                  {error}
                </p>
              )}

              <button
                type="submit"
                disabled={loading}
                className="w-full py-3.5 px-6 bg-[#c49e58] hover:bg-[#d3ae68] active:scale-[0.99] text-[#100f0d] font-serif font-semibold text-base tracking-wide transition disabled:opacity-50 cursor-pointer"
              >
                {loading ? "Abriendo expediente..." : "Entrar al Cortijo"}
              </button>
            </form>
          </div>
        </div>

        <footer className="pt-10 text-center">
          <p className="font-mono text-[10px] tracking-[0.18em] uppercase text-[#6f6658]">
            Expediente estrictamente confidencial
          </p>
        </footer>
      </div>
    </main>
  );
}
