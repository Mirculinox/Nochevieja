"use client";

import { useState, useEffect, useCallback, useRef } from "react";
import { useRouter } from "next/navigation";
import {
  BookMarked,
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
  VENTANILLA_CATEGORIES,
  WEAPONS,
} from "@/lib/game-data";
import { STORY_CASE } from "@/lib/story-data";
import { applyCluesToNotebook } from "@/lib/clue-deductions";
import DeductionNotebook from "@/components/DeductionNotebook";
import PlayerManualModal from "@/components/PlayerManualModal";
import ThemeToggle from "@/components/ThemeToggle";
import type {
  GameState,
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

export default function PlayerDashboard({ code }: { code: string }) {
  const router = useRouter();
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [error, setError] = useState("");
  const [gameState, setGameState] = useState<GameState | null>(null);
  const [player, setPlayer] = useState<PlayerData | null>(null);
  const [roster, setRoster] = useState<RosterItem[]>([]);
  const [victimCluesCount, setVictimCluesCount] = useState(0);
  const [availableByCategory, setAvailableByCategory] = useState<
    Record<string, number>
  >({ Arma: 0, Sitio: 0, Móvil: 0, Sospechoso: 0 });

  const [activeTab, setActiveTab] = useState<TabId>("ficha");
  const [showSecret, setShowSecret] = useState(false);
  const [showKillerBrief, setShowKillerBrief] = useState(false);
  const [showRules, setShowRules] = useState(false);
  const [showManual, setShowManual] = useState(false);
  const [realNameInput, setRealNameInput] = useState("");
  const [savingName, setSavingName] = useState(false);
  const [nameError, setNameError] = useState("");
  const [clueFilter, setClueFilter] = useState<"all" | "owned" | "viewed">("all");

  // Self-service ventanilla state
  const [showVentanilla, setShowVentanilla] = useState(false);
  const [drawing, setDrawing] = useState(false);
  const [revealedClue, setRevealedClue] = useState<{
    id: string;
    source: string;
    category: string;
    text: string;
    autoApplied: number;
  } | null>(null);
  const [ventanillaMsg, setVentanillaMsg] = useState<{
    type: "ok" | "err";
    text: string;
  } | null>(null);

  const [notebook, setNotebook] = useState<NotebookData>({});
  const [saveState, setSaveState] = useState<"idle" | "saving" | "saved">("idle");
  const notebookInitRef = useRef(false);
  const saveTimeoutRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const actionLockRef = useRef(false);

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
        if (data.availableByCategory) {
          setAvailableByCategory(data.availableByCategory);
        }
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
        } else if (!saveTimeoutRef.current) {
          setNotebook(data.player.notebook || {});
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
      } finally {
        saveTimeoutRef.current = null;
      }
    }, 650);
  }

  async function handleDrawVentanilla(
    mode: "view" | "victim",
    category?: string
  ) {
    if (!player || !player.is_alive || actionLockRef.current) return;
    const desc =
      mode === "victim"
        ? "ver 1 pista al azar del Expediente de Víctima (1 ficha)"
        : `ver 1 pista al azar de ${category} (1 ficha)`;

    if (!confirm(`¿Quieres ${desc}?`)) return;

    actionLockRef.current = true;
    setDrawing(true);
    setVentanillaMsg(null);
    // Cancelar cualquier guardado pendiente de libreta para no pisar el auto-rellenado del servidor
    if (saveTimeoutRef.current) {
      clearTimeout(saveTimeoutRef.current);
      saveTimeoutRef.current = null;
    }
    try {
      const res = await fetch("/api/player/ventanilla", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ code, mode, category }),
      });
      const data = await res.json();
      if (!res.ok) {
        setVentanillaMsg({
          type: "err",
          text: data.error || "No se pudo obtener la pista.",
        });
      } else {
        if (data.notebook) setNotebook(data.notebook);
        setRevealedClue({
          id: data.clue.id,
          source: data.clue.source,
          category: data.clue.category,
          text: data.clue.text,
          autoApplied: data.autoApplied || 0,
        });
        await fetchPlayerState(true);
      }
    } catch {
      setVentanillaMsg({
        type: "err",
        text: "Error de conexión al pedir la pista.",
      });
    } finally {
      actionLockRef.current = false;
      setDrawing(false);
    }
  }

  async function handleUpgradeClueToBought(clueId: string) {
    if (!player || !player.is_alive || actionLockRef.current) return;
    if (
      !confirm(
        `¿Aportar +1 ficha para COMPRAR y tachar ${clueId}? Pasará a tu mano y nadie más podrá sacarla.`
      )
    )
      return;

    actionLockRef.current = true;
    setDrawing(true);
    setVentanillaMsg(null);
    try {
      const res = await fetch("/api/player/ventanilla", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ code, mode: "upgrade", clueId }),
      });
      const data = await res.json();
      if (!res.ok) {
        setVentanillaMsg({
          type: "err",
          text: data.error || "No se pudo comprar la pista.",
        });
      } else {
        setRevealedClue(null);
        setVentanillaMsg({
          type: "ok",
          text: `Has comprado y tachado ${clueId}. Ahora es tuya en mano y nadie más podrá sacarla.`,
        });
        await fetchPlayerState(true);
      }
    } catch {
      setVentanillaMsg({
        type: "err",
        text: "Error de conexión al comprar la pista.",
      });
    } finally {
      actionLockRef.current = false;
      setDrawing(false);
    }
  }

  async function handleDismissAlert() {
    if (!player) return;
    setPlayer({ ...player, personal_alert: null });
    await fetch("/api/player/alert", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ code }),
    });
  }

  function handleSyncNotebookFromClues() {
    if (!player) return;
    const ids = (player.clues || []).map((c) => c.id);
    const { notebook: merged } = applyCluesToNotebook(notebook, ids);
    scheduleNotebookSave(merged);
  }

  async function handleSaveRealName(e: React.FormEvent) {
    e.preventDefault();
    setNameError("");
    const trimmed = realNameInput.trim();
    if (!trimmed) {
      setNameError("Escribe tu nombre para registrarte en la partida.");
      return;
    }
    setSavingName(true);
    try {
      const res = await fetch("/api/player/name", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ code, realName: trimmed }),
      });
      const data = await res.json();
      if (!res.ok) {
        setNameError(data.error || "No se pudo guardar tu nombre.");
      } else {
        setPlayer((prev) =>
          prev ? { ...prev, player_real_name: trimmed } : prev
        );
        await fetchPlayerState(true);
      }
    } catch {
      setNameError("Error de conexión. Reintenta.");
    } finally {
      setSavingName(false);
    }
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
      setAccFeedback("Selecciona los 4 ejes antes de sellar tu declaración.");
      return;
    }

    if (
      !confirm(
        "Tu Declaración Final es definitiva, secreta y solo se puede enviar UNA vez. Gana el primero que acierte los 4 ejes. ¿Quieres enviarla ahora?"
      )
    ) {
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
        setAccFeedback(data.error || "No se pudo enviar tu declaración.");
      } else {
        setAccSuspect("");
        setAccWeapon("");
        setAccSite("");
        setAccMotive("");
        setAccFeedback("");
        await fetchPlayerState(true);
      }
    } catch {
      setAccFeedback("Error de conexión al enviar tu declaración.");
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
              onClick={() => setShowManual(true)}
              aria-label="Manual del jugador"
              className="px-2 py-1 border hairline font-mono text-[10px] uppercase tracking-wider text-[#c49e58] inline-flex items-center gap-1 cursor-pointer"
            >
              <BookMarked className="w-3.5 h-3.5" />
              Manual
            </button>

            <ThemeToggle />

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

        {/* Alerta privada dirigida a este jugador */}
        {player.personal_alert && (
          <div className="bg-[#1b1711] border border-[#c49e58]/60 px-4 py-3 space-y-2">
            <div className="flex items-center justify-between gap-2">
              <p className="font-mono text-[10px] uppercase tracking-[0.2em] text-[#c49e58]">
                Mensaje privado de los árbitros
              </p>
              <button
                type="button"
                onClick={handleDismissAlert}
                className="font-mono text-[10px] uppercase text-[#a69a86] hover:text-[#efe6d5] cursor-pointer"
              >
                Entendido ✕
              </button>
            </div>
            <p className="text-xs text-[#efe6d5] leading-relaxed">
              {player.personal_alert}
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

            {/* Las 6 estancias ilustradas */}
            <section className="space-y-3 pt-4 border-t hairline">
              <h3 className="font-mono text-[10px] uppercase tracking-[0.24em] text-[#c49e58]">
                Las 6 Estancias del Cortijo
              </h3>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                {STORY_CASE.rooms.map((room) => (
                  <div key={room.name} className="space-y-2">
                    {room.image && (
                      <div className="aspect-video overflow-hidden portrait-frame bg-[#181613]">
                        <img
                          src={room.image}
                          alt={room.name}
                          className="w-full h-full object-cover"
                        />
                      </div>
                    )}
                    <div>
                      <p className="font-serif text-base font-semibold text-[#efe6d5]">
                        {room.name}
                      </p>
                      <p className="text-xs text-[#a69a86] leading-relaxed mt-0.5">
                        {room.desc}
                      </p>
                    </div>
                  </div>
                ))}
              </div>
            </section>

            {/* Las 6 posibles armas ilustradas */}
            <section className="space-y-3 pt-4 border-t hairline">
              <h3 className="font-mono text-[10px] uppercase tracking-[0.24em] text-[#c49e58]">
                Las 6 Posibles Armas
              </h3>
              <div className="grid grid-cols-2 gap-3.5">
                {WEAPONS.map((w) => (
                  <div key={w.name} className="space-y-1.5">
                    <div className="aspect-square overflow-hidden portrait-frame bg-[#181613]">
                      <img
                        src={w.image}
                        alt={w.name}
                        className="w-full h-full object-cover"
                      />
                    </div>
                    <div>
                      <p className="font-serif text-sm font-semibold text-[#efe6d5] leading-tight">
                        {w.name}
                      </p>
                      <p className="font-mono text-[10px] text-[#8a7f6d]">
                        {w.type}
                      </p>
                    </div>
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
        {/* TAB 3: PISTAS + VENTANILLA AUTOMÁTICA */}
        {/* ============================================================ */}
        {activeTab === "pistas" && (
          <div className="space-y-5 pb-4">
            {/* Ventanilla automática: solo Ver pista (1 ficha) y luego decidir si Comprar (+1 ficha) */}
            {player.is_alive && (
              <section className="bg-[#161412] border hairline p-4 space-y-3">
                <button
                  type="button"
                  onClick={() => setShowVentanilla((v) => !v)}
                  className="w-full flex items-center justify-between text-left cursor-pointer"
                >
                  <div>
                    <p className="font-mono text-[10px] uppercase tracking-[0.22em] text-[#c49e58]">
                      Ventanilla · 1 ficha
                    </p>
                    <p className="font-serif text-base font-semibold text-[#efe6d5]">
                      Ver una pista al azar ({player.coins} fichas)
                    </p>
                  </div>
                  <span className="font-mono text-[10px] uppercase text-[#a69a86]">
                    {showVentanilla ? "Cerrar" : "Abrir"}
                  </span>
                </button>

                {showVentanilla && (
                  <div className="space-y-3 pt-2 border-t hairline">
                    <p className="text-[11px] text-[#a69a86] leading-relaxed">
                      Elige una categoría para ver 1 pista por{" "}
                      <strong className="text-[#efe6d5]">1 ficha</strong>. Al
                      leerla podrás decidir si la dejas libre o aportas{" "}
                      <strong className="text-[#c49e58]">+1 ficha</strong>{" "}
                      para comprarla y tacharla.
                    </p>

                    <div className="grid grid-cols-2 gap-2">
                      {VENTANILLA_CATEGORIES.map((cat) => {
                        const avail = availableByCategory[cat] ?? 0;
                        return (
                          <button
                            key={cat}
                            type="button"
                            disabled={drawing || avail === 0 || player.coins < 1}
                            onClick={() => handleDrawVentanilla("view", cat)}
                            className="bg-[#100f0d] hover:bg-[#1c1915] border hairline p-3 text-left transition disabled:opacity-35 cursor-pointer"
                          >
                            <p className="font-serif text-base font-semibold text-[#efe6d5]">
                              {cat}
                            </p>
                            <p className="font-mono text-[10px] text-[#c49e58] mt-0.5">
                              {avail} disp. · 1 ficha
                            </p>
                          </button>
                        );
                      })}
                    </div>

                    {victimCluesCount > 0 && (
                      <button
                        type="button"
                        disabled={drawing || player.coins < 1}
                        onClick={() => handleDrawVentanilla("victim")}
                        className="w-full py-2.5 border border-[#8f2430]/60 font-mono text-[10px] uppercase tracking-wider text-[#e07a84] disabled:opacity-35 cursor-pointer"
                      >
                        Ver Expediente de Víctima ({victimCluesCount} nuevas · 1 ficha)
                      </button>
                    )}
                  </div>
                )}

                {/* Cuadro de pista recién revelada: Solo ver vs Comprar (+1 ficha) */}
                {revealedClue && (
                  <div className="bg-[#100f0d] border border-[#c49e58]/70 p-4 space-y-3">
                    <div className="flex items-baseline justify-between gap-2">
                      <span className="font-mono text-xs font-semibold text-[#c49e58]">
                        {revealedClue.id} · {revealedClue.category}
                      </span>
                      <span className="font-mono text-[9px] uppercase tracking-wider text-[#a69a86]">
                        Recién revelada
                      </span>
                    </div>

                    <p className="font-serif text-lg text-[#efe6d5] leading-snug">
                      {revealedClue.text}
                    </p>

                    {revealedClue.autoApplied > 0 && (
                      <p className="font-mono text-[10px] text-[#a69a86]">
                        Libreta y plano actualizados automáticamente.
                      </p>
                    )}

                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-2 pt-1">
                      <button
                        type="button"
                        onClick={() => setRevealedClue(null)}
                        className="py-2.5 px-3 border hairline font-mono text-[10px] uppercase tracking-wider text-[#a69a86] hover:text-[#efe6d5] cursor-pointer"
                      >
                        Solo ver (dejar libre)
                      </button>

                      {revealedClue.source === "ventanilla" && (
                        <button
                          type="button"
                          disabled={drawing || player.coins < 1}
                          onClick={() =>
                            handleUpgradeClueToBought(revealedClue.id)
                          }
                          className="py-2.5 px-3 bg-[#7c1d26] hover:bg-[#8f2430] border border-[#8f2430] font-mono text-[10px] uppercase tracking-wider text-[#efe6d5] font-semibold disabled:opacity-35 cursor-pointer"
                        >
                          Comprar y tachar (+1 ficha)
                        </button>
                      )}
                    </div>
                  </div>
                )}

                {ventanillaMsg && (
                  <p
                    className={`text-xs border-l-2 pl-3 py-1 ${
                      ventanillaMsg.type === "ok"
                        ? "border-[#c49e58] text-[#efe6d5]"
                        : "border-[#8f2430] text-[#e07a84]"
                    }`}
                  >
                    {ventanillaMsg.text}
                  </p>
                )}
              </section>
            )}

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
                    {player.is_alive &&
                      clue.access_type === "viewed" &&
                      clue.source === "ventanilla" &&
                      !clue.is_bought && (
                        <button
                          type="button"
                          disabled={drawing || player.coins < 1}
                          onClick={() => handleUpgradeClueToBought(clue.id)}
                          className="mt-1 px-2.5 py-1.5 border border-[#8f2430]/60 font-mono text-[10px] uppercase tracking-wider text-[#e07a84] hover:bg-[#7c1d26]/20 disabled:opacity-35 cursor-pointer"
                        >
                          Comprar y tachar (+1 ficha)
                        </button>
                      )}
                  </article>
                ))}
              </div>
            )}
          </div>
        )}

        {/* ============================================================ */}
        {/* TAB 4: LIBRETA DE DEDUCCIÓN CON PLANO INTERACTIVO */}
        {/* ============================================================ */}
        {activeTab === "libreta" && (
          <DeductionNotebook
            notebook={notebook}
            saveState={saveState}
            onChange={scheduleNotebookSave}
            onSyncFromClues={
              gameState.auto_fill_notebook !== false
                ? handleSyncNotebookFromClues
                : undefined
            }
          />
        )}

        {/* ============================================================ */}
        {/* TAB 5: DECLARACIÓN FINAL (SIEMPRE ABIERTA, 1 ENVÍO DEFINITIVO) */}
        {/* ============================================================ */}
        {activeTab === "acusar" && (
          <div className="space-y-6 pb-4">
            {/* Resumen personal */}
            <section className="grid grid-cols-3 border-y hairline py-4 text-center">
              <div>
                <p className="font-mono text-xl text-[#c49e58]">
                  {player.validated_secrets}
                </p>
                <p className="font-mono text-[9px] uppercase tracking-[0.16em] text-[#8a7f6d] mt-1">
                  Secretos
                </p>
              </div>
              <div className="border-x hairline">
                <p className="font-mono text-xl text-[#c49e58]">
                  {ownedClues.length}
                </p>
                <p className="font-mono text-[9px] uppercase tracking-[0.16em] text-[#8a7f6d] mt-1">
                  En mano
                </p>
              </div>
              <div>
                <p className="font-mono text-xl text-[#c49e58]">
                  {player.coins}
                </p>
                <p className="font-mono text-[9px] uppercase tracking-[0.16em] text-[#8a7f6d] mt-1">
                  Fichas
                </p>
              </div>
            </section>

            <section className="space-y-4">
              <div>
                <p className="font-mono text-[10px] uppercase tracking-[0.22em] text-[#c49e58]">
                  Resolución del Caso
                </p>
                <h2 className="font-serif text-2xl font-semibold text-[#efe6d5] mt-0.5">
                  Declaración Final
                </h2>
                <p className="text-xs text-[#a69a86] mt-1 leading-relaxed">
                  Puedes enviarla en cualquier momento. Se guardan por{" "}
                  <strong className="text-[#efe6d5]">orden de llegada</strong> y
                  gana el <strong>primer inocente vivo</strong> que acierte los
                  4 ejes exactos. Solo tienes un intento.
                </p>
              </div>

              {player.accusation ? (
                <div className="border border-[#c49e58]/50 bg-[#161412] p-6 text-center space-y-2">
                  <p className="font-mono text-[10px] uppercase tracking-[0.24em] text-[#c49e58]">
                    Sobre Lacrado
                  </p>
                  <p className="font-serif text-2xl text-[#efe6d5]">
                    Declaración enviada
                  </p>
                  <p className="text-xs text-[#a69a86] leading-relaxed">
                    Tu declaración ha quedado sellada y oculta para que nadie
                    pueda verla. Se desvelará junto a las demás en el gran
                    final.
                  </p>
                  {player.accusation.submitted_at && (
                    <p className="font-mono text-[10px] text-[#6f6658] pt-2">
                      Registrada:{" "}
                      {new Date(player.accusation.submitted_at).toLocaleString(
                        "es-ES",
                        {
                          day: "2-digit",
                          month: "2-digit",
                          hour: "2-digit",
                          minute: "2-digit",
                          second: "2-digit",
                        }
                      )}
                    </p>
                  )}
                </div>
              ) : !player.is_alive ? (
                <p className="text-xs text-[#e07a84] border-l-2 border-[#8f2430] pl-3 py-1">
                  Los invitados eliminados no pueden presentar declaración final.
                </p>
              ) : (
                <form onSubmit={handleSubmitAccusation} className="space-y-4">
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
                    <p className="text-xs text-[#e07a84] border-l-2 border-[#8f2430] pl-3 py-1">
                      {accFeedback}
                    </p>
                  )}

                  <button
                    type="submit"
                    disabled={accSubmitting}
                    className="w-full py-3.5 bg-[#c49e58] hover:bg-[#d3ae68] text-[#100f0d] font-serif font-semibold text-base tracking-wide transition disabled:opacity-50 cursor-pointer"
                  >
                    {accSubmitting
                      ? "Sellando declaración..."
                      : "Enviar Declaración Definitiva"}
                  </button>
                </form>
              )}
            </section>
          </div>
        )}
      </main>

      {/* Modal de bienvenida: pedir nombre real la primera vez */}
      {!player.player_real_name && (
        <div className="fixed inset-0 z-50 bg-[#080706]/92 backdrop-blur-sm flex items-center justify-center px-5">
          <div className="w-full max-w-sm bg-[#12110f] border border-[#c49e58]/45 p-6 space-y-5 text-center">
            <img
              src={`/images/characters/${player.id}.jpg`}
              alt={player.role_name}
              className="w-24 h-24 mx-auto object-cover portrait-frame"
            />
            <div className="space-y-1">
              <p className="font-mono text-[10px] uppercase tracking-[0.24em] text-[#c49e58]">
                Tu identidad en el cortijo
              </p>
              <h2 className="font-serif text-2xl font-semibold text-[#efe6d5] leading-tight">
                {player.role_name}
              </h2>
              <p className="text-xs text-[#a69a86] pt-1">
                Escribe tu nombre real para que quede registrado en la partida.
              </p>
            </div>

            <form onSubmit={handleSaveRealName} className="space-y-4">
              <input
                type="text"
                autoFocus
                maxLength={40}
                placeholder="Tu nombre (ej. Laura, Carlos...)"
                value={realNameInput}
                onChange={(e) => setRealNameInput(e.target.value)}
                className="w-full bg-transparent border-b border-[#c49e58]/50 py-2.5 text-center text-base text-[#efe6d5] placeholder:text-[#574f43] focus:outline-none focus:border-[#c49e58]"
              />
              {nameError && (
                <p className="text-xs text-[#e07a84]">{nameError}</p>
              )}
              <button
                type="submit"
                disabled={savingName}
                className="w-full py-3 bg-[#c49e58] hover:bg-[#d3ae68] text-[#100f0d] font-serif font-semibold text-base disabled:opacity-50 cursor-pointer"
              >
                {savingName ? "Guardando..." : "Entrar al Cortijo"}
              </button>
            </form>
          </div>
        </div>
      )}

      {/* Modal Manual del Jugador */}
      <PlayerManualModal
        open={showManual}
        onClose={() => setShowManual(false)}
      />

      {/* Navegación inferior editorial (5 pestañas) */}
      <nav className="fixed bottom-0 inset-x-0 z-30 bg-[#100f0d]/95 backdrop-blur-md border-t hairline safe-bottom">
        <div className="max-w-lg mx-auto grid grid-cols-5">
          {(
            [
              { id: "caso", label: "El Caso", icon: FileText },
              { id: "ficha", label: "Ficha", icon: User },
              { id: "pistas", label: "Pistas", icon: ScrollText },
              { id: "libreta", label: "Libreta", icon: BookOpen },
              { id: "acusar", label: "Declarar", icon: Gavel },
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
