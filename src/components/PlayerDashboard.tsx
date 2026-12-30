"use client";

import { useState, useEffect, useCallback, useRef } from "react";
import { useRouter } from "next/navigation";
import {
  BookOpen,
  ChevronDown,
  ChevronUp,
  Eye,
  EyeOff,
  FileText,
  Gavel,
  LogOut,
  RefreshCw,
  ScrollText,
  User,
} from "lucide-react";
import { getSupabaseBrowser } from "@/lib/supabase-client";
import {
  ACTIONS_REFERENCE,
  MOTIVES,
  SITES,
  SUSPECTS,
  WEAPONS,
} from "@/lib/game-data";
import { STORY_CASE } from "@/lib/story-data";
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

type TabId = "caso" | "ficha" | "pistas" | "libreta" | "acusar";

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

  const [activeTab, setActiveTab] = useState<TabId>("ficha");
  const [showSecret, setShowSecret] = useState(false);
  const [showKillerBrief, setShowKillerBrief] = useState(false);
  const [showRules, setShowRules] = useState(false);
  const [clueFilter, setClueFilter] = useState<"all" | "owned" | "viewed">("all");

  const [notebook, setNotebook] = useState<NotebookData>({});
  const [saveState, setSaveState] = useState<"idle" | "saving" | "saved">("idle");
  const notebookInitRef = useRef(false);
  const saveTimeoutRef = useRef<ReturnType<typeof setTimeout> | null>(null);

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
          setError(data.error || "No se pudo cargar tu expediente.");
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
          setTimeout(() => setSaveState("idle"), 1600);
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
      if (res.ok) await fetchPlayerState(true);
    } finally {
      setRefreshing(false);
    }
  }

  async function handleSubmitAccusation(e: React.FormEvent) {
    e.preventDefault();
    setAccFeedback("");
    if (!accSuspect || !accWeapon || !accSite || !accMotive) {
      setAccFeedback("Selecciona los 4 ejes antes de lacrar la papeleta.");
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
        setAccFeedback(data.error || "No se pudo entregar la papeleta.");
      } else {
        setAccFeedback("Papeleta lacrada y entregada a los árbitros.");
        await fetchPlayerState(true);
      }
    } catch {
      setAccFeedback("Error de conexión al entregar tu acusación.");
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
      <div className="min-h-screen flex flex-col items-center justify-center gap-3 text-[#a69a86]">
        <RefreshCw className="w-5 h-5 animate-spin text-[#c49e58]" />
        <p className="font-serif italic text-base">Abriendo expediente...</p>
      </div>
    );
  }

  if (error || !player || !gameState) {
    return (
      <div className="min-h-screen flex flex-col items-center justify-center px-6 text-center gap-4">
        <p className="font-serif text-lg text-[#efe6d5]">
          {error || "No se pudo cargar el expediente."}
        </p>
        <button
          onClick={() => router.push("/")}
          className="px-5 py-2.5 bg-[#c49e58] text-[#100f0d] font-serif font-semibold text-sm cursor-pointer"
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
    <div className="min-h-screen bg-[#100f0d] text-[#efe6d5] pb-24">
      {/* Cabecera minimalista */}
      <header className="sticky top-0 z-30 bg-[#100f0d]/95 backdrop-blur-md border-b hairline px-4 py-3">
        <div className="max-w-lg mx-auto flex items-center justify-between gap-3">
          <div className="min-w-0">
            <div className="flex items-center gap-2 font-mono text-[10px] uppercase tracking-[0.18em]">
              <span className="text-[#c49e58]">Día {gameState.current_day}</span>
              <span className="text-[#474036]">·</span>
              <span
                className={
                  player.is_alive ? "text-[#a69a86]" : "text-[#d96b75]"
                }
              >
                {player.is_alive ? "En juego" : "Eliminado"}
              </span>
            </div>
            <p className="font-serif text-lg font-semibold text-[#efe6d5] truncate leading-tight mt-0.5">
              {player.role_name}
            </p>
          </div>

          <div className="flex items-center gap-3 shrink-0">
            <div className="text-right pr-2 border-r hairline">
              <p className="font-mono text-[9px] uppercase tracking-[0.18em] text-[#a69a86]">
                Fichas
              </p>
              <p className="font-mono text-base font-semibold text-[#c49e58] leading-none mt-0.5">
                {player.coins}
              </p>
            </div>

            <button
              onClick={() => fetchPlayerState(true)}
              aria-label="Actualizar"
              className="p-1.5 text-[#a69a86] hover:text-[#efe6d5] cursor-pointer"
            >
              <RefreshCw
                className={`w-4 h-4 ${refreshing ? "animate-spin text-[#c49e58]" : ""}`}
              />
            </button>
            <button
              onClick={handleLogout}
              aria-label="Salir"
              className="p-1.5 text-[#6f6658] hover:text-[#efe6d5] cursor-pointer"
            >
              <LogOut className="w-4 h-4" />
            </button>
          </div>
        </div>
      </header>

      <main className="max-w-lg mx-auto px-5 pt-5 space-y-6">
        {/* Aviso editorial de la mansión */}
        {gameState.last_announcement && (
          <div className="border-l-2 border-[#8f2430] pl-3.5 py-1">
            <p className="font-mono text-[9px] uppercase tracking-[0.22em] text-[#c49e58]">
              Último aviso
            </p>
            <p className="text-xs text-[#d9cebc] mt-1 leading-relaxed">
              {gameState.last_announcement}
            </p>
          </div>
        )}

        {/* Aviso si el jugador está eliminado */}
        {!player.is_alive && (
          <div className="bg-[#7c1d26]/20 border border-[#7c1d26]/60 px-4 py-3.5 space-y-1">
            <p className="font-serif text-base font-semibold text-[#e68a93]">
              Has sido asesinado/a en el cortijo
            </p>
            <p className="text-xs text-[#d9cebc] leading-relaxed">
              Tus pistas han pasado al Expediente de Víctima. Regla de fantasmas:
              no puedes comerciar, votar ni dar pistas a ningún invitado vivo.
            </p>
          </div>
        )}

        {/* ============================================================ */}
        {/* TAB 1: EL CASO (HISTORIA, CRONOLOGÍA, ESTANCIAS Y RETRATOS) */}
        {/* ============================================================ */}
        {activeTab === "caso" && (
          <article className="space-y-8 pb-4">
            {/* Cabecera ilustrada */}
            <div className="-mx-5 relative h-44 overflow-hidden border-y hairline">
              <img
                src="/images/manor-competa.jpg"
                alt={STORY_CASE.manorName}
                className="w-full h-full object-cover opacity-85"
              />
              <div className="absolute inset-0 bg-gradient-to-t from-[#100f0d] via-[#100f0d]/40 to-transparent" />
              <div className="absolute bottom-3 left-5 right-5">
                <p className="font-mono text-[10px] uppercase tracking-[0.22em] text-[#c49e58]">
                  {STORY_CASE.location} · {STORY_CASE.date}
                </p>
                <h2 className="font-serif text-2xl font-semibold text-[#efe6d5]">
                  {STORY_CASE.manorName}
                </h2>
              </div>
            </div>

            {/* Cita de la víctima */}
            <blockquote className="border-l-2 border-[#c49e58]/60 pl-4 space-y-1.5">
              <p className="font-serif italic text-lg text-[#efe6d5] leading-snug">
                {STORY_CASE.openingQuote}
              </p>
              <footer className="font-mono text-[10px] uppercase tracking-[0.16em] text-[#a69a86]">
                — {STORY_CASE.victimName}, {STORY_CASE.victimTitle}
              </footer>
            </blockquote>

            {/* Crónica del crimen */}
            <section className="space-y-3">
              <h3 className="font-mono text-[10px] uppercase tracking-[0.24em] text-[#c49e58]">
                Crónica de la Noche
              </h3>
              <div className="space-y-3 text-sm text-[#d4c9b6] leading-relaxed">
                {STORY_CASE.synopsis.map((para, i) => (
                  <p key={i}>{para}</p>
                ))}
              </div>
            </section>

            {/* Cronología vertical */}
            <section className="space-y-4 pt-4 border-t hairline">
              <h3 className="font-mono text-[10px] uppercase tracking-[0.24em] text-[#c49e58]">
                Cronología Oficial
              </h3>
              <ol className="space-y-4 border-l hairline pl-4 ml-1">
                {STORY_CASE.timeline.map((item) => {
                  const isCritical = "critical" in item && item.critical;
                  return (
                    <li key={item.time} className="relative">
                      <span
                        className={`absolute -left-[21px] top-1.5 w-2 h-2 rounded-full ${
                          isCritical ? "bg-[#8f2430]" : "bg-[#c49e58]/70"
                        }`}
                      />
                      <p
                        className={`font-mono text-xs font-semibold ${
                          isCritical ? "text-[#e07a84]" : "text-[#c49e58]"
                        }`}
                      >
                        {item.time}
                      </p>
                      <p className="font-serif text-base font-semibold text-[#efe6d5] mt-0.5">
                        {item.title}
                      </p>
                      <p className="text-xs text-[#a69a86] leading-relaxed mt-0.5">
                        {item.detail}
                      </p>
                    </li>
                  );
                })}
              </ol>
            </section>

            {/* Las 6 estancias */}
            <section className="space-y-3 pt-4 border-t hairline">
              <h3 className="font-mono text-[10px] uppercase tracking-[0.24em] text-[#c49e58]">
                Las 6 Estancias del Cortijo
              </h3>
              <div className="divide-y hairline">
                {STORY_CASE.rooms.map((room) => (
                  <div key={room.name} className="py-2.5">
                    <p className="font-serif text-base font-semibold text-[#efe6d5]">
                      {room.name}
                    </p>
                    <p className="text-xs text-[#a69a86] leading-relaxed mt-0.5">
                      {room.desc}
                    </p>
                  </div>
                ))}
              </div>
            </section>

            {/* Galería de los 10 invitados */}
            <section className="space-y-3 pt-4 border-t hairline">
              <h3 className="font-mono text-[10px] uppercase tracking-[0.24em] text-[#c49e58]">
                Los Diez Invitados
              </h3>
              <div className="grid grid-cols-2 gap-3.5">
                {roster.map((r) => (
                  <div
                    key={r.id}
                    className={`space-y-1.5 ${!r.is_alive ? "opacity-55" : ""}`}
                  >
                    <div className="relative aspect-square overflow-hidden portrait-frame bg-[#181613]">
                      <img
                        src={`/images/characters/${r.id}.jpg`}
                        alt={r.role_name}
                        className={`w-full h-full object-cover ${
                          !r.is_alive ? "grayscale" : ""
                        }`}
                      />
                      {!r.is_alive && (
                        <div className="absolute inset-0 bg-[#100f0d]/55 flex items-center justify-center">
                          <span className="border border-[#e07a84] px-2 py-0.5 font-mono text-[10px] uppercase tracking-[0.2em] text-[#e07a84] -rotate-6 bg-[#100f0d]/85">
                            Víctima
                          </span>
                        </div>
                      )}
                    </div>
                    <div>
                      <p className="font-serif text-sm font-semibold text-[#efe6d5] leading-tight">
                        {r.role_name}
                      </p>
                      {r.player_real_name && (
                        <p className="text-[11px] text-[#a69a86]">
                          {r.player_real_name}
                        </p>
                      )}
                    </div>
                  </div>
                ))}
              </div>
            </section>
          </article>
        )}

        {/* ============================================================ */}
        {/* TAB 2: FICHA (MI PERSONAJE) */}
        {/* ============================================================ */}
        {activeTab === "ficha" && (
          <div className="space-y-6 pb-4">
            {/* Retrato + cabecera de personaje */}
            <section className="flex items-start gap-4">
              <div className="w-24 h-24 sm:w-28 sm:h-28 shrink-0 overflow-hidden portrait-frame bg-[#181613]">
                <img
                  src={`/images/characters/${player.id}.jpg`}
                  alt={player.role_name}
                  className="w-full h-full object-cover"
                />
              </div>
              <div className="min-w-0 space-y-1.5 pt-0.5">
                <p className="font-mono text-[10px] uppercase tracking-[0.22em] text-[#c49e58]">
                  Expediente {player.code}
                </p>
                <h2 className="font-serif text-2xl font-semibold text-[#efe6d5] leading-tight">
                  {player.role_name}
                </h2>
                <p className="text-xs text-[#a69a86]">
                  Móviles posibles:{" "}
                  <span className="text-[#efe6d5]">{player.possible_motives}</span>
                </p>
              </div>
            </section>

            <p className="font-serif italic text-base text-[#cfc3ae] leading-relaxed border-l-2 border-[#c49e58]/40 pl-3.5">
              «{player.tone}»
            </p>

            {/* Sobre lacrado del ASESINO (oculto por defecto) */}
            {player.is_killer && player.killer_brief && (
              <section className="bg-[#7c1d26]/18 border border-[#8f2430]/60 p-4 space-y-3">
                <button
                  type="button"
                  onClick={() => setShowKillerBrief((v) => !v)}
                  className="w-full flex items-center justify-between text-left cursor-pointer"
                >
                  <div>
                    <p className="font-mono text-[10px] uppercase tracking-[0.22em] text-[#e07a84]">
                      Sobre Lacrado · Solo para tus ojos
                    </p>
                    <p className="font-serif text-base font-semibold text-[#efe6d5] mt-0.5">
                      Instrucciones confidenciales
                    </p>
                  </div>
                  {showKillerBrief ? (
                    <EyeOff className="w-4 h-4 text-[#e07a84]" />
                  ) : (
                    <Eye className="w-4 h-4 text-[#e07a84]" />
                  )}
                </button>

                {showKillerBrief && (
                  <p className="text-xs text-[#f0d8db] leading-relaxed pt-2 border-t border-[#8f2430]/40">
                    {player.killer_brief}
                  </p>
                )}
              </section>
            )}

            {/* Habilidad de oficio */}
            <section className="pt-5 border-t hairline space-y-3">
              <div className="flex items-baseline justify-between gap-2">
                <h3 className="font-mono text-[10px] uppercase tracking-[0.24em] text-[#c49e58]">
                  Habilidad de Oficio · 1/día
                </h3>
                <span
                  className={`font-mono text-[10px] uppercase tracking-wider ${
                    abilityUsedToday ? "text-[#6f6658]" : "text-[#efe6d5]"
                  }`}
                >
                  {abilityUsedToday
                    ? `Usada (Día ${gameState.current_day})`
                    : `Disponible (Día ${gameState.current_day})`}
                </span>
              </div>

              <div>
                <p className="font-serif text-xl font-semibold text-[#efe6d5]">
                  {player.ability_name}
                </p>
                <p className="text-xs text-[#bfb39e] mt-1 leading-relaxed">
                  {player.ability_desc}
                </p>
              </div>

              {player.is_alive && (
                <button
                  type="button"
                  onClick={handleToggleAbility}
                  className={`w-full py-2.5 px-4 text-xs font-mono uppercase tracking-[0.16em] border transition cursor-pointer ${
                    abilityUsedToday
                      ? "border-[#2c261e] text-[#6f6658] hover:text-[#a69a86]"
                      : "border-[#c49e58]/55 text-[#c49e58] hover:bg-[#c49e58]/10"
                  }`}
                >
                  {abilityUsedToday
                    ? "Desmarcar uso"
                    : `Marcar como usada (Día ${gameState.current_day})`}
                </button>
              )}
            </section>

            {/* Coartadas */}
            <section className="pt-5 border-t hairline space-y-3">
              <h3 className="font-mono text-[10px] uppercase tracking-[0.24em] text-[#c49e58]">
                Tus Coartadas
              </h3>
              <ol className="space-y-3">
                {(player.alibis || []).map((alibi, idx) => (
                  <li
                    key={idx}
                    className="flex items-start gap-3 text-xs text-[#d9cebc] leading-relaxed"
                  >
                    <span className="font-mono text-[11px] text-[#c49e58] shrink-0 pt-0.5">
                      0{idx + 1}.
                    </span>
                    <span>{alibi}</span>
                  </li>
                ))}
              </ol>
            </section>

            {/* Secreto personal */}
            <section className="pt-5 border-t hairline space-y-2.5">
              <button
                type="button"
                onClick={() => setShowSecret((v) => !v)}
                className="w-full flex items-center justify-between text-left cursor-pointer"
              >
                <div>
                  <h3 className="font-mono text-[10px] uppercase tracking-[0.24em] text-[#c49e58]">
                    Tu Secreto Personal
                  </h3>
                  <p className="text-[11px] text-[#6f6658] mt-0.5">
                    Si alguien lo destapa ante un árbitro, te roba una pista
                  </p>
                </div>
                {showSecret ? (
                  <EyeOff className="w-4 h-4 text-[#a69a86]" />
                ) : (
                  <Eye className="w-4 h-4 text-[#a69a86]" />
                )}
              </button>

              {showSecret && (
                <p className="text-xs text-[#efe6d5] leading-relaxed bg-[#161412] border hairline p-3.5">
                  {player.secret}
                </p>
              )}
            </section>

            {/* Referencia rápida de costes */}
            <section className="pt-5 border-t hairline">
              <button
                type="button"
                onClick={() => setShowRules((v) => !v)}
                className="w-full flex items-center justify-between text-left cursor-pointer"
              >
                <span className="font-mono text-[10px] uppercase tracking-[0.24em] text-[#a69a86]">
                  Reglas y Costes de Ventanilla
                </span>
                {showRules ? (
                  <ChevronUp className="w-4 h-4 text-[#a69a86]" />
                ) : (
                  <ChevronDown className="w-4 h-4 text-[#a69a86]" />
                )}
              </button>

              {showRules && (
                <div className="mt-4 divide-y hairline">
                  {ACTIONS_REFERENCE.map((a) => (
                    <div key={a.name} className="py-2.5">
                      <div className="flex items-baseline justify-between gap-2">
                        <span className="text-xs font-medium text-[#efe6d5]">
                          {a.name}
                        </span>
                        <span className="font-mono text-[10px] text-[#c49e58] shrink-0">
                          {a.cost}
                        </span>
                      </div>
                      <p className="text-[11px] text-[#8a7f6d] mt-0.5 leading-relaxed">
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
        {/* TAB 3: PISTAS */}
        {/* ============================================================ */}
        {activeTab === "pistas" && (
          <div className="space-y-5 pb-4">
            <div className="flex items-center gap-5 border-b hairline">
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
                  className={`pb-2.5 font-mono text-[11px] uppercase tracking-wider border-b-2 -mb-px transition cursor-pointer ${
                    clueFilter === f.id
                      ? "border-[#c49e58] text-[#efe6d5]"
                      : "border-transparent text-[#6f6658] hover:text-[#a69a86]"
                  }`}
                >
                  {f.label}
                </button>
              ))}
            </div>

            {victimCluesCount > 0 && (
              <div className="border-l-2 border-[#8f2430] pl-3.5 py-1 text-xs text-[#d9cebc]">
                Hay <strong>{victimCluesCount}</strong> pista(s) en el{" "}
                <strong>Expediente de Víctima</strong> (1 ficha en ventanilla).
              </div>
            )}

            {filteredClues.length === 0 ? (
              <p className="py-10 text-center font-serif italic text-base text-[#6f6658]">
                Aún no hay pistas en este apartado.
              </p>
            ) : (
              <div className="divide-y hairline">
                {filteredClues.map((clue) => (
                  <article key={clue.id} className="py-4 space-y-2">
                    <div className="flex items-baseline justify-between gap-2">
                      <div className="flex items-baseline gap-2.5">
                        <span className="font-mono text-xs font-semibold text-[#c49e58]">
                          {clue.id}
                        </span>
                        <span className="font-mono text-[10px] uppercase tracking-[0.18em] text-[#8a7f6d]">
                          {clue.category}
                        </span>
                      </div>
                      <span className="font-mono text-[10px] uppercase tracking-wider text-[#6f6658]">
                        {clue.access_type === "owned" ? "En mano" : "Solo vista"}
                      </span>
                    </div>
                    <p className="text-sm text-[#efe6d5] leading-relaxed">
                      {clue.text}
                    </p>
                  </article>
                ))}
              </div>
            )}
          </div>
        )}

        {/* ============================================================ */}
        {/* TAB 4: LIBRETA DE DEDUCCIÓN */}
        {/* ============================================================ */}
        {activeTab === "libreta" && (
          <div className="space-y-7 pb-4">
            <div className="flex items-center justify-between border-b hairline pb-2.5">
              <p className="font-mono text-[10px] uppercase tracking-[0.14em] text-[#a69a86]">
                Toca: Normal · ✕ Descartado · ★ Sospechoso
              </p>
              <span className="font-mono text-[10px] text-[#c49e58] shrink-0">
                {saveState === "saving"
                  ? "Guardando..."
                  : saveState === "saved"
                  ? "Guardado"
                  : ""}
              </span>
            </div>

            {/* 1. Sospechosos con miniatura de retrato */}
            <section className="space-y-2">
              <h3 className="font-mono text-[10px] uppercase tracking-[0.24em] text-[#c49e58]">
                I. Sospechosos
              </h3>
              <div className="divide-y hairline">
                {SUSPECTS.map((s, idx) => {
                  const status = notebook.suspects?.[s.name] || "none";
                  const note = notebook.suspectNotes?.[s.name] || "";
                  return (
                    <div
                      key={s.name}
                      className={`py-3 transition ${
                        status === "discarded" ? "opacity-45" : ""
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
                        className="w-full flex items-center gap-3 text-left cursor-pointer"
                      >
                        <img
                          src={`/images/characters/${idx + 1}.jpg`}
                          alt={s.name}
                          className={`w-10 h-10 object-cover border border-[#c49e58]/30 shrink-0 ${
                            status === "discarded" ? "grayscale" : ""
                          }`}
                        />
                        <div className="min-w-0 flex-1">
                          <p
                            className={`font-serif text-base leading-tight ${
                              status === "discarded"
                                ? "line-through text-[#8a7f6d]"
                                : status === "suspect"
                                ? "text-[#c49e58] font-semibold"
                                : "text-[#efe6d5]"
                            }`}
                          >
                            {s.name}
                          </p>
                          <p className="text-[11px] text-[#6f6658]">
                            {s.motives}
                          </p>
                        </div>
                        <span
                          className={`font-mono text-sm w-7 text-center shrink-0 ${
                            status === "suspect"
                              ? "text-[#c49e58]"
                              : status === "discarded"
                              ? "text-[#8f2430]"
                              : "text-[#474036]"
                          }`}
                        >
                          {status === "discarded"
                            ? "✕"
                            : status === "suspect"
                            ? "★"
                            : "—"}
                        </span>
                      </button>

                      <input
                        type="text"
                        placeholder="Anotación..."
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
                        className="mt-2 ml-13 w-[calc(100%-3.25rem)] bg-transparent border-b border-[#2c261e] py-1 text-xs text-[#d4c9b6] placeholder:text-[#4b4439] focus:outline-none focus:border-[#c49e58]/50"
                      />
                    </div>
                  );
                })}
              </div>
            </section>

            {/* 2. Armas */}
            <section className="space-y-2 pt-2 border-t hairline">
              <h3 className="font-mono text-[10px] uppercase tracking-[0.24em] text-[#c49e58]">
                II. Posibles Armas
              </h3>
              <div className="divide-y hairline">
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
                      className={`w-full flex items-center justify-between gap-2 py-2.5 text-left transition cursor-pointer ${
                        status === "discarded" ? "opacity-45" : ""
                      }`}
                    >
                      <div>
                        <p
                          className={`text-sm ${
                            status === "discarded"
                              ? "line-through text-[#8a7f6d]"
                              : status === "suspect"
                              ? "text-[#c49e58] font-medium"
                              : "text-[#efe6d5]"
                          }`}
                        >
                          {w.name}
                        </p>
                        <p className="font-mono text-[10px] text-[#6f6658]">
                          {w.type}
                        </p>
                      </div>
                      <span className="font-mono text-sm w-7 text-center text-[#c49e58]">
                        {status === "discarded"
                          ? "✕"
                          : status === "suspect"
                          ? "★"
                          : "—"}
                      </span>
                    </button>
                  );
                })}
              </div>
            </section>

            {/* 3. Sitios */}
            <section className="space-y-2 pt-2 border-t hairline">
              <h3 className="font-mono text-[10px] uppercase tracking-[0.24em] text-[#c49e58]">
                III. Posibles Sitios
              </h3>
              <div className="grid grid-cols-2 gap-x-4 divide-y hairline">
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
                      className={`flex items-center justify-between py-2.5 text-left cursor-pointer ${
                        status === "discarded" ? "opacity-45" : ""
                      }`}
                    >
                      <span
                        className={`text-sm ${
                          status === "discarded"
                            ? "line-through text-[#8a7f6d]"
                            : status === "suspect"
                            ? "text-[#c49e58] font-medium"
                            : "text-[#efe6d5]"
                        }`}
                      >
                        {site}
                      </span>
                      <span className="font-mono text-xs text-[#c49e58]">
                        {status === "discarded"
                          ? "✕"
                          : status === "suspect"
                          ? "★"
                          : "—"}
                      </span>
                    </button>
                  );
                })}
              </div>
            </section>

            {/* 4. Móviles */}
            <section className="space-y-2 pt-2 border-t hairline">
              <h3 className="font-mono text-[10px] uppercase tracking-[0.24em] text-[#c49e58]">
                IV. Posibles Móviles
              </h3>
              <div className="divide-y hairline">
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
                      className={`w-full flex items-center justify-between py-2.5 text-left cursor-pointer ${
                        status === "discarded" ? "opacity-45" : ""
                      }`}
                    >
                      <span
                        className={`text-sm ${
                          status === "discarded"
                            ? "line-through text-[#8a7f6d]"
                            : status === "suspect"
                            ? "text-[#c49e58] font-medium"
                            : "text-[#efe6d5]"
                        }`}
                      >
                        {motive}
                      </span>
                      <span className="font-mono text-xs text-[#c49e58]">
                        {status === "discarded"
                          ? "✕"
                          : status === "suspect"
                          ? "★"
                          : "—"}
                      </span>
                    </button>
                  );
                })}
              </div>
            </section>

            {/* 5. Notas libres */}
            <section className="space-y-2 pt-2 border-t hairline">
              <h3 className="font-mono text-[10px] uppercase tracking-[0.24em] text-[#c49e58]">
                V. Notas y Secretos Ajenos
              </h3>
              <textarea
                rows={4}
                placeholder="Secretos descubiertos, contradicciones, sospechas..."
                value={notebook.generalNotes || ""}
                onChange={(e) =>
                  scheduleNotebookSave({
                    ...notebook,
                    generalNotes: e.target.value,
                  })
                }
                className="w-full bg-[#161412] border hairline p-3 text-sm text-[#efe6d5] placeholder:text-[#574f43] focus:outline-none focus:border-[#c49e58]/50"
              />
            </section>
          </div>
        )}

        {/* ============================================================ */}
        {/* TAB 5: ACUSACIÓN FINAL */}
        {/* ============================================================ */}
        {activeTab === "acusar" && (
          <div className="space-y-6 pb-4">
            {/* Desempate */}
            <section className="grid grid-cols-3 border-y hairline py-4 text-center">
              <div>
                <p className="font-mono text-xl text-[#c49e58]">
                  {player.validated_secrets}
                </p>
                <p className="font-mono text-[9px] uppercase tracking-[0.16em] text-[#8a7f6d] mt-1">
                  1º Secretos
                </p>
              </div>
              <div className="border-x hairline">
                <p className="font-mono text-xl text-[#c49e58]">
                  {ownedClues.length}
                </p>
                <p className="font-mono text-[9px] uppercase tracking-[0.16em] text-[#8a7f6d] mt-1">
                  2º En mano
                </p>
              </div>
              <div>
                <p className="font-mono text-xl text-[#c49e58]">
                  {player.coins}
                </p>
                <p className="font-mono text-[9px] uppercase tracking-[0.16em] text-[#8a7f6d] mt-1">
                  3º Fichas
                </p>
              </div>
            </section>

            <section className="space-y-4">
              <div>
                <p className="font-mono text-[10px] uppercase tracking-[0.22em] text-[#c49e58]">
                  Resolución del Caso
                </p>
                <h2 className="font-serif text-2xl font-semibold text-[#efe6d5] mt-0.5">
                  Papeleta de Acusación
                </h2>
                <p className="text-xs text-[#a69a86] mt-1">
                  Solo optan a la victoria los inocentes vivos que acierten los
                  cuatro ejes exactos.
                </p>
              </div>

              {!player.is_alive ? (
                <p className="text-xs text-[#e07a84] border-l-2 border-[#8f2430] pl-3 py-1">
                  Los invitados eliminados no pueden emitir acusación final.
                </p>
              ) : !gameState.voting_open ? (
                <div className="border hairline bg-[#161412] p-5 text-center space-y-1.5">
                  <p className="font-serif text-lg text-[#efe6d5]">
                    Urna todavía cerrada
                  </p>
                  <p className="text-xs text-[#8a7f6d]">
                    Los árbitros abrirán la votación la última noche.
                  </p>
                </div>
              ) : (
                <form onSubmit={handleSubmitAccusation} className="space-y-4">
                  {player.accusation && (
                    <p className="text-xs text-[#c49e58] border-l-2 border-[#c49e58] pl-3 py-1">
                      Ya entregaste tu papeleta. Puedes modificarla mientras la
                      urna siga abierta.
                    </p>
                  )}

                  {[
                    {
                      label: "I. Asesino/a",
                      val: accSuspect,
                      set: setAccSuspect,
                      opts: SUSPECTS.map((s) => ({ v: s.name, l: s.name })),
                    },
                    {
                      label: "II. Arma del Crimen",
                      val: accWeapon,
                      set: setAccWeapon,
                      opts: WEAPONS.map((w) => ({
                        v: w.name,
                        l: `${w.name} (${w.type})`,
                      })),
                    },
                    {
                      label: "III. Sitio del Crimen",
                      val: accSite,
                      set: setAccSite,
                      opts: SITES.map((s) => ({ v: s, l: s })),
                    },
                    {
                      label: "IV. Móvil",
                      val: accMotive,
                      set: setAccMotive,
                      opts: MOTIVES.map((m) => ({ v: m, l: m })),
                    },
                  ].map((field) => (
                    <div key={field.label}>
                      <label className="block font-mono text-[10px] uppercase tracking-[0.2em] text-[#a69a86] mb-1.5">
                        {field.label}
                      </label>
                      <select
                        value={field.val}
                        onChange={(e) => field.set(e.target.value)}
                        className="w-full bg-[#161412] border hairline px-3 py-2.5 text-sm text-[#efe6d5] focus:outline-none focus:border-[#c49e58]"
                      >
                        <option value="">Seleccionar...</option>
                        {field.opts.map((o) => (
                          <option key={o.v} value={o.v}>
                            {o.l}
                          </option>
                        ))}
                      </select>
                    </div>
                  ))}

                  {accFeedback && (
                    <p className="text-xs text-[#efe6d5] border-l-2 border-[#c49e58] pl-3 py-1">
                      {accFeedback}
                    </p>
                  )}

                  <button
                    type="submit"
                    disabled={accSubmitting}
                    className="w-full py-3.5 bg-[#c49e58] hover:bg-[#d3ae68] text-[#100f0d] font-serif font-semibold text-base tracking-wide transition disabled:opacity-50 cursor-pointer"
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

      {/* Navegación inferior editorial (5 pestañas) */}
      <nav className="fixed bottom-0 inset-x-0 z-30 bg-[#100f0d]/95 backdrop-blur-md border-t hairline safe-bottom">
        <div className="max-w-lg mx-auto grid grid-cols-5">
          {(
            [
              { id: "caso", label: "El Caso", icon: FileText },
              { id: "ficha", label: "Ficha", icon: User },
              { id: "pistas", label: "Pistas", icon: ScrollText },
              { id: "libreta", label: "Libreta", icon: BookOpen },
              { id: "acusar", label: "Acusar", icon: Gavel },
            ] as const
          ).map((item) => {
            const Icon = item.icon;
            const active = activeTab === item.id;
            return (
              <button
                key={item.id}
                onClick={() => setActiveTab(item.id)}
                className={`flex flex-col items-center justify-center py-2.5 border-t-2 -mt-px transition cursor-pointer ${
                  active
                    ? "border-[#c49e58] text-[#efe6d5]"
                    : "border-transparent text-[#6f6658] hover:text-[#a69a86]"
                }`}
              >
                <Icon className="w-4 h-4" />
                <span className="font-mono text-[9px] uppercase tracking-wider mt-1">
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
