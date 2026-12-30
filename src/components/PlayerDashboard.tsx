"use client";

import { useState, useEffect, useCallback, useRef } from "react";
import { useRouter } from "next/navigation";
import {
  AlertTriangle,
  BookOpen,
  CheckCircle2,
  ChevronDown,
  ChevronUp,
  Coins,
  Eye,
  EyeOff,
  FileSearch,
  Flame,
  Gavel,
  HelpCircle,
  Lock,
  LogOut,
  RefreshCw,
  ScrollText,
  Skull,
  Sparkles,
  UserCheck,
  X,
} from "lucide-react";
import { getSupabaseBrowser } from "@/lib/supabase-client";
import {
  ACTIONS_REFERENCE,
  MOTIVES,
  SITES,
  SUSPECTS,
  WEAPONS,
} from "@/lib/game-data";
import type {
  GameState,
  MarkStatus,
  NotebookData,
  PlayerData,
} from "@/lib/types";

interface RosterItem {
  id: number;
  role_name: string;
  player_real_name: string;
  is_alive: boolean;
}

type TabId = "expediente" | "pistas" | "libreta" | "acusacion";

function cycleStatus(current: MarkStatus | undefined): MarkStatus {
  if (!current || current === "none") return "discarded";
  if (current === "discarded") return "suspect";
  return "none";
}

export default function PlayerDashboard({ code }: { code: string }) {
  const router = useRouter();
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [error, setError] = useState("");
  const [gameState, setGameState] = useState<GameState | null>(null);
  const [player, setPlayer] = useState<PlayerData | null>(null);
  const [roster, setRoster] = useState<RosterItem[]>([]);
  const [victimCluesCount, setVictimCluesCount] = useState(0);

  const [activeTab, setActiveTab] = useState<TabId>("expediente");
  const [showSecret, setShowSecret] = useState(false);
  const [showKillerBrief, setShowKillerBrief] = useState(false);
  const [showRules, setShowRules] = useState(false);
  const [clueFilter, setClueFilter] = useState<"all" | "owned" | "viewed">("all");

  // Notebook local state + debounced auto-save
  const [notebook, setNotebook] = useState<NotebookData>({});
  const [saveState, setSaveState] = useState<"idle" | "saving" | "saved">("idle");
  const notebookInitRef = useRef(false);
  const saveTimeoutRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  // Accusation form state
  const [accSuspect, setAccSuspect] = useState("");
  const [accWeapon, setAccWeapon] = useState("");
  const [accSite, setAccSite] = useState("");
  const [accMotive, setAccMotive] = useState("");
  const [accSubmitting, setAccSubmitting] = useState(false);
  const [accFeedback, setAccFeedback] = useState("");

  const fetchPlayerState = useCallback(
    async (silent = false) => {
      if (!silent) setLoading(true);
      else setRefreshing(true);

      try {
        const res = await fetch(
          `/api/player/me?code=${encodeURIComponent(code)}`,
          { cache: "no-store" }
        );
        const data = await res.json();
        if (!res.ok) {
          setError(data.error || "No se pudo cargar tu personaje.");
          setLoading(false);
          setRefreshing(false);
          return;
        }

        setGameState(data.gameState);
        setPlayer(data.player);
        setRoster(data.roster || []);
        setVictimCluesCount(data.victimCluesCount || 0);
        setError("");

        if (!notebookInitRef.current) {
          notebookInitRef.current = true;
          setNotebook(data.player.notebook || {});
          if (data.player.accusation) {
            setAccSuspect(data.player.accusation.suspect || "");
            setAccWeapon(data.player.accusation.weapon || "");
            setAccSite(data.player.accusation.site || "");
            setAccMotive(data.player.accusation.motive || "");
          }
        }
      } catch {
        setError("Error de conexión. Pulsa actualizar para reintentar.");
      } finally {
        setLoading(false);
        setRefreshing(false);
      }
    },
    [code]
  );

  useEffect(() => {
    fetchPlayerState(false);
  }, [fetchPlayerState]);

  // Realtime subscription to game_state
  useEffect(() => {
    const supabase = getSupabaseBrowser();
    if (!supabase) return;

    const channel = supabase
      .channel("competa-game-state")
      .on(
        "postgres_changes",
        {
          event: "UPDATE",
          schema: "public",
          table: "game_state",
          filter: "id=eq.1",
        },
        () => {
          fetchPlayerState(true);
        }
      )
      .subscribe();

    return () => {
      supabase.removeChannel(channel);
    };
  }, [fetchPlayerState]);

  function scheduleNotebookSave(nextNotebook: NotebookData) {
    setNotebook(nextNotebook);
    setSaveState("saving");
    if (saveTimeoutRef.current) clearTimeout(saveTimeoutRef.current);

    saveTimeoutRef.current = setTimeout(async () => {
      try {
        const res = await fetch("/api/player/notebook", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ code, notebook: nextNotebook }),
        });
        if (res.ok) {
          setSaveState("saved");
          setTimeout(() => setSaveState("idle"), 1800);
        }
      } catch {
        setSaveState("idle");
      }
    }, 650);
  }

  async function handleToggleAbility() {
    if (!player || !player.is_alive) return;
    setRefreshing(true);
    try {
      const res = await fetch("/api/player/ability", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ code }),
      });
      if (res.ok) {
        await fetchPlayerState(true);
      }
    } finally {
      setRefreshing(false);
    }
  }

  async function handleSubmitAccusation(e: React.FormEvent) {
    e.preventDefault();
    setAccFeedback("");
    if (!accSuspect || !accWeapon || !accSite || !accMotive) {
      setAccFeedback("Debes seleccionar los 4 ejes antes de lacrar la papeleta.");
      return;
    }

    setAccSubmitting(true);
    try {
      const res = await fetch("/api/player/accusation", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          code,
          suspect: accSuspect,
          weapon: accWeapon,
          site: accSite,
          motive: accMotive,
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        setAccFeedback(data.error || "No se pudo enviar la acusación.");
      } else {
        setAccFeedback("¡Papeleta lacrada y entregada a los árbitros!");
        await fetchPlayerState(true);
      }
    } catch {
      setAccFeedback("Error de conexión al enviar tu acusación.");
    } finally {
      setAccSubmitting(false);
    }
  }

  function handleLogout() {
    localStorage.removeItem("competa_role");
    localStorage.removeItem("competa_code");
    router.push("/");
  }

  if (loading) {
    return (
      <div className="min-h-screen flex flex-col items-center justify-center gap-3 text-[#c9a24b]">
        <RefreshCw className="w-7 h-7 animate-spin" />
        <p className="font-serif text-sm tracking-widest uppercase">
          Abriendo expediente...
        </p>
      </div>
    );
  }

  if (error || !player || !gameState) {
    return (
      <div className="min-h-screen flex flex-col items-center justify-center px-5 text-center gap-4">
        <AlertTriangle className="w-10 h-10 text-[#e65c6f]" />
        <p className="text-sm text-[#f3ead8]">{error || "Error desconocido"}</p>
        <button
          onClick={() => router.push("/")}
          className="px-5 py-2.5 rounded-xl bg-[#c9a24b] text-[#14110b] font-serif text-sm font-semibold cursor-pointer"
        >
          Volver al inicio
        </button>
      </div>
    );
  }

  const abilityUsedToday =
    gameState.current_day === 1
      ? player.ability_used_day1
      : player.ability_used_day2;

  const ownedClues = (player.clues || []).filter((c) => c.access_type === "owned");
  const viewedClues = (player.clues || []).filter((c) => c.access_type === "viewed");
  const filteredClues =
    clueFilter === "owned"
      ? ownedClues
      : clueFilter === "viewed"
      ? viewedClues
      : player.clues || [];

  return (
    <div className="min-h-screen pb-28">
      {/* Cabecera fija */}
      <header className="sticky top-0 z-30 bg-[#0d0f16]/95 backdrop-blur-md border-b border-[#c9a24b]/25 px-4 py-3">
        <div className="max-w-xl mx-auto flex items-center justify-between gap-2">
          <div className="min-w-0">
            <div className="flex items-center gap-2">
              <span className="px-2 py-0.5 rounded-md bg-[#c9a24b]/15 border border-[#c9a24b]/35 text-[10px] font-mono uppercase tracking-wider text-[#e2c278]">
                Día {gameState.current_day}
              </span>
              {player.is_alive ? (
                <span className="px-2 py-0.5 rounded-md bg-emerald-950/70 border border-emerald-500/35 text-[10px] uppercase tracking-wider text-emerald-300">
                  Vivo
                </span>
              ) : (
                <span className="px-2 py-0.5 rounded-md bg-[#8b1e2d]/40 border border-[#e65c6f]/50 text-[10px] uppercase tracking-wider text-[#f7b2bc] inline-flex items-center gap-1">
                  <Skull className="w-3 h-3" /> Eliminado
                </span>
              )}
            </div>
            <h1 className="font-serif text-sm sm:text-base text-[#f6eedc] font-semibold truncate mt-1">
              {player.role_name}
            </h1>
          </div>

          <div className="flex items-center gap-2 shrink-0">
            <div className="flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-[#1a1c28] border border-[#c9a24b]/40">
              <Coins className="w-4 h-4 text-[#e2c278]" />
              <span className="font-mono font-bold text-sm text-[#f6eedc]">
                {player.coins}
              </span>
            </div>

            <button
              onClick={() => fetchPlayerState(true)}
              aria-label="Actualizar"
              className="p-2 rounded-xl bg-[#1a1c28] border border-[#c9a24b]/20 text-[#c9a24b] hover:bg-[#232636] cursor-pointer"
            >
              <RefreshCw className={`w-4 h-4 ${refreshing ? "animate-spin" : ""}`} />
            </button>

            <button
              onClick={handleLogout}
              aria-label="Salir"
              className="p-2 rounded-xl bg-[#1a1c28] border border-[#c9a24b]/20 text-[#9c8f77] hover:text-[#f3ead8] cursor-pointer"
            >
              <LogOut className="w-4 h-4" />
            </button>
          </div>
        </div>
      </header>

      <main className="max-w-xl mx-auto px-4 pt-4 space-y-4">
        {/* Banner de anuncio de los árbitros */}
        {gameState.last_announcement && (
          <div className="rounded-xl bg-gradient-to-r from-[#8b1e2d]/30 via-[#2a151d]/80 to-[#181924] border border-[#c12f42]/45 px-4 py-3 text-xs text-[#f6dde1] leading-relaxed">
            <span className="font-serif uppercase tracking-wider text-[10px] text-[#e2c278] block mb-0.5">
              Aviso de la Mansión
            </span>
            {gameState.last_announcement}
          </div>
        )}

        {/* Aviso si el jugador ha sido eliminado */}
        {!player.is_alive && (
          <div className="rounded-xl bg-[#3a0d16]/70 border border-[#e65c6f]/50 p-4 text-xs text-[#fbd3d9] space-y-1">
            <div className="flex items-center gap-2 font-serif text-sm text-[#ff8f9f] font-semibold">
              <Skull className="w-4 h-4" />
              Has sido asesinado/a en la casa rural
            </div>
            <p className="leading-relaxed">
              Tus pistas han pasado al <strong>Expediente de Víctima</strong>.
              Recuerda la regla de fantasmas: no puedes comerciar, votar ni dar
              pistas o ayudar a ningún jugador vivo.
            </p>
          </div>
        )}

        {/* ============================================================ */}
        {/* TAB 1: EXPEDIENTE (MI PERSONAJE) */}
        {/* ============================================================ */}
        {activeTab === "expediente" && (
          <div className="space-y-4">
            {/* Tarjeta de identidad */}
            <section className="dossier-card rounded-2xl p-5 space-y-3">
              <div className="flex items-start justify-between gap-2">
                <div>
                  <p className="text-[10px] font-mono uppercase tracking-[0.2em] text-[#c9a24b]">
                    Expediente · {player.code}
                  </p>
                  <h2 className="font-serif text-xl text-[#f6eedc] font-bold mt-0.5">
                    {player.role_name}
                  </h2>
                  {player.player_real_name && (
                    <p className="text-xs text-[#9c8f77] mt-0.5">
                      Interpretado por: {player.player_real_name}
                    </p>
                  )}
                </div>
              </div>

              <p className="text-xs text-[#d2c5ae] italic leading-relaxed border-l-2 border-[#c9a24b]/50 pl-3">
                «{player.tone}»
              </p>

              <div className="flex flex-wrap gap-2 pt-1">
                <span className="text-[11px] px-2.5 py-1 rounded-lg bg-[#0f1119] border border-[#c9a24b]/25 text-[#d9b86c]">
                  Móviles posibles: <strong>{player.possible_motives}</strong>
                </span>
              </div>
            </section>

            {/* Tarjeta secreta del ASESINO (solo visible para el Asesino, oculta tras toque) */}
            {player.is_killer && player.killer_brief && (
              <section className="rounded-2xl bg-gradient-to-b from-[#4a0e1a]/90 to-[#240910]/95 border border-[#e65c6f]/55 p-4 space-y-3 shadow-lg shadow-[#8b1e2d]/30">
                <button
                  onClick={() => setShowKillerBrief((v) => !v)}
                  className="w-full flex items-center justify-between text-left cursor-pointer"
                >
                  <div className="flex items-center gap-2.5">
                    <div className="wax-seal w-8 h-8 rounded-full flex items-center justify-center">
                      <Flame className="w-4 h-4 text-[#f6eedc]" />
                    </div>
                    <div>
                      <p className="font-serif text-sm font-bold text-[#ffb5c0] tracking-wide">
                        SOBRE LACRADO · CONFIDENCIAL
                      </p>
                      <p className="text-[11px] text-[#e598a4]">
                        {showKillerBrief
                          ? "Toca para volver a ocultar"
                          : "Toca solo si nadie mira tu pantalla"}
                      </p>
                    </div>
                  </div>
                  {showKillerBrief ? (
                    <EyeOff className="w-4 h-4 text-[#ffb5c0]" />
                  ) : (
                    <Eye className="w-4 h-4 text-[#ffb5c0]" />
                  )}
                </button>

                {showKillerBrief && (
                  <p className="text-xs text-[#fde2e6] leading-relaxed bg-[#1a060b]/70 rounded-xl p-3.5 border border-[#e65c6f]/30">
                    {player.killer_brief}
                  </p>
                )}
              </section>
            )}

            {/* Habilidad especial */}
            <section className="dossier-card rounded-2xl p-5 space-y-3">
              <div className="flex items-center justify-between gap-2">
                <div className="flex items-center gap-2">
                  <Sparkles className="w-4 h-4 text-[#e2c278]" />
                  <h3 className="font-serif text-sm uppercase tracking-wider text-[#e2c278]">
                    Habilidad (1/día)
                  </h3>
                </div>
                <span
                  className={`text-[10px] font-mono uppercase px-2 py-0.5 rounded-md border ${
                    abilityUsedToday
                      ? "bg-[#262228] border-[#6b6257]/40 text-[#9c8f77]"
                      : "bg-emerald-950/70 border-emerald-500/40 text-emerald-300"
                  }`}
                >
                  {abilityUsedToday
                    ? `Usada Día ${gameState.current_day}`
                    : `Disponible Día ${gameState.current_day}`}
                </span>
              </div>

              <div>
                <p className="font-serif text-base font-semibold text-[#f6eedc]">
                  {player.ability_name}
                </p>
                <p className="text-xs text-[#c7baa3] mt-1 leading-relaxed">
                  {player.ability_desc}
                </p>
              </div>

              {player.is_alive && (
                <button
                  onClick={handleToggleAbility}
                  className={`w-full py-2.5 px-4 rounded-xl text-xs font-medium border transition cursor-pointer ${
                    abilityUsedToday
                      ? "bg-[#141620] border-[#c9a24b]/25 text-[#b5a78c] hover:text-[#f6eedc]"
                      : "bg-[#c9a24b]/15 border-[#c9a24b]/50 text-[#f3dfb0] hover:bg-[#c9a24b]/25"
                  }`}
                >
                  {abilityUsedToday
                    ? "Desmarcar (la marqué por error)"
                    : `Marcar habilidad como usada (Día ${gameState.current_day})`}
                </button>
              )}
            </section>

            {/* Tus 2 Coartadas */}
            <section className="dossier-card rounded-2xl p-5 space-y-3">
              <h3 className="font-serif text-sm uppercase tracking-wider text-[#e2c278]">
                Tus 2 Coartadas
              </h3>
              <ul className="space-y-2.5">
                {(player.alibis || []).map((alibi, idx) => (
                  <li
                    key={idx}
                    className="flex items-start gap-2.5 text-xs text-[#e7dcc7] leading-relaxed bg-[#0f1119] rounded-xl p-3 border border-[#c9a24b]/15"
                  >
                    <span className="font-mono text-[11px] text-[#c9a24b] font-bold shrink-0">
                      0{idx + 1}
                    </span>
                    <span>{alibi}</span>
                  </li>
                ))}
              </ul>
            </section>

            {/* Tu Secreto Personal (oculto tras toque) */}
            <section className="dossier-card rounded-2xl p-5 space-y-3">
              <button
                onClick={() => setShowSecret((v) => !v)}
                className="w-full flex items-center justify-between text-left cursor-pointer"
              >
                <div>
                  <h3 className="font-serif text-sm uppercase tracking-wider text-[#e2c278]">
                    Tu Secreto Personal
                  </h3>
                  <p className="text-[11px] text-[#9c8f77] mt-0.5">
                    Si alguien lo descubre ante un árbitro, te roba 1 pista
                  </p>
                </div>
                {showSecret ? (
                  <EyeOff className="w-4 h-4 text-[#c9a24b]" />
                ) : (
                  <Eye className="w-4 h-4 text-[#c9a24b]" />
                )}
              </button>

              {showSecret ? (
                <p className="text-xs text-[#f3ead8] leading-relaxed bg-[#0f1119] rounded-xl p-3.5 border border-[#c9a24b]/25">
                  {player.secret}
                </p>
              ) : (
                <div className="text-[11px] text-[#80745f] italic bg-[#0f1119]/70 rounded-xl px-3.5 py-2.5 border border-dashed border-[#c9a24b]/20">
                  Oculto para evitar miradas indiscretas. Toca arriba para leerlo.
                </div>
              )}
            </section>

            {/* Estado de los 10 invitados */}
            <section className="dossier-card rounded-2xl p-5 space-y-3">
              <h3 className="font-serif text-sm uppercase tracking-wider text-[#e2c278]">
                Invitados en la Casa Rural
              </h3>
              <div className="grid grid-cols-1 gap-1.5">
                {roster.map((r) => (
                  <div
                    key={r.id}
                    className={`flex items-center justify-between px-3 py-2 rounded-xl text-xs border ${
                      r.is_alive
                        ? "bg-[#0f1119] border-[#c9a24b]/15 text-[#e7dcc7]"
                        : "bg-[#2a0e16]/50 border-[#e65c6f]/35 text-[#d99aa4] line-through"
                    }`}
                  >
                    <span className="truncate pr-2">
                      {r.role_name}
                      {r.player_real_name ? ` (${r.player_real_name})` : ""}
                    </span>
                    {r.is_alive ? (
                      <span className="text-[10px] text-emerald-400 shrink-0">
                        Vivo
                      </span>
                    ) : (
                      <span className="text-[10px] text-[#ff8f9f] shrink-0 inline-flex items-center gap-1 no-underline">
                        <Skull className="w-3 h-3" /> Víctima
                      </span>
                    )}
                  </div>
                ))}
              </div>
            </section>

            {/* Referencia rápida de costes */}
            <section className="dossier-card rounded-2xl p-4">
              <button
                onClick={() => setShowRules((v) => !v)}
                className="w-full flex items-center justify-between text-left cursor-pointer"
              >
                <div className="flex items-center gap-2">
                  <HelpCircle className="w-4 h-4 text-[#c9a24b]" />
                  <span className="font-serif text-sm text-[#e2c278]">
                    Tabla de Acciones y Reglas Rápidas
                  </span>
                </div>
                {showRules ? (
                  <ChevronUp className="w-4 h-4 text-[#c9a24b]" />
                ) : (
                  <ChevronDown className="w-4 h-4 text-[#c9a24b]" />
                )}
              </button>

              {showRules && (
                <div className="mt-3 space-y-2 pt-3 border-t border-[#c9a24b]/15">
                  {ACTIONS_REFERENCE.map((a) => (
                    <div
                      key={a.name}
                      className="rounded-xl bg-[#0f1119] p-2.5 border border-[#c9a24b]/15"
                    >
                      <div className="flex items-center justify-between gap-2">
                        <span className="text-xs font-semibold text-[#f3ead8]">
                          {a.name}
                        </span>
                        <span className="text-[10px] font-mono px-2 py-0.5 rounded bg-[#c9a24b]/15 text-[#e2c278] shrink-0">
                          {a.cost}
                        </span>
                      </div>
                      <p className="text-[11px] text-[#a99c84] mt-1 leading-relaxed">
                        {a.desc}
                      </p>
                    </div>
                  ))}
                </div>
              )}
            </section>
          </div>
        )}

        {/* ============================================================ */}
        {/* TAB 2: PISTAS */}
        {/* ============================================================ */}
        {activeTab === "pistas" && (
          <div className="space-y-4">
            <div className="flex items-center justify-between gap-2">
              <div className="flex gap-1.5 bg-[#13151f] p-1 rounded-xl border border-[#c9a24b]/20">
                {(
                  [
                    { id: "all", label: `Todas (${(player.clues || []).length})` },
                    { id: "owned", label: `En mano (${ownedClues.length})` },
                    { id: "viewed", label: `Vistas (${viewedClues.length})` },
                  ] as const
                ).map((f) => (
                  <button
                    key={f.id}
                    onClick={() => setClueFilter(f.id)}
                    className={`px-3 py-1.5 rounded-lg text-[11px] font-medium transition cursor-pointer ${
                      clueFilter === f.id
                        ? "bg-[#c9a24b] text-[#14110b]"
                        : "text-[#b5a78c] hover:text-[#f6eedc]"
                    }`}
                  >
                    {f.label}
                  </button>
                ))}
              </div>
            </div>

            {victimCluesCount > 0 && (
              <div className="rounded-xl bg-[#2a111a]/70 border border-[#c12f42]/40 px-3.5 py-2.5 text-xs text-[#f5cbd2] flex items-center gap-2">
                <Skull className="w-4 h-4 text-[#ff8f9f] shrink-0" />
                <span>
                  Hay <strong>{victimCluesCount}</strong> pista(s) en el{" "}
                  <strong>Expediente de Víctima</strong> (1 ficha en ventanilla).
                </span>
              </div>
            )}

            {filteredClues.length === 0 ? (
              <div className="dossier-card rounded-2xl p-8 text-center text-xs text-[#9c8f77]">
                No tienes pistas en esta vista todavía. Acude a ventanilla con tus
                fichas para investigar.
              </div>
            ) : (
              <div className="space-y-3">
                {filteredClues.map((clue) => (
                  <article
                    key={clue.id}
                    className="dossier-card rounded-2xl p-4 space-y-2.5"
                  >
                    <div className="flex items-center justify-between gap-2">
                      <div className="flex items-center gap-2">
                        <span className="font-mono text-xs font-bold px-2 py-0.5 rounded bg-[#0c0e14] border border-[#c9a24b]/40 text-[#e2c278]">
                          {clue.id}
                        </span>
                        <span className="text-[11px] uppercase tracking-wider text-[#b5a78c]">
                          {clue.category}
                        </span>
                      </div>

                      {clue.access_type === "owned" ? (
                        <span className="text-[10px] font-mono uppercase px-2 py-0.5 rounded-md bg-emerald-950/70 border border-emerald-500/40 text-emerald-300">
                          En mano
                        </span>
                      ) : (
                        <span className="text-[10px] font-mono uppercase px-2 py-0.5 rounded-md bg-[#232536] border border-[#c9a24b]/25 text-[#c9a24b]">
                          Solo vista
                        </span>
                      )}
                    </div>

                    <p className="text-sm text-[#f3ead8] leading-relaxed">
                      {clue.text}
                    </p>
                  </article>
                ))}
              </div>
            )}
          </div>
        )}

        {/* ============================================================ */}
        {/* TAB 3: LIBRETA DEL INVESTIGADOR */}
        {/* ============================================================ */}
        {activeTab === "libreta" && (
          <div className="space-y-4">
            <div className="flex items-center justify-between px-1">
              <p className="text-[11px] text-[#b5a78c]">
                Toca cada casilla: <span className="text-[#f3ead8]">Normal</span>{" "}
                → <span className="text-[#e65c6f]">✕ Descartado</span> →{" "}
                <span className="text-[#e2c278]">★ Sospechoso</span>
              </p>
              <span className="text-[11px] font-mono text-[#c9a24b] shrink-0">
                {saveState === "saving"
                  ? "Guardando..."
                  : saveState === "saved"
                  ? "Guardado ✓"
                  : ""}
              </span>
            </div>

            {/* 1. Sospechosos */}
            <section className="dossier-card rounded-2xl p-4 space-y-2.5">
              <h3 className="font-serif text-sm uppercase tracking-wider text-[#e2c278]">
                1. Sospechosos (10)
              </h3>
              <div className="space-y-2">
                {SUSPECTS.map((s) => {
                  const status = notebook.suspects?.[s.name] || "none";
                  const note = notebook.suspectNotes?.[s.name] || "";
                  return (
                    <div
                      key={s.name}
                      className={`rounded-xl border p-2.5 transition ${
                        status === "discarded"
                          ? "bg-[#121015]/60 border-[#574c4c]/30 opacity-60"
                          : status === "suspect"
                          ? "bg-[#2a2214]/80 border-[#e2c278]/70"
                          : "bg-[#0f1119] border-[#c9a24b]/20"
                      }`}
                    >
                      <button
                        type="button"
                        onClick={() =>
                          scheduleNotebookSave({
                            ...notebook,
                            suspects: {
                              ...(notebook.suspects || {}),
                              [s.name]: cycleStatus(status),
                            },
                          })
                        }
                        className="w-full flex items-center justify-between gap-2 text-left cursor-pointer"
                      >
                        <div>
                          <p
                            className={`text-xs font-medium ${
                              status === "discarded"
                                ? "line-through text-[#9c8f77]"
                                : status === "suspect"
                                ? "text-[#f7df9d] font-semibold"
                                : "text-[#f3ead8]"
                            }`}
                          >
                            {s.name}
                          </p>
                          <p className="text-[10px] text-[#8d816b]">{s.motives}</p>
                        </div>
                        <span className="font-mono text-xs shrink-0 px-2 py-0.5 rounded bg-[#181a24]">
                          {status === "discarded"
                            ? "✕"
                            : status === "suspect"
                            ? "★"
                            : "·"}
                        </span>
                      </button>

                      <input
                        type="text"
                        placeholder="Nota rápida (coartada, pistas...)"
                        value={note}
                        onChange={(e) =>
                          scheduleNotebookSave({
                            ...notebook,
                            suspectNotes: {
                              ...(notebook.suspectNotes || {}),
                              [s.name]: e.target.value,
                            },
                          })
                        }
                        className="mt-2 w-full bg-[#090b10] border border-[#c9a24b]/15 rounded-lg px-2.5 py-1.5 text-[11px] text-[#e7dcc7] placeholder:text-[#585146] focus:outline-none focus:border-[#c9a24b]/50"
                      />
                    </div>
                  );
                })}
              </div>
            </section>

            {/* 2. Armas */}
            <section className="dossier-card rounded-2xl p-4 space-y-2.5">
              <h3 className="font-serif text-sm uppercase tracking-wider text-[#e2c278]">
                2. Posibles Armas (6)
              </h3>
              <div className="grid grid-cols-1 gap-2">
                {WEAPONS.map((w) => {
                  const status = notebook.weapons?.[w.name] || "none";
                  return (
                    <button
                      key={w.name}
                      type="button"
                      onClick={() =>
                        scheduleNotebookSave({
                          ...notebook,
                          weapons: {
                            ...(notebook.weapons || {}),
                            [w.name]: cycleStatus(status),
                          },
                        })
                      }
                      className={`flex items-center justify-between gap-2 rounded-xl border px-3 py-2.5 text-left transition cursor-pointer ${
                        status === "discarded"
                          ? "bg-[#121015]/60 border-[#574c4c]/30 opacity-60"
                          : status === "suspect"
                          ? "bg-[#2a2214]/80 border-[#e2c278]/70"
                          : "bg-[#0f1119] border-[#c9a24b]/20"
                      }`}
                    >
                      <div>
                        <p
                          className={`text-xs ${
                            status === "discarded"
                              ? "line-through text-[#9c8f77]"
                              : status === "suspect"
                              ? "text-[#f7df9d] font-semibold"
                              : "text-[#f3ead8]"
                          }`}
                        >
                          {w.name}
                        </p>
                        <p className="text-[10px] text-[#8d816b]">{w.type}</p>
                      </div>
                      <span className="font-mono text-xs px-2 py-0.5 rounded bg-[#181a24]">
                        {status === "discarded"
                          ? "✕"
                          : status === "suspect"
                          ? "★"
                          : "·"}
                      </span>
                    </button>
                  );
                })}
              </div>
            </section>

            {/* 3. Sitios */}
            <section className="dossier-card rounded-2xl p-4 space-y-2.5">
              <h3 className="font-serif text-sm uppercase tracking-wider text-[#e2c278]">
                3. Posibles Sitios (6)
              </h3>
              <div className="grid grid-cols-2 gap-2">
                {SITES.map((site) => {
                  const status = notebook.sites?.[site] || "none";
                  return (
                    <button
                      key={site}
                      type="button"
                      onClick={() =>
                        scheduleNotebookSave({
                          ...notebook,
                          sites: {
                            ...(notebook.sites || {}),
                            [site]: cycleStatus(status),
                          },
                        })
                      }
                      className={`flex items-center justify-between gap-1 rounded-xl border px-3 py-2.5 text-left transition cursor-pointer ${
                        status === "discarded"
                          ? "bg-[#121015]/60 border-[#574c4c]/30 opacity-60"
                          : status === "suspect"
                          ? "bg-[#2a2214]/80 border-[#e2c278]/70"
                          : "bg-[#0f1119] border-[#c9a24b]/20"
                      }`}
                    >
                      <span
                        className={`text-xs truncate ${
                          status === "discarded"
                            ? "line-through text-[#9c8f77]"
                            : status === "suspect"
                            ? "text-[#f7df9d] font-semibold"
                            : "text-[#f3ead8]"
                        }`}
                      >
                        {site}
                      </span>
                      <span className="font-mono text-xs shrink-0">
                        {status === "discarded"
                          ? "✕"
                          : status === "suspect"
                          ? "★"
                          : "·"}
                      </span>
                    </button>
                  );
                })}
              </div>
            </section>

            {/* 4. Móviles */}
            <section className="dossier-card rounded-2xl p-4 space-y-2.5">
              <h3 className="font-serif text-sm uppercase tracking-wider text-[#e2c278]">
                4. Posibles Móviles (6)
              </h3>
              <div className="grid grid-cols-2 gap-2">
                {MOTIVES.map((motive) => {
                  const status = notebook.motives?.[motive] || "none";
                  return (
                    <button
                      key={motive}
                      type="button"
                      onClick={() =>
                        scheduleNotebookSave({
                          ...notebook,
                          motives: {
                            ...(notebook.motives || {}),
                            [motive]: cycleStatus(status),
                          },
                        })
                      }
                      className={`flex items-center justify-between gap-1 rounded-xl border px-3 py-2.5 text-left transition cursor-pointer ${
                        status === "discarded"
                          ? "bg-[#121015]/60 border-[#574c4c]/30 opacity-60"
                          : status === "suspect"
                          ? "bg-[#2a2214]/80 border-[#e2c278]/70"
                          : "bg-[#0f1119] border-[#c9a24b]/20"
                      }`}
                    >
                      <span
                        className={`text-xs truncate ${
                          status === "discarded"
                            ? "line-through text-[#9c8f77]"
                            : status === "suspect"
                            ? "text-[#f7df9d] font-semibold"
                            : "text-[#f3ead8]"
                        }`}
                      >
                        {motive}
                      </span>
                      <span className="font-mono text-xs shrink-0">
                        {status === "discarded"
                          ? "✕"
                          : status === "suspect"
                          ? "★"
                          : "·"}
                      </span>
                    </button>
                  );
                })}
              </div>
            </section>

            {/* 5. Notas libres y secretos */}
            <section className="dossier-card rounded-2xl p-4 space-y-2.5">
              <h3 className="font-serif text-sm uppercase tracking-wider text-[#e2c278]">
                5. Notas y Secretos Ajenos
              </h3>
              <textarea
                rows={4}
                placeholder="Apunta aquí secretos que descubras de otros invitados, sospechas o intercambios..."
                value={notebook.generalNotes || ""}
                onChange={(e) =>
                  scheduleNotebookSave({
                    ...notebook,
                    generalNotes: e.target.value,
                  })
                }
                className="w-full rounded-xl bg-[#0f1119] border border-[#c9a24b]/20 p-3 text-xs text-[#f3ead8] placeholder:text-[#5c5448] focus:outline-none focus:border-[#c9a24b]/55"
              />
            </section>
          </div>
        )}

        {/* ============================================================ */}
        {/* TAB 4: ACUSACIÓN FINAL */}
        {/* ============================================================ */}
        {activeTab === "acusacion" && (
          <div className="space-y-4">
            {/* Marcadores de desempate */}
            <section className="dossier-card rounded-2xl p-4">
              <h3 className="font-serif text-xs uppercase tracking-wider text-[#e2c278] mb-3">
                Tus Puntos de Desempate
              </h3>
              <div className="grid grid-cols-3 gap-2 text-center">
                <div className="rounded-xl bg-[#0f1119] border border-[#c9a24b]/20 p-3">
                  <p className="font-mono text-xl font-bold text-[#e2c278]">
                    {player.validated_secrets}
                  </p>
                  <p className="text-[10px] text-[#9c8f77] mt-0.5">
                    1º Secretos
                  </p>
                </div>
                <div className="rounded-xl bg-[#0f1119] border border-[#c9a24b]/20 p-3">
                  <p className="font-mono text-xl font-bold text-[#e2c278]">
                    {ownedClues.length}
                  </p>
                  <p className="text-[10px] text-[#9c8f77] mt-0.5">
                    2º En mano
                  </p>
                </div>
                <div className="rounded-xl bg-[#0f1119] border border-[#c9a24b]/20 p-3">
                  <p className="font-mono text-xl font-bold text-[#e2c278]">
                    {player.coins}
                  </p>
                  <p className="text-[10px] text-[#9c8f77] mt-0.5">
                    3º Fichas
                  </p>
                </div>
              </div>
            </section>

            {/* Papeleta */}
            <section className="dossier-card rounded-2xl p-5 space-y-4">
              <div className="flex items-center gap-2.5">
                <div className="wax-seal w-9 h-9 rounded-full flex items-center justify-center shrink-0">
                  <Gavel className="w-4 h-4 text-[#f6eedc]" />
                </div>
                <div>
                  <h2 className="font-serif text-base text-[#f6eedc] font-bold">
                    Papeleta de Acusación Final
                  </h2>
                  <p className="text-[11px] text-[#9c8f77]">
                    Debes acertar los 4 ejes exactos para optar a la victoria.
                  </p>
                </div>
              </div>

              {!player.is_alive ? (
                <div className="rounded-xl bg-[#2a0e16]/60 border border-[#e65c6f]/40 p-4 text-xs text-[#f5cbd2] flex items-center gap-2.5">
                  <Skull className="w-4 h-4 shrink-0 text-[#ff8f9f]" />
                  <span>Los invitados eliminados no pueden emitir acusación final.</span>
                </div>
              ) : !gameState.voting_open ? (
                <div className="rounded-xl bg-[#0f1119] border border-[#c9a24b]/25 p-5 text-center space-y-2">
                  <Lock className="w-6 h-6 text-[#c9a24b] mx-auto" />
                  <p className="font-serif text-sm text-[#e2c278]">
                    Votación todavía cerrada
                  </p>
                  <p className="text-xs text-[#9c8f77]">
                    Los árbitros abrirán la urna virtual la última noche.
                    Mientras tanto, sigue afinando tu libreta.
                  </p>
                </div>
              ) : (
                <form onSubmit={handleSubmitAccusation} className="space-y-3.5">
                  {player.accusation && (
                    <div className="rounded-xl bg-emerald-950/50 border border-emerald-500/40 p-3 text-xs text-emerald-200 flex items-center gap-2">
                      <CheckCircle2 className="w-4 h-4 shrink-0 text-emerald-400" />
                      <span>
                        Ya entregaste tu papeleta. Puedes modificarla mientras
                        la votación siga abierta.
                      </span>
                    </div>
                  )}

                  <div>
                    <label className="block text-[11px] uppercase tracking-wider text-[#c9a24b] mb-1">
                      1. Asesino/a
                    </label>
                    <select
                      value={accSuspect}
                      onChange={(e) => setAccSuspect(e.target.value)}
                      className="w-full rounded-xl bg-[#0e1017] border border-[#c9a24b]/30 px-3 py-2.5 text-xs text-[#f6eedc] focus:outline-none focus:border-[#e2c278]"
                    >
                      <option value="">Selecciona un oficio...</option>
                      {SUSPECTS.map((s) => (
                        <option key={s.name} value={s.name}>
                          {s.name}
                        </option>
                      ))}
                    </select>
                  </div>

                  <div>
                    <label className="block text-[11px] uppercase tracking-wider text-[#c9a24b] mb-1">
                      2. Arma del Crimen
                    </label>
                    <select
                      value={accWeapon}
                      onChange={(e) => setAccWeapon(e.target.value)}
                      className="w-full rounded-xl bg-[#0e1017] border border-[#c9a24b]/30 px-3 py-2.5 text-xs text-[#f6eedc] focus:outline-none focus:border-[#e2c278]"
                    >
                      <option value="">Selecciona un arma...</option>
                      {WEAPONS.map((w) => (
                        <option key={w.name} value={w.name}>
                          {w.name} ({w.type})
                        </option>
                      ))}
                    </select>
                  </div>

                  <div>
                    <label className="block text-[11px] uppercase tracking-wider text-[#c9a24b] mb-1">
                      3. Sitio del Crimen
                    </label>
                    <select
                      value={accSite}
                      onChange={(e) => setAccSite(e.target.value)}
                      className="w-full rounded-xl bg-[#0e1017] border border-[#c9a24b]/30 px-3 py-2.5 text-xs text-[#f6eedc] focus:outline-none focus:border-[#e2c278]"
                    >
                      <option value="">Selecciona una estancia...</option>
                      {SITES.map((s) => (
                        <option key={s} value={s}>
                          {s}
                        </option>
                      ))}
                    </select>
                  </div>

                  <div>
                    <label className="block text-[11px] uppercase tracking-wider text-[#c9a24b] mb-1">
                      4. Móvil
                    </label>
                    <select
                      value={accMotive}
                      onChange={(e) => setAccMotive(e.target.value)}
                      className="w-full rounded-xl bg-[#0e1017] border border-[#c9a24b]/30 px-3 py-2.5 text-xs text-[#f6eedc] focus:outline-none focus:border-[#e2c278]"
                    >
                      <option value="">Selecciona un móvil...</option>
                      {MOTIVES.map((m) => (
                        <option key={m} value={m}>
                          {m}
                        </option>
                      ))}
                    </select>
                  </div>

                  {accFeedback && (
                    <p className="text-xs text-[#f3dfb0] bg-[#1c1a14] border border-[#c9a24b]/35 rounded-xl px-3 py-2">
                      {accFeedback}
                    </p>
                  )}

                  <button
                    type="submit"
                    disabled={accSubmitting}
                    className="w-full py-3 rounded-xl font-serif font-semibold uppercase tracking-wider text-xs text-[#14110b] bg-gradient-to-r from-[#c9a24b] via-[#e2c278] to-[#c9a24b] hover:brightness-110 transition disabled:opacity-50 cursor-pointer"
                  >
                    {accSubmitting
                      ? "Lacrando papeleta..."
                      : "Entregar Papeleta Final"}
                  </button>
                </form>
              )}
            </section>
          </div>
        )}
      </main>

      {/* Barra de navegación inferior móvil */}
      <nav className="fixed bottom-0 inset-x-0 z-30 bg-[#0d0f16]/95 backdrop-blur-md border-t border-[#c9a24b]/25 px-2 pt-2 safe-bottom">
        <div className="max-w-xl mx-auto grid grid-cols-4 gap-1">
          {(
            [
              { id: "expediente", label: "Expediente", icon: UserCheck },
              {
                id: "pistas",
                label: `Pistas (${(player.clues || []).length})`,
                icon: ScrollText,
              },
              { id: "libreta", label: "Libreta", icon: BookOpen },
              { id: "acusacion", label: "Acusar", icon: Gavel },
            ] as const
          ).map((item) => {
            const Icon = item.icon;
            const active = activeTab === item.id;
            return (
              <button
                key={item.id}
                onClick={() => setActiveTab(item.id)}
                className={`flex flex-col items-center justify-center py-1.5 px-1 rounded-xl transition cursor-pointer ${
                  active
                    ? "bg-[#c9a24b]/15 text-[#e2c278]"
                    : "text-[#8d816b] hover:text-[#d2c5ae]"
                }`}
              >
                <Icon className="w-4 h-4" />
                <span className="text-[10px] mt-1 font-medium truncate">
                  {item.label}
                </span>
              </button>
            );
          })}
        </div>
      </nav>
    </div>
  );
}
