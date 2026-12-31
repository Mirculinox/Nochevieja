"use client";

import { useState, useEffect, useCallback, useRef } from "react";
import { useRouter } from "next/navigation";
import {
  BookMarked,
  BookOpen,
  Eye,
  EyeOff,
  Gavel,
  History,
  LogOut,
  Minus,
  Pencil,
  Plus,
  RefreshCw,
  RotateCcw,
  ScrollText,
  Trash2,
  Users,
} from "lucide-react";
import { getSupabaseBrowser } from "@/lib/supabase-client";
import { SOLUTION, VENTANILLA_CATEGORIES } from "@/lib/game-data";
import PlayerManualModal from "@/components/PlayerManualModal";
import ThemeToggle from "@/components/ThemeToggle";
import type {
  ActivityLogItem,
  ClueItem,
  GameState,
  PlayerData,
} from "@/lib/types";

type AdminTab = "jugadores" | "ventanilla" | "libreta" | "votacion" | "registro";

const SOLVED_FLOORPLAN = [
  {
    room: "Terraza / Jardín",
    count: "2 personas",
    guestIds: [3, 10],
    detail: "Arquitecto y Astróloga viendo los fuegos. Se confirman mutuamente.",
    isCrime: false,
  },
  {
    room: "Salón",
    count: "0 en el crimen",
    guestIds: [],
    detail: "Aquí apareció el cadáver (arrastrado desde la Bodega). Nadie estuvo aquí durante los petardos.",
    isCrime: false,
  },
  {
    room: "Bodega",
    count: "1 + víctima (CRIMEN ★)",
    guestIds: [2],
    detail: "ESCENA DEL CRIMEN. La Tasadora mató aquí a Don Aurelio con el Trofeo de Oro y arrastró el cuerpo al Salón.",
    isCrime: true,
  },
  {
    room: "Pasillo / Despensa",
    count: "2 solos",
    guestIds: [7, 8],
    detail: "Heredero al teléfono con el banco (23:48–00:01) y Cerrajero intentando forzar la despensa del jamón.",
    isCrime: false,
  },
  {
    room: "Comedor",
    count: "2 personas (+ Kala)",
    guestIds: [4, 6],
    detail: "Cronista y Notario confirmados juntos. La Tasadora MIENTE si dice que estuvo aquí.",
    isCrime: false,
  },
  {
    room: "Baño / Lavadero",
    count: "1 persona",
    guestIds: [5],
    detail: "Embalsamadora sola quitándose una mancha de vino. Después la Tasadora lavó aquí el Trofeo.",
    isCrime: false,
  },
  {
    room: "Cocina",
    count: "2 personas",
    guestIds: [1, 9],
    detail: "Catador y Chef discutiendo por el agua y pelando uvas. Se confirman mutuamente.",
    isCrime: false,
  },
] as const;

const SOLVED_ALIBIS: Record<
  number,
  { location: string; withWhom: string; solid: boolean; note: string }
> = {
  1: { location: "Cocina", withWhom: "Chef", solid: true, note: "Coartada REAL confirmada." },
  2: { location: "Bodega (Asesina)", withWhom: "Sola (con la víctima)", solid: false, note: "COARTADA FALSA (dice Comedor con Kala)." },
  3: { location: "Terraza / Jardín", withWhom: "Astróloga", solid: true, note: "Coartada REAL confirmada." },
  4: { location: "Comedor", withWhom: "Notario (+ Kala)", solid: true, note: "Coartada REAL confirmada." },
  5: { location: "Baño / Lavadero", withWhom: "Sola", solid: true, note: "Coartada REAL (mancha de vino dulce)." },
  6: { location: "Comedor", withWhom: "Cronista (+ Kala)", solid: true, note: "Coartada REAL confirmada." },
  7: { location: "Pasillo (cerca Salón)", withWhom: "Solo", solid: true, note: "Coartada REAL (llamada al banco 23:48–00:01)." },
  8: { location: "Despensa (pasillo)", withWhom: "Solo", solid: true, note: "Coartada REAL (esguince forzando jamón)." },
  9: { location: "Cocina", withWhom: "Catador", solid: true, note: "Coartada REAL confirmada." },
  10: { location: "Terraza / Jardín", withWhom: "Arquitecto", solid: true, note: "Coartada REAL confirmada." },
};

export default function AdminDashboard() {
  const router = useRouter();
  const [adminCode, setAdminCode] = useState("");
  const [loading, setLoading] = useState(true);
  const [busy, setBusy] = useState(false);
  const busyRef = useRef(false);
  const [toast, setToast] = useState<{ type: "ok" | "err"; text: string } | null>(
    null
  );

  const [gameState, setGameState] = useState<GameState | null>(null);
  const [players, setPlayers] = useState<PlayerData[]>([]);
  const [clues, setClues] = useState<ClueItem[]>([]);
  const [activityLog, setActivityLog] = useState<ActivityLogItem[]>([]);

  const [activeTab, setActiveTab] = useState<AdminTab>("jugadores");
  const [showSolution, setShowSolution] = useState(false);
  const [showManual, setShowManual] = useState(false);
  const [announcementText, setAnnouncementText] = useState("");
  const [alertTarget, setAlertTarget] = useState<string>("all");
  const [showBulkActions, setShowBulkActions] = useState(false);
  const [expandedPlayerId, setExpandedPlayerId] = useState<number | null>(null);
  const [expandedClueId, setExpandedClueId] = useState<string | null>(null);

  const [selectedPlayerId, setSelectedPlayerId] = useState<number>(1);
  const [ventanillaMode, setVentanillaMode] = useState<"view" | "buy">("view");
  const [deductCoins, setDeductCoins] = useState(true);
  const [clueStatusFilter, setClueStatusFilter] = useState<
    "all" | "bought" | "free" | "initial"
  >("all");
  const [clueCategoryFilter, setClueCategoryFilter] = useState<string>("Todas");
  const [showSecretsGuide, setShowSecretsGuide] = useState(false);
  const [showAbilitiesGuide, setShowAbilitiesGuide] = useState(false);
  const [secretThiefId, setSecretThiefId] = useState<number>(1);
  const [secretDeductCoin, setSecretDeductCoin] = useState(true);

  const [nameDrafts, setNameDrafts] = useState<Record<number, string>>({});

  const [showCreateClue, setShowCreateClue] = useState(false);
  const [newClueText, setNewClueText] = useState("");
  const [newClueCategory, setNewClueCategory] = useState<string>("Sospechoso");
  const [newClueIsHumo, setNewClueIsHumo] = useState(true);
  const [newClueSendDirect, setNewClueSendDirect] = useState(true);

  const [editingClueId, setEditingClueId] = useState<string | null>(null);
  const [editClueText, setEditClueText] = useState("");
  const [editClueIsHumo, setEditClueIsHumo] = useState(false);

  function showToast(type: "ok" | "err", text: string) {
    setToast({ type, text });
    setTimeout(() => {
      setToast((prev) => (prev?.text === text ? null : prev));
    }, 4200);
  }

  const fetchAdminState = useCallback(
    async (codeToUse: string, silent = false) => {
      if (!silent) setLoading(true);
      try {
        const res = await fetch("/api/admin/state", {
          headers: { "x-admin-code": codeToUse },
          cache: "no-store",
        });
        if (res.status === 401) {
          localStorage.removeItem("competa_admin_code");
          localStorage.removeItem("competa_role");
          router.push("/");
          return;
        }
        const data = await res.json();
        setGameState(data.gameState);
        setPlayers(data.players || []);
        setClues(data.clues || []);
        setActivityLog(data.activityLog || []);
        setNameDrafts((prev) => {
          const next = { ...prev };
          for (const p of data.players || []) {
            if (next[p.id] === undefined || (!next[p.id] && p.player_real_name)) {
              next[p.id] = p.player_real_name || "";
            }
          }
          return next;
        });
      } catch {
        showToast("err", "Error de conexión al cargar el panel.");
      } finally {
        setLoading(false);
      }
    },
    [router]
  );

  useEffect(() => {
    const saved = localStorage.getItem("competa_admin_code") || "";
    if (!saved) {
      router.push("/");
      return;
    }
    setAdminCode(saved);
    fetchAdminState(saved, false);
  }, [fetchAdminState, router]);

  useEffect(() => {
    if (!adminCode) return;
    const supabase = getSupabaseBrowser();
    if (!supabase) return;

    const channel = supabase
      .channel("competa-admin-sync")
      .on(
        "postgres_changes",
        {
          event: "UPDATE",
          schema: "public",
          table: "game_state",
          filter: "id=eq.1",
        },
        () => {
          fetchAdminState(adminCode, true);
        }
      )
      .subscribe();

    return () => {
      supabase.removeChannel(channel);
    };
  }, [adminCode, fetchAdminState]);

  async function runAction(
    payload: Record<string, unknown>,
    successMsg?: string
  ) {
    if (busyRef.current) return null;
    busyRef.current = true;
    setBusy(true);
    try {
      const res = await fetch("/api/admin/action", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          "x-admin-code": adminCode,
        },
        body: JSON.stringify(payload),
      });
      const data = await res.json();
      if (!res.ok) {
        showToast("err", data.error || "No se pudo completar la acción.");
        return null;
      }
      if (successMsg) showToast("ok", successMsg);
      await fetchAdminState(adminCode, true);
      return data;
    } catch {
      showToast("err", "Error de red ejecutando la acción.");
      return null;
    } finally {
      busyRef.current = false;
      setBusy(false);
    }
  }

  function handleLogout() {
    localStorage.removeItem("competa_role");
    localStorage.removeItem("competa_admin_code");
    router.push("/");
  }

  if (loading || !gameState) {
    return (
      <div className="min-h-screen flex flex-col items-center justify-center gap-3 text-[#a69a86]">
        <RefreshCw className="w-5 h-5 animate-spin text-[#c49e58]" />
        <p className="font-serif italic text-base">
          Cargando panel de árbitros...
        </p>
      </div>
    );
  }

  const victimFolderCount = clues.filter((c) => c.in_victim_folder).length;
  const ventanillaClues = clues.filter((c) => c.source === "ventanilla");
  const boughtCount = ventanillaClues.filter((c) => c.is_bought).length;
  const freeCount = ventanillaClues.length - boughtCount;
  const aliveCount = players.filter((p) => p.is_alive).length;

  // Mapa rápido: clueId -> lista de jugadores que la tienen en mano o la han visto
  const clueHoldersMap = new Map<
    string,
    Array<{ player: PlayerData; access_type: "owned" | "viewed" }>
  >();
  for (const p of players) {
    for (const c of p.clues || []) {
      const list = clueHoldersMap.get(c.id) || [];
      list.push({
        player: p,
        access_type: c.access_type === "owned" ? "owned" : "viewed",
      });
      clueHoldersMap.set(c.id, list);
    }
  }

  // Ordenadas estrictamente por ORDEN DE LLEGADA (submitted_at ascendente)
  const scoredAccusations = players
    .filter((p) => p.accusation)
    .map((p) => {
      const acc = p.accusation!;
      const hits =
        (acc.suspect === SOLUTION.suspect ? 1 : 0) +
        (acc.weapon === SOLUTION.weapon ? 1 : 0) +
        (acc.site === SOLUTION.site ? 1 : 0) +
        (acc.motive === SOLUTION.motive ? 1 : 0);
      const ownedCount = (p.clues || []).filter(
        (c) => c.access_type === "owned"
      ).length;
      const submittedTime = acc.submitted_at
        ? new Date(acc.submitted_at).getTime()
        : Number.MAX_SAFE_INTEGER;
      return { player: p, acc, hits, ownedCount, submittedTime };
    })
    .sort((a, b) => a.submittedTime - b.submittedTime);

  const firstWinnerId =
    scoredAccusations.find(
      (e) => e.hits === 4 && e.player.is_alive && !e.player.is_killer
    )?.player.id ?? null;

  return (
    <div className="min-h-screen bg-[#100f0d] text-[#efe6d5] pb-24">
      {/* Cabecera minimalista */}
      <header className="sticky top-0 z-30 bg-[#100f0d]/95 backdrop-blur-md border-b hairline px-4 py-3">
        <div className="max-w-2xl mx-auto flex items-center justify-between gap-2">
          <div>
            <p className="font-mono text-[10px] uppercase tracking-[0.22em] text-[#c49e58]">
              Árbitros · Día {gameState.current_day}
            </p>
            <h1 className="font-serif text-lg font-semibold text-[#efe6d5] leading-tight">
              Control del Cortijo
            </h1>
          </div>

          <div className="flex items-center gap-2">
            <button
              onClick={() => setShowManual(true)}
              className="px-2.5 py-1.5 border hairline font-mono text-[10px] uppercase tracking-wider text-[#c49e58] inline-flex items-center gap-1 cursor-pointer"
            >
              <BookMarked className="w-3.5 h-3.5" />
              Manual
            </button>
            <ThemeToggle />
            <button
              onClick={() => fetchAdminState(adminCode, true)}
              className="p-2 text-[#a69a86] hover:text-[#efe6d5] cursor-pointer"
              aria-label="Actualizar"
            >
              <RefreshCw
                className={`w-4 h-4 ${busy ? "animate-spin text-[#c49e58]" : ""}`}
              />
            </button>
            <button
              onClick={handleLogout}
              className="p-2 text-[#6f6658] hover:text-[#efe6d5] cursor-pointer"
              aria-label="Salir"
            >
              <LogOut className="w-4 h-4" />
            </button>
          </div>
        </div>
      </header>

      {/* Notificación flotante sobria */}
      {toast && (
        <div className="fixed top-16 inset-x-4 z-40 max-w-md mx-auto">
          <div
            className={`px-4 py-3 text-xs border shadow-xl ${
              toast.type === "ok"
                ? "bg-[#1a1814] border-[#c49e58] text-[#efe6d5]"
                : "bg-[#261114] border-[#8f2430] text-[#f0d0d4]"
            }`}
          >
            {toast.text}
          </div>
        </div>
      )}

      <main className="max-w-2xl mx-auto px-5 pt-4 space-y-5">
        {/* Resumen de situación de un solo vistazo */}
        <section className="grid grid-cols-4 border-y hairline py-3 text-center">
          <div>
            <p className="font-mono text-base font-semibold text-[#efe6d5]">
              {aliveCount}/{players.length}
            </p>
            <p className="font-mono text-[9px] uppercase tracking-wider text-[#8a7f6d]">
              Vivos
            </p>
          </div>
          <div className="border-l hairline">
            <p className="font-mono text-base font-semibold text-[#e07a84]">
              {boughtCount}/{ventanillaClues.length}
            </p>
            <p className="font-mono text-[9px] uppercase tracking-wider text-[#8a7f6d]">
              Compradas
            </p>
          </div>
          <div className="border-l hairline">
            <p className="font-mono text-base font-semibold text-[#c49e58]">
              {freeCount}
            </p>
            <p className="font-mono text-[9px] uppercase tracking-wider text-[#8a7f6d]">
              Libres
            </p>
          </div>
          <div className="border-l hairline">
            <p className="font-mono text-base font-semibold text-[#efe6d5]">
              {scoredAccusations.length}/{aliveCount}
            </p>
            <p className="font-mono text-[9px] uppercase tracking-wider text-[#8a7f6d]">
              Declarac.
            </p>
          </div>
        </section>

        {/* Barra de estado global */}
        <section className="space-y-3 pb-5 border-b hairline">
          <div className="flex flex-wrap gap-2">
            <button
              disabled={busy}
              onClick={() => {
                if (
                  confirm(
                    "¿Pasar al DÍA 2? Se recargarán 4 fichas a todos los invitados vivos y se enviará aviso."
                  )
                ) {
                  runAction(
                    { action: "set_day", day: 2, resetCoins: true },
                    "Día 2 activado y 4 fichas recargadas."
                  );
                }
              }}
              className={`px-3 py-2 text-xs font-mono uppercase tracking-wider border transition cursor-pointer ${
                gameState.current_day === 2
                  ? "bg-[#c49e58] text-[#100f0d] border-[#c49e58] font-semibold"
                  : "border-[#c49e58]/40 text-[#c49e58]"
              }`}
            >
              Día 2 (4 fichas)
            </button>

            {gameState.current_day === 2 && (
              <button
                disabled={busy}
                onClick={() =>
                  runAction(
                    { action: "set_day", day: 1, resetCoins: false },
                    "Vuelto al Día 1."
                  )
                }
                className="px-3 py-2 text-xs font-mono uppercase tracking-wider border hairline text-[#a69a86] cursor-pointer"
              >
                Día 1
              </button>
            )}

            <button
              onClick={() => setShowSolution((v) => !v)}
              className="px-3 py-2 text-xs font-mono uppercase tracking-wider border hairline text-[#a69a86] inline-flex items-center gap-1.5 cursor-pointer"
            >
              {showSolution ? (
                <EyeOff className="w-3.5 h-3.5" />
              ) : (
                <Eye className="w-3.5 h-3.5" />
              )}
              Solución
            </button>

            <button
              onClick={() => setShowBulkActions((v) => !v)}
              className={`px-3 py-2 text-xs font-mono uppercase tracking-wider border transition cursor-pointer ${
                showBulkActions
                  ? "border-[#c49e58] text-[#c49e58]"
                  : "border hairline text-[#a69a86]"
              }`}
            >
              Masivas
            </button>

            <button
              disabled={busy}
              onClick={() => {
                const next = gameState.auto_fill_notebook === false;
                runAction(
                  { action: "toggle_auto_fill", enabled: next },
                  next
                    ? "Autocompletado de libretas ACTIVADO."
                    : "Autocompletado de libretas DESACTIVADO."
                );
              }}
              className={`px-3 py-2 text-xs font-mono uppercase tracking-wider border transition cursor-pointer ${
                gameState.auto_fill_notebook !== false
                  ? "border-[#c49e58]/60 text-[#c49e58]"
                  : "border hairline text-[#6f6658]"
              }`}
            >
              Auto-libreta:{" "}
              {gameState.auto_fill_notebook !== false ? "ON" : "OFF"}
            </button>
          </div>

          {showBulkActions && (
            <div className="bg-[#161412] border hairline p-3 space-y-2">
              <p className="font-mono text-[9px] uppercase tracking-[0.2em] text-[#c49e58]">
                Acciones masivas (a todos los invitados vivos)
              </p>
              <div className="grid grid-cols-2 gap-2">
                <button
                  type="button"
                  disabled={busy}
                  onClick={() =>
                    runAction(
                      { action: "bulk_coins", delta: 1 },
                      "+1 ficha añadida a todos los vivos."
                    )
                  }
                  className="py-2 px-2.5 border hairline font-mono text-[10px] uppercase text-[#efe6d5] cursor-pointer"
                >
                  +1 ficha a todos
                </button>
                <button
                  type="button"
                  disabled={busy}
                  onClick={() =>
                    runAction(
                      { action: "bulk_coins", delta: -1 },
                      "-1 ficha restada a todos los vivos."
                    )
                  }
                  className="py-2 px-2.5 border hairline font-mono text-[10px] uppercase text-[#a69a86] cursor-pointer"
                >
                  -1 ficha a todos
                </button>
                <button
                  type="button"
                  disabled={busy}
                  onClick={() =>
                    runAction(
                      { action: "bulk_coins", setExact: 4 },
                      "Todos los vivos fijados a 4 fichas."
                    )
                  }
                  className="py-2 px-2.5 border hairline font-mono text-[10px] uppercase text-[#c49e58] cursor-pointer"
                >
                  Fijar 4 fichas a todos
                </button>
                <button
                  type="button"
                  disabled={busy}
                  onClick={() =>
                    runAction(
                      {
                        action: "bulk_reset_abilities",
                        day: gameState.current_day,
                      },
                      `Habilidades del Día ${gameState.current_day} restauradas.`
                    )
                  }
                  className="py-2 px-2.5 border hairline font-mono text-[10px] uppercase text-[#efe6d5] cursor-pointer"
                >
                  Restaurar habilidades
                </button>
              </div>
            </div>
          )}

          {showSolution && (
            <div className="bg-[#161412] border-l-2 border-[#8f2430] px-3.5 py-2.5 text-xs text-[#d9cebc] space-y-1">
              <p>
                <span className="text-[#a69a86]">Asesino:</span> {SOLUTION.suspect} (ORO-02)
              </p>
              <p>
                <span className="text-[#a69a86]">Arma:</span> {SOLUTION.weapon}
              </p>
              <p>
                <span className="text-[#a69a86]">Sitio:</span> {SOLUTION.site}
              </p>
              <p>
                <span className="text-[#a69a86]">Móvil:</span> {SOLUTION.motive}
              </p>
            </div>
          )}

          <form
            onSubmit={(e) => {
              e.preventDefault();
              if (!announcementText.trim()) return;
              runAction(
                {
                  action: "send_alert",
                  targetPlayerId:
                    alertTarget === "all" ? "all" : Number(alertTarget),
                  message: announcementText,
                },
                alertTarget === "all"
                  ? "Alerta enviada a todos los móviles."
                  : "Alerta privada enviada al invitado."
              );
              setAnnouncementText("");
            }}
            className="space-y-2"
          >
            <div className="flex gap-2">
              <select
                value={alertTarget}
                onChange={(e) => setAlertTarget(e.target.value)}
                className="bg-[#161412] border hairline px-2.5 py-2 text-xs text-[#c49e58] max-w-[44%]"
              >
                <option value="all">A todos</option>
                {players.map((p) => (
                  <option key={p.id} value={String(p.id)}>
                    Solo: {p.player_real_name || p.role_name.split(" ")[0]}
                  </option>
                ))}
              </select>
              <input
                type="text"
                placeholder={
                  alertTarget === "all"
                    ? "Alerta para todos los móviles..."
                    : "Mensaje privado para este invitado..."
                }
                value={announcementText}
                onChange={(e) => setAnnouncementText(e.target.value)}
                className="flex-1 min-w-0 bg-[#161412] border hairline px-3 py-2 text-xs text-[#efe6d5] placeholder:text-[#574f43] focus:outline-none focus:border-[#c49e58]"
              />
              <button
                type="submit"
                disabled={busy || !announcementText.trim()}
                className="px-3.5 py-2 border border-[#c49e58]/50 text-[#c49e58] font-mono text-[10px] uppercase tracking-wider disabled:opacity-40 cursor-pointer shrink-0"
              >
                Enviar
              </button>
            </div>
          </form>
        </section>

        {/* ============================================================ */}
        {/* TAB 1: INVITADOS */}
        {/* ============================================================ */}
        {activeTab === "jugadores" && (
          <div className="space-y-4">
            {/* Guía rápida de Habilidades para los árbitros */}
            <section className="bg-[#161412] border hairline p-3.5 space-y-2.5">
              <button
                type="button"
                onClick={() => setShowAbilitiesGuide((v) => !v)}
                className="w-full flex items-center justify-between text-left cursor-pointer"
              >
                <div>
                  <p className="font-mono text-[10px] uppercase tracking-[0.2em] text-[#c49e58]">
                    Chuleta de Habilidades (1/día)
                  </p>
                  <p className="text-[11px] text-[#a69a86] mt-0.5">
                    Consulta qué hace el poder especial de cada personaje y si
                    ya lo usó hoy.
                  </p>
                </div>
                <span className="font-mono text-[10px] uppercase text-[#c49e58] shrink-0 ml-2">
                  {showAbilitiesGuide ? "Ocultar" : "Ver 10"}
                </span>
              </button>

              {showAbilitiesGuide && (
                <div className="divide-y hairline border-t hairline pt-1">
                  {players.map((p) => {
                    const used =
                      gameState.current_day === 1
                        ? p.ability_used_day1
                        : p.ability_used_day2;
                    return (
                      <div key={p.id} className="py-2.5 text-xs space-y-0.5">
                        <div className="flex items-baseline justify-between gap-2">
                          <span className="font-serif font-semibold text-[#efe6d5]">
                            {p.role_name}
                            {p.player_real_name
                              ? ` (${p.player_real_name})`
                              : ""}
                            <span className="text-[#c49e58]">
                              {" "}
                              · {p.ability_name}
                            </span>
                          </span>
                          <span
                            className={`font-mono text-[9px] uppercase shrink-0 ${
                              used ? "text-[#6f6658]" : "text-[#c49e58]"
                            }`}
                          >
                            {used ? "Usada" : "Lista"}
                          </span>
                        </div>
                        <p className="text-[11px] text-[#bfb39e] leading-relaxed">
                          {p.ability_desc}
                        </p>
                      </div>
                    );
                  })}
                </div>
              )}
            </section>

            {/* Guía rápida de Secretos para los árbitros */}
            <section className="bg-[#161412] border hairline p-3.5 space-y-2.5">
              <button
                type="button"
                onClick={() => setShowSecretsGuide((v) => !v)}
                className="w-full flex items-center justify-between text-left cursor-pointer"
              >
                <div>
                  <p className="font-mono text-[10px] uppercase tracking-[0.2em] text-[#c49e58]">
                    Chuleta de Secretos (Para validar robos)
                  </p>
                  <p className="text-[11px] text-[#a69a86] mt-0.5">
                    Si un jugador acierta el secreto de otro (1 ficha), súmale
                    +1 en «Sec. ganados» y pásale 1 pista del otro.
                  </p>
                </div>
                <span className="font-mono text-[10px] uppercase text-[#c49e58] shrink-0 ml-2">
                  {showSecretsGuide ? "Ocultar" : "Ver 10"}
                </span>
              </button>

              {showSecretsGuide && (
                <div className="space-y-3 border-t hairline pt-3">
                  {/* Selector del ladrón para robar pista en 1 toque */}
                  <div className="bg-[#100f0d] border hairline p-3 space-y-2">
                    <label className="block font-mono text-[9px] uppercase tracking-[0.2em] text-[#c49e58]">
                      ¿Quién ha venido a destapar un secreto? (Ladrón)
                    </label>
                    <select
                      value={secretThiefId}
                      onChange={(e) => setSecretThiefId(Number(e.target.value))}
                      className="w-full bg-[#161412] border hairline px-2.5 py-2 text-xs text-[#efe6d5]"
                    >
                      {players.map((p) => (
                        <option key={p.id} value={p.id}>
                          {p.player_real_name || p.role_name} ({p.coins} fichas)
                        </option>
                      ))}
                    </select>
                    <label className="flex items-center gap-2 text-[11px] text-[#a69a86] cursor-pointer">
                      <input
                        type="checkbox"
                        checked={secretDeductCoin}
                        onChange={(e) => setSecretDeductCoin(e.target.checked)}
                        className="accent-[#c49e58] w-3.5 h-3.5"
                      />
                      Cobrar 1 ficha al ladrón automáticamente
                    </label>
                  </div>

                  <div className="divide-y hairline">
                    {players.map((p) => {
                      const ownedCount = (p.clues || []).filter(
                        (c) => c.access_type === "owned"
                      ).length;
                      return (
                        <div
                          key={p.id}
                          className="py-2.5 flex items-start justify-between gap-3 text-xs"
                        >
                          <div className="min-w-0">
                            <span className="font-serif font-semibold text-[#efe6d5]">
                              {p.role_name}
                              {p.player_real_name
                                ? ` (${p.player_real_name})`
                                : ""}
                              :{" "}
                            </span>
                            <span className="text-[#bfb39e]">{p.secret}</span>
                          </div>

                          <button
                            type="button"
                            disabled={busy || secretThiefId === p.id}
                            onClick={async () => {
                              const thief = players.find(
                                (x) => x.id === secretThiefId
                              );
                              if (
                                confirm(
                                  `¿Confirmar que ${
                                    thief?.player_real_name || thief?.role_name
                                  } destapó el secreto de ${
                                    p.role_name
                                  }? Se le transferirá 1 pista en mano automáticamente.`
                                )
                              ) {
                                const res = await runAction({
                                  action: "claim_secret",
                                  thiefPlayerId: secretThiefId,
                                  victimPlayerId: p.id,
                                  deductCoin: secretDeductCoin,
                                });
                                if (res?.ok) {
                                  showToast(
                                    "ok",
                                    res.stolenClueId
                                      ? `Secreto validado: pista ${res.stolenClueId} robada y transferida.`
                                      : "Secreto validado (+1 punto, sin pistas en mano que robar)."
                                  );
                                }
                              }
                            }}
                            className="shrink-0 px-2.5 py-1.5 border border-[#c49e58]/50 font-mono text-[9px] uppercase tracking-wider text-[#c49e58] disabled:opacity-30 cursor-pointer"
                          >
                            Robar ({ownedCount})
                          </button>
                        </div>
                      );
                    })}
                  </div>
                </div>
              )}
            </section>

            <div className="divide-y hairline">
            {players.map((p) => {
              const expanded = expandedPlayerId === p.id;
              const abilityUsed =
                gameState.current_day === 1
                  ? p.ability_used_day1
                  : p.ability_used_day2;

              return (
                <article
                  key={p.id}
                  className={`py-4 space-y-3 ${!p.is_alive ? "opacity-60" : ""}`}
                >
                  <div className="flex items-start gap-3">
                    <img
                      src={`/images/characters/${p.id}.jpg`}
                      alt={p.role_name}
                      className={`w-12 h-12 object-cover border border-[#c49e58]/35 shrink-0 ${
                        !p.is_alive ? "grayscale" : ""
                      }`}
                    />

                    <div className="min-w-0 flex-1">
                      <div className="flex items-center gap-2 font-mono text-[10px] uppercase tracking-wider">
                        <span className="text-[#c49e58]">{p.code}</span>
                        {p.is_killer && (
                          <span className="text-[#e07a84]">· Asesino</span>
                        )}
                        {!p.is_alive && (
                          <span className="text-[#e07a84]">· Eliminado</span>
                        )}
                      </div>
                      <h3 className="font-serif text-base font-semibold text-[#efe6d5] leading-tight">
                        {p.role_name}
                      </h3>
                    </div>

                    <button
                      disabled={busy}
                      onClick={() => {
                        if (p.is_alive) {
                          if (
                            confirm(
                              `¿Marcar a ${p.role_name} como ASESINADO/A? Sus pistas en mano pasarán al Expediente de Víctima y se anunciará a todos.`
                            )
                          ) {
                            runAction(
                              {
                                action: "toggle_alive",
                                playerId: p.id,
                                isAlive: false,
                                announce: true,
                              },
                              `${p.role_name} marcado como víctima.`
                            );
                          }
                        } else {
                          runAction(
                            {
                              action: "toggle_alive",
                              playerId: p.id,
                              isAlive: true,
                              announce: false,
                            },
                            `${p.role_name} revivido.`
                          );
                        }
                      }}
                      className={`px-2.5 py-1.5 text-[10px] font-mono uppercase tracking-wider border shrink-0 cursor-pointer ${
                        p.is_alive
                          ? "border-[#8f2430]/60 text-[#e07a84]"
                          : "border-[#c49e58]/50 text-[#c49e58]"
                      }`}
                    >
                      {p.is_alive ? "Matar" : "Revivir"}
                    </button>
                  </div>

                  {/* Controles rápidos: Fichas · Secretos · Habilidad */}
                  <div className="grid grid-cols-3 gap-2 text-center">
                    <div className="bg-[#161412] border hairline py-2 px-1">
                      <span className="block font-mono text-[9px] uppercase tracking-wider text-[#8a7f6d] mb-1">
                        Fichas
                      </span>
                      <div className="flex items-center justify-center gap-2">
                        <button
                          disabled={busy || p.coins <= 0}
                          onClick={() =>
                            runAction({
                              action: "adjust_coins",
                              playerId: p.id,
                              delta: -1,
                            })
                          }
                          className="w-7 h-7 border hairline flex items-center justify-center text-[#efe6d5] disabled:opacity-30 cursor-pointer"
                        >
                          <Minus className="w-3.5 h-3.5" />
                        </button>
                        <span className="font-mono text-base font-semibold text-[#c49e58] min-w-[1.25rem]">
                          {p.coins}
                        </span>
                        <button
                          disabled={busy}
                          onClick={() =>
                            runAction({
                              action: "adjust_coins",
                              playerId: p.id,
                              delta: 1,
                            })
                          }
                          className="w-7 h-7 border hairline flex items-center justify-center text-[#efe6d5] cursor-pointer"
                        >
                          <Plus className="w-3.5 h-3.5" />
                        </button>
                      </div>
                    </div>

                    <div className="bg-[#161412] border hairline py-2 px-1">
                      <span
                        className="block font-mono text-[9px] uppercase tracking-wider text-[#8a7f6d] mb-1"
                        title="Secretos ajenos descubiertos y validados (1er criterio de desempate)"
                      >
                        Sec. ganados
                      </span>
                      <div className="flex items-center justify-center gap-2">
                        <button
                          disabled={busy || p.validated_secrets <= 0}
                          onClick={() =>
                            runAction({
                              action: "adjust_secrets",
                              playerId: p.id,
                              delta: -1,
                            })
                          }
                          className="w-7 h-7 border hairline flex items-center justify-center text-[#efe6d5] disabled:opacity-30 cursor-pointer"
                        >
                          <Minus className="w-3.5 h-3.5" />
                        </button>
                        <span className="font-mono text-base font-semibold text-[#efe6d5] min-w-[1.25rem]">
                          {p.validated_secrets}
                        </span>
                        <button
                          disabled={busy}
                          onClick={() =>
                            runAction({
                              action: "adjust_secrets",
                              playerId: p.id,
                              delta: 1,
                            })
                          }
                          className="w-7 h-7 border hairline flex items-center justify-center text-[#efe6d5] cursor-pointer"
                        >
                          <Plus className="w-3.5 h-3.5" />
                        </button>
                      </div>
                    </div>

                    <button
                      disabled={busy}
                      onClick={() =>
                        runAction({
                          action: "toggle_ability",
                          playerId: p.id,
                          day: gameState.current_day,
                        })
                      }
                      className="bg-[#161412] border hairline py-2 px-1 flex flex-col items-center justify-center cursor-pointer"
                    >
                      <span className="font-mono text-[9px] uppercase tracking-wider text-[#8a7f6d]">
                        Habilidad D{gameState.current_day}
                      </span>
                      <span
                        className={`font-mono text-xs mt-1 ${
                          abilityUsed ? "text-[#6f6658]" : "text-[#c49e58]"
                        }`}
                      >
                        {abilityUsed ? "Usada" : "Lista"}
                      </span>
                    </button>
                  </div>

                  {/* Resumen visual de pistas del personaje con borrado rápido */}
                  <div className="flex flex-wrap gap-1.5">
                    {(p.clues || []).length === 0 ? (
                      <span className="font-mono text-[10px] text-[#574f43]">
                        Sin pistas asignadas
                      </span>
                    ) : (
                      (p.clues || []).map((c) => (
                        <span
                          key={c.id}
                          className={`inline-flex items-center gap-1.5 px-2 py-1 border font-mono text-[10px] ${
                            c.access_type === "owned"
                              ? "bg-[#1a1712] border-[#c49e58]/45 text-[#efe6d5]"
                              : "bg-[#131210] border-[#2f2921] text-[#8a7f6d]"
                          }`}
                        >
                          <span className="text-[#c49e58] font-semibold">
                            {c.id}
                          </span>
                          <span className="text-[9px] uppercase">
                            {c.access_type === "owned" ? "Mano" : "Vista"}
                          </span>
                          <button
                            type="button"
                            disabled={busy}
                            onClick={() => {
                              if (
                                confirm(
                                  `¿Quitar la pista ${c.id} a ${p.role_name}?`
                                )
                              ) {
                                runAction(
                                  {
                                    action: "revoke_clue",
                                    playerId: p.id,
                                    clueId: c.id,
                                  },
                                  `Pista ${c.id} retirada de ${p.role_name}.`
                                );
                              }
                            }}
                            className="text-[#6f6658] hover:text-[#e07a84] pl-0.5 cursor-pointer"
                            title={`Quitar ${c.id}`}
                          >
                            ✕
                          </button>
                        </span>
                      ))
                    )}
                  </div>

                  {/* Nombre real + Detalles */}
                  <div className="flex items-center gap-2">
                    <input
                      type="text"
                      placeholder="Nombre del amigo/a..."
                      value={nameDrafts[p.id] ?? ""}
                      onChange={(e) =>
                        setNameDrafts((prev) => ({
                          ...prev,
                          [p.id]: e.target.value,
                        }))
                      }
                      onBlur={() => {
                        if (
                          (nameDrafts[p.id] || "") !== (p.player_real_name || "")
                        ) {
                          runAction({
                            action: "set_player_name",
                            playerId: p.id,
                            realName: nameDrafts[p.id] || "",
                          });
                        }
                      }}
                      className="flex-1 bg-transparent border-b hairline py-1.5 text-xs text-[#efe6d5] placeholder:text-[#574f43] focus:outline-none focus:border-[#c49e58]"
                    />
                    <button
                      onClick={() =>
                        setExpandedPlayerId(expanded ? null : p.id)
                      }
                      className="px-3 py-1.5 border hairline font-mono text-[10px] uppercase tracking-wider text-[#c49e58] cursor-pointer"
                    >
                      {expanded
                        ? "Cerrar"
                        : `Pistas (${(p.clues || []).length})`}
                    </button>
                  </div>

                  {expanded && (
                    <div className="pt-2 space-y-2.5 text-xs">
                      <p className="text-[#a69a86] bg-[#161412] p-2.5 border hairline">
                        <strong className="text-[#c49e58] font-mono text-[10px] uppercase block mb-0.5">
                          Secreto personal
                        </strong>
                        {p.secret}
                      </p>

                      <div className="divide-y hairline border-t hairline">
                        {(p.clues || []).map((c) => (
                          <div
                            key={c.id}
                            className="py-2 flex items-start justify-between gap-2"
                          >
                            <div className="min-w-0">
                              <span className="font-mono text-[11px] text-[#c49e58] mr-2">
                                {c.id}
                              </span>
                              <span className="font-mono text-[10px] uppercase text-[#8a7f6d]">
                                {c.access_type === "owned"
                                  ? "En mano"
                                  : "Vista"}
                                {c.is_humo ? " · Humo" : ""}
                              </span>
                              <p className="text-[11px] text-[#d4c9b6] mt-0.5">
                                {c.text}
                              </p>
                            </div>
                            <button
                              disabled={busy}
                              onClick={() =>
                                runAction(
                                  {
                                    action: "revoke_clue",
                                    playerId: p.id,
                                    clueId: c.id,
                                  },
                                  `Pista ${c.id} retirada.`
                                )
                              }
                              className="p-1.5 text-[#6f6658] hover:text-[#e07a84] cursor-pointer"
                              title="Retirar pista"
                            >
                              <Trash2 className="w-3.5 h-3.5" />
                            </button>
                          </div>
                        ))}
                      </div>
                    </div>
                  )}
                </article>
              );
            })}
            </div>
          </div>
        )}

        {/* ============================================================ */}
        {/* TAB 2: VENTANILLA */}
        {/* ============================================================ */}
        {activeTab === "ventanilla" && (
          <div className="space-y-6">
            {/* Ventanilla rápida al azar */}
            <section className="space-y-3.5 pb-5 border-b hairline">
              <h2 className="font-mono text-[10px] uppercase tracking-[0.24em] text-[#c49e58]">
                Ventanilla Rápida (Al azar por categoría)
              </h2>

              <select
                value={selectedPlayerId}
                onChange={(e) => setSelectedPlayerId(Number(e.target.value))}
                className="w-full bg-[#161412] border hairline px-3 py-2.5 text-sm text-[#efe6d5]"
              >
                {players.map((p) => (
                  <option key={p.id} value={p.id}>
                    {p.code} — {p.role_name}
                    {p.player_real_name ? ` (${p.player_real_name})` : ""} ·{" "}
                    {p.coins} fichas
                  </option>
                ))}
              </select>

              <div className="grid grid-cols-2 gap-2">
                <button
                  onClick={() => setVentanillaMode("view")}
                  className={`py-2.5 text-xs font-mono uppercase tracking-wider border cursor-pointer ${
                    ventanillaMode === "view"
                      ? "bg-[#c49e58] text-[#100f0d] border-[#c49e58] font-semibold"
                      : "border hairline text-[#a69a86]"
                  }`}
                >
                  Ver (1 ficha)
                </button>
                <button
                  onClick={() => setVentanillaMode("buy")}
                  className={`py-2.5 text-xs font-mono uppercase tracking-wider border cursor-pointer ${
                    ventanillaMode === "buy"
                      ? "bg-[#7c1d26] text-[#efe6d5] border-[#8f2430] font-semibold"
                      : "border hairline text-[#a69a86]"
                  }`}
                >
                  Comprar y Tachar (2)
                </button>
              </div>

              <label className="flex items-center gap-2 text-xs text-[#a69a86] cursor-pointer">
                <input
                  type="checkbox"
                  checked={deductCoins}
                  onChange={(e) => setDeductCoins(e.target.checked)}
                  className="accent-[#c49e58] w-4 h-4"
                />
                Descontar fichas automáticamente
              </label>

              <div className="grid grid-cols-2 gap-2.5">
                {VENTANILLA_CATEGORIES.map((cat) => {
                  const availCount = clues.filter(
                    (c) =>
                      c.source === "ventanilla" &&
                      c.category === cat &&
                      !c.is_bought
                  ).length;

                  return (
                    <button
                      key={cat}
                      disabled={busy || availCount === 0}
                      onClick={async () => {
                        const res = await runAction({
                          action: "grant_random_category_clue",
                          playerId: selectedPlayerId,
                          category: cat,
                          mode: ventanillaMode,
                          deductCoins,
                        });
                        if (res?.clue) {
                          showToast(
                            "ok",
                            `Entregada ${res.clue.id} (${cat}${
                              res.clue.is_humo ? " · HUMO" : " · REAL"
                            }).`
                          );
                        }
                      }}
                      className="bg-[#161412] hover:bg-[#1e1b17] border hairline p-3.5 text-left transition disabled:opacity-40 cursor-pointer"
                    >
                      <p className="font-serif text-base font-semibold text-[#efe6d5]">
                        {cat}
                      </p>
                      <p className="font-mono text-[10px] text-[#c49e58] mt-0.5">
                        {availCount} disponibles
                      </p>
                    </button>
                  );
                })}
              </div>

              <button
                disabled={busy || victimFolderCount === 0}
                onClick={async () => {
                  const res = await runAction({
                    action: "grant_random_victim_clue",
                    playerId: selectedPlayerId,
                    deductCoins,
                  });
                  if (res?.clue) {
                    showToast(
                      "ok",
                      `Expediente de Víctima → entregada ${res.clue.id}.`
                    );
                  }
                }}
                className="w-full py-2.5 px-4 border border-[#8f2430]/60 text-xs font-mono uppercase tracking-wider text-[#e07a84] disabled:opacity-35 cursor-pointer"
              >
                Expediente de Víctima ({victimFolderCount} disp. · 1 ficha)
              </button>
            </section>

            {/* Crear pista personalizada */}
            <section className="pb-5 border-b hairline space-y-3">
              <button
                type="button"
                onClick={() => setShowCreateClue((v) => !v)}
                className="w-full flex items-center justify-between text-left cursor-pointer"
              >
                <span className="font-mono text-[10px] uppercase tracking-[0.22em] text-[#c49e58]">
                  + Crear Pista o Rumor Personalizado
                </span>
                <span className="font-mono text-[10px] text-[#6f6658]">
                  {showCreateClue ? "Cerrar" : "Abrir"}
                </span>
              </button>

              {showCreateClue && (
                <form
                  onSubmit={async (e) => {
                    e.preventDefault();
                    const res = await runAction(
                      {
                        action: "create_clue",
                        text: newClueText,
                        category: newClueCategory,
                        isHumo: newClueIsHumo,
                        assignToPlayerId: newClueSendDirect
                          ? selectedPlayerId
                          : null,
                      },
                      "Pista/rumor creado."
                    );
                    if (res?.ok) {
                      setNewClueText("");
                      setShowCreateClue(false);
                    }
                  }}
                  className="space-y-3 pt-2"
                >
                  <div className="grid grid-cols-2 gap-2">
                    <select
                      value={newClueCategory}
                      onChange={(e) => setNewClueCategory(e.target.value)}
                      className="bg-[#161412] border hairline px-3 py-2 text-xs text-[#efe6d5]"
                    >
                      {["Arma", "Sitio", "Móvil", "Sospechoso"].map((c) => (
                        <option key={c} value={c}>
                          {c}
                        </option>
                      ))}
                    </select>
                    <button
                      type="button"
                      onClick={() => setNewClueIsHumo((v) => !v)}
                      className="bg-[#161412] border hairline px-3 py-2 font-mono text-[11px] uppercase text-[#c49e58] cursor-pointer"
                    >
                      {newClueIsHumo ? "Tipo: Humo" : "Tipo: Real"}
                    </button>
                  </div>

                  <textarea
                    rows={3}
                    placeholder="Texto de la pista o rumor falso del Astrólogo..."
                    value={newClueText}
                    onChange={(e) => setNewClueText(e.target.value)}
                    className="w-full bg-[#161412] border hairline p-3 text-sm text-[#efe6d5] placeholder:text-[#574f43]"
                  />

                  <label className="flex items-center gap-2 text-xs text-[#a69a86] cursor-pointer">
                    <input
                      type="checkbox"
                      checked={newClueSendDirect}
                      onChange={(e) => setNewClueSendDirect(e.target.checked)}
                      className="accent-[#c49e58] w-4 h-4"
                    />
                    Enviar directo al invitado seleccionado
                  </label>

                  <button
                    type="submit"
                    disabled={busy || !newClueText.trim()}
                    className="w-full py-2.5 bg-[#c49e58] text-[#100f0d] font-serif font-semibold text-sm disabled:opacity-40 cursor-pointer"
                  >
                    Guardar y Crear
                  </button>
                </form>
              )}
            </section>

            {/* Lista Maestra de un solo vistazo (Compradas / Libres / Quién la tiene) */}
            <section className="space-y-3">
              <div className="flex items-baseline justify-between gap-2">
                <h3 className="font-mono text-[10px] uppercase tracking-[0.24em] text-[#c49e58]">
                  Estado de Todas las Pistas
                </h3>
                <span className="font-mono text-[10px] text-[#8a7f6d]">
                  {boughtCount} compradas · {freeCount} libres
                </span>
              </div>

              {/* Filtro principal: Todas / Compradas / Libres / Iniciales */}
              <div className="grid grid-cols-4 gap-1.5">
                {(
                  [
                    { id: "all", label: `Ventanilla (${ventanillaClues.length})` },
                    { id: "bought", label: `Compradas (${boughtCount})` },
                    { id: "free", label: `Libres (${freeCount})` },
                    { id: "initial", label: "Iniciales (20)" },
                  ] as const
                ).map((st) => (
                  <button
                    key={st.id}
                    type="button"
                    onClick={() => setClueStatusFilter(st.id)}
                    className={`py-2 px-1 font-mono text-[9px] uppercase tracking-wider border text-center cursor-pointer ${
                      clueStatusFilter === st.id
                        ? "bg-[#c49e58] text-[#100f0d] border-[#c49e58] font-semibold"
                        : "border hairline text-[#a69a86]"
                    }`}
                  >
                    {st.label}
                  </button>
                ))}
              </div>

              {/* Filtro secundario por categoría */}
              {clueStatusFilter !== "initial" && (
                <div className="flex flex-wrap gap-1.5 border-b hairline pb-2.5">
                  {["Todas", "Arma", "Sitio", "Móvil", "Sospechoso"].map(
                    (cat) => (
                      <button
                        key={cat}
                        type="button"
                        onClick={() => setClueCategoryFilter(cat)}
                        className={`px-2.5 py-1 font-mono text-[10px] uppercase tracking-wider border cursor-pointer ${
                          clueCategoryFilter === cat
                            ? "border-[#c49e58] text-[#c49e58]"
                            : "border hairline text-[#6f6658]"
                        }`}
                      >
                        {cat}
                      </button>
                    )
                  )}
                </div>
              )}

              <div className="divide-y hairline">
                {clues
                  .filter((c) => {
                    if (clueStatusFilter === "initial") {
                      return c.source === "initial";
                    }
                    if (c.source !== "ventanilla") return false;
                    if (clueStatusFilter === "bought" && !c.is_bought)
                      return false;
                    if (clueStatusFilter === "free" && c.is_bought)
                      return false;
                    if (
                      clueCategoryFilter !== "Todas" &&
                      c.category !== clueCategoryFilter
                    )
                      return false;
                    return true;
                  })
                  .map((c) => {
                    const holders = clueHoldersMap.get(c.id) || [];
                    const ownedHolders = holders.filter(
                      (h) => h.access_type === "owned"
                    );
                    const viewedHolders = holders.filter(
                      (h) => h.access_type === "viewed"
                    );
                    const buyer = c.bought_by_player_id
                      ? players.find((p) => p.id === c.bought_by_player_id)
                      : null;
                    const isClueExpanded = expandedClueId === c.id;

                    const shortLabel = (p: PlayerData) =>
                      p.player_real_name || p.role_name.split(" ")[0];

                    return (
                      <div key={c.id} className="py-4 space-y-2.5 text-xs">
                        {/* Cabecera clara: ID + Categoría + Estado COMPRADA / LIBRE */}
                        <div className="flex items-center justify-between gap-2">
                          <div className="flex items-center gap-2 flex-wrap font-mono text-[10px] uppercase tracking-wider">
                            <span className="text-[#c49e58] font-semibold">
                              {c.id}
                            </span>
                            <span className="text-[#a69a86]">{c.category}</span>
                            {c.is_humo && (
                              <span className="text-[#d9a441]">· Humo</span>
                            )}
                            {c.in_victim_folder && (
                              <span className="text-[#e07a84]">
                                · Exp. Víctima
                              </span>
                            )}
                          </div>

                          {c.source === "ventanilla" &&
                            (c.is_bought ? (
                              <span className="px-2 py-0.5 bg-[#7c1d26]/40 border border-[#8f2430] font-mono text-[9px] uppercase tracking-wider text-[#f0b4ba] shrink-0">
                                Comprada · {buyer ? shortLabel(buyer) : "Sí"}
                              </span>
                            ) : (
                              <span className="px-2 py-0.5 border hairline font-mono text-[9px] uppercase tracking-wider text-[#a69a86] shrink-0">
                                Libre
                              </span>
                            ))}
                        </div>

                        <p
                          className={`text-sm leading-relaxed ${
                            c.is_bought
                              ? "line-through text-[#7a7060]"
                              : "text-[#efe6d5]"
                          }`}
                        >
                          {c.text}
                        </p>

                        {/* Resumen directo de QUIÉN la tiene / QUIÉN la vio (sin abrir nada) */}
                        <div className="bg-[#141210] border hairline px-3 py-2 space-y-1 text-[11px]">
                          {holders.length === 0 ? (
                            <p className="text-[#6f6658] font-mono text-[10px]">
                              Nadie la tiene ni la ha visto aún.
                            </p>
                          ) : (
                            <>
                              {ownedHolders.length > 0 && (
                                <p className="text-[#efe6d5]">
                                  <span className="font-mono text-[10px] uppercase text-[#c49e58] mr-1.5">
                                    En mano:
                                  </span>
                                  {ownedHolders
                                    .map((h) => shortLabel(h.player))
                                    .join(", ")}
                                </p>
                              )}
                              {viewedHolders.length > 0 && (
                                <p className="text-[#a69a86]">
                                  <span className="font-mono text-[10px] uppercase text-[#8a7f6d] mr-1.5">
                                    Solo vista:
                                  </span>
                                  {viewedHolders
                                    .map((h) => shortLabel(h.player))
                                    .join(", ")}
                                </p>
                              )}
                            </>
                          )}
                        </div>

                        {editingClueId === c.id && (
                          <div className="space-y-2 pt-2">
                            <textarea
                              rows={2}
                              value={editClueText}
                              onChange={(e) => setEditClueText(e.target.value)}
                              className="w-full bg-[#161412] border hairline p-2.5 text-sm text-[#efe6d5]"
                            />
                            <div className="flex items-center justify-between gap-2">
                              <label className="flex items-center gap-1.5 text-xs text-[#a69a86]">
                                <input
                                  type="checkbox"
                                  checked={editClueIsHumo}
                                  onChange={(e) =>
                                    setEditClueIsHumo(e.target.checked)
                                  }
                                  className="accent-[#c49e58]"
                                />
                                Es Humo
                              </label>
                              <div className="flex gap-2">
                                <button
                                  type="button"
                                  onClick={() => setEditingClueId(null)}
                                  className="px-3 py-1 border hairline text-xs text-[#a69a86] cursor-pointer"
                                >
                                  Cancelar
                                </button>
                                <button
                                  type="button"
                                  disabled={busy}
                                  onClick={async () => {
                                    const res = await runAction(
                                      {
                                        action: "update_clue",
                                        clueId: c.id,
                                        text: editClueText,
                                        isHumo: editClueIsHumo,
                                      },
                                      `Pista ${c.id} actualizada.`
                                    );
                                    if (res?.ok) setEditingClueId(null);
                                  }}
                                  className="px-3 py-1 bg-[#c49e58] text-[#100f0d] font-semibold text-xs cursor-pointer"
                                >
                                  Guardar
                                </button>
                              </div>
                            </div>
                          </div>
                        )}

                        {/* Barra de acciones de la pista */}
                        <div className="flex flex-wrap items-center gap-2 pt-1">
                          <button
                            type="button"
                            onClick={() =>
                              setExpandedClueId(isClueExpanded ? null : c.id)
                            }
                            className={`px-2.5 py-1.5 border font-mono text-[10px] uppercase tracking-wider cursor-pointer ${
                              isClueExpanded
                                ? "bg-[#c49e58] text-[#100f0d] border-[#c49e58] font-semibold"
                                : "border-[#c49e58]/45 text-[#c49e58]"
                            }`}
                          >
                            {isClueExpanded
                              ? "Cerrar reparto"
                              : `Invitados (${holders.length})`}
                          </button>

                          <button
                            type="button"
                            onClick={() => {
                              setEditingClueId(c.id);
                              setEditClueText(c.text);
                              setEditClueIsHumo(Boolean(c.is_humo));
                            }}
                            className="px-2 py-1.5 border hairline font-mono text-[10px] uppercase text-[#8a7f6d] inline-flex items-center gap-1 cursor-pointer"
                          >
                            <Pencil className="w-3 h-3" /> Editar
                          </button>

                          {c.id.startsWith("E-") && (
                            <button
                              type="button"
                              disabled={busy}
                              onClick={() => {
                                if (confirm(`¿Eliminar pista extra ${c.id}?`)) {
                                  runAction(
                                    { action: "delete_clue", clueId: c.id },
                                    `Pista ${c.id} eliminada.`
                                  );
                                }
                              }}
                              className="px-2 py-1.5 border border-[#8f2430]/60 font-mono text-[10px] uppercase text-[#e07a84] cursor-pointer"
                            >
                              Borrar
                            </button>
                          )}
                        </div>

                        {/* Desplegable por pista: ver quién la tiene y dar Vista / Comprar / Quitar */}
                        {isClueExpanded && (
                          <div className="mt-2 bg-[#141210] border hairline divide-y hairline">
                            {players.map((p) => {
                              const holder = holders.find(
                                (h) => h.player.id === p.id
                              );
                              const isOwner = c.bought_by_player_id === p.id;

                              return (
                                <div
                                  key={p.id}
                                  className="px-2.5 py-2 flex items-center justify-between gap-2"
                                >
                                  <div className="flex items-center gap-2 min-w-0">
                                    <img
                                      src={`/images/characters/${p.id}.jpg`}
                                      alt={p.role_name}
                                      className="w-7 h-7 object-cover border border-[#c49e58]/30 shrink-0"
                                    />
                                    <div className="min-w-0">
                                      <p className="text-xs text-[#efe6d5] truncate">
                                        {p.player_real_name ||
                                          p.role_name.split(" ")[0]}
                                        <span className="text-[#6f6658] ml-1 text-[10px]">
                                          ({p.coins}🪙)
                                        </span>
                                      </p>
                                      {holder && (
                                        <p className="font-mono text-[9px] uppercase text-[#c49e58]">
                                          {isOwner
                                            ? "Comprada (Tachada)"
                                            : holder.access_type === "owned"
                                            ? "En mano"
                                            : "Vista"}
                                        </p>
                                      )}
                                    </div>
                                  </div>

                                  <div className="flex items-center gap-1.5 shrink-0">
                                    {holder?.access_type !== "viewed" && (
                                      <button
                                        type="button"
                                        disabled={busy}
                                        onClick={() =>
                                          runAction(
                                            {
                                              action: "grant_clue",
                                              playerId: p.id,
                                              clueId: c.id,
                                              mode: "view",
                                              deductCoins,
                                            },
                                            `${c.id} marcada como VISTA para ${p.role_name}.`
                                          )
                                        }
                                        className="px-2 py-1 border hairline font-mono text-[10px] uppercase text-[#c49e58] cursor-pointer"
                                      >
                                        Vista
                                      </button>
                                    )}

                                    {!c.is_bought && (
                                      <button
                                        type="button"
                                        disabled={busy}
                                        onClick={() =>
                                          runAction(
                                            {
                                              action: "grant_clue",
                                              playerId: p.id,
                                              clueId: c.id,
                                              mode: "buy",
                                              deductCoins,
                                            },
                                            `${c.id} COMPRADA y tachada para ${p.role_name}.`
                                          )
                                        }
                                        className="px-2 py-1 border border-[#8f2430]/60 font-mono text-[10px] uppercase text-[#e07a84] cursor-pointer"
                                      >
                                        Comprar
                                      </button>
                                    )}

                                    {holder && (
                                      <button
                                        type="button"
                                        disabled={busy}
                                        onClick={() =>
                                          runAction(
                                            {
                                              action: "revoke_clue",
                                              playerId: p.id,
                                              clueId: c.id,
                                            },
                                            `${c.id} retirada de ${p.role_name}.`
                                          )
                                        }
                                        className="px-2 py-1 border hairline font-mono text-[10px] uppercase text-[#8a7f6d] hover:text-[#e07a84] cursor-pointer"
                                      >
                                        Quitar
                                      </button>
                                    )}
                                  </div>
                                </div>
                              );
                            })}
                          </div>
                        )}
                      </div>
                    );
                  })}
              </div>
            </section>
          </div>
        )}

        {/* ============================================================ */}
        {/* TAB 3: LIBRETA MAESTRA RESUELTA (SOLO ÁRBITROS) */}
        {/* ============================================================ */}
        {activeTab === "libreta" && (
          <div className="space-y-6 pb-4">
            {/* 1. Los 4 ejes resueltos */}
            <section className="bg-[#161412] border border-[#8f2430]/60 p-4 space-y-2">
              <p className="font-mono text-[10px] uppercase tracking-[0.22em] text-[#e07a84]">
                Solución Exacta (Solo Árbitros)
              </p>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2 text-xs">
                <p>
                  <span className="font-mono text-[10px] uppercase text-[#c49e58] block">
                    Asesina
                  </span>
                  <strong className="text-[#efe6d5]">
                    {SOLUTION.suspect}
                    {players.find((p) => p.id === 2)?.player_real_name
                      ? ` (${players.find((p) => p.id === 2)?.player_real_name})`
                      : ""}
                  </strong>
                </p>
                <p>
                  <span className="font-mono text-[10px] uppercase text-[#c49e58] block">
                    Arma
                  </span>
                  <strong className="text-[#efe6d5]">
                    {SOLUTION.weapon} (Contundente)
                  </strong>
                </p>
                <p>
                  <span className="font-mono text-[10px] uppercase text-[#c49e58] block">
                    Sitio del crimen
                  </span>
                  <strong className="text-[#efe6d5]">
                    {SOLUTION.site} (arrastrado al Salón; arma lavada en Baño)
                  </strong>
                </p>
                <p>
                  <span className="font-mono text-[10px] uppercase text-[#c49e58] block">
                    Móvil
                  </span>
                  <strong className="text-[#efe6d5]">
                    {SOLUTION.motive} (3 cuadros falsos · denuncia 2 ene)
                  </strong>
                </p>
              </div>
            </section>

            {/* 2. Plano Resuelto (23:50 - 00:00) para Ojo de Plano / Fe Pública */}
            <section className="space-y-3">
              <div>
                <h2 className="font-mono text-[10px] uppercase tracking-[0.24em] text-[#c49e58]">
                  Plano Resuelto · Petardos (23:50–00:00)
                </h2>
                <p className="text-xs text-[#a69a86] mt-0.5">
                  Úsalo para responder al instante a <em>Ojo de Plano</em>,{" "}
                  <em>Fe Pública</em> y <em>Lectura del Destino</em>.
                </p>
              </div>

              <div className="space-y-2">
                {SOLVED_FLOORPLAN.map((r) => (
                  <div
                    key={r.room}
                    className={`p-3 border space-y-2 ${
                      r.isCrime
                        ? "bg-[#261316] border-[#8f2430]"
                        : "bg-[#161412] border hairline"
                    }`}
                  >
                    <div className="flex items-baseline justify-between gap-2">
                      <p className="font-serif text-base font-semibold text-[#efe6d5]">
                        {r.room}
                      </p>
                      <span
                        className={`font-mono text-[10px] uppercase ${
                          r.isCrime ? "text-[#e07a84]" : "text-[#c49e58]"
                        }`}
                      >
                        {r.count}
                      </span>
                    </div>

                    {r.guestIds.length > 0 && (
                      <div className="flex flex-wrap gap-2">
                        {r.guestIds.map((gid) => {
                          const pl = players.find((p) => p.id === gid);
                          return (
                            <span
                              key={gid}
                              className="inline-flex items-center gap-1.5 px-2 py-1 bg-[#100f0d] border hairline text-[11px] text-[#efe6d5]"
                            >
                              <img
                                src={`/images/characters/${gid}.jpg`}
                                alt={pl?.role_name || ""}
                                className="w-5 h-5 rounded-full object-cover"
                              />
                              <span>
                                {pl?.player_real_name
                                  ? `${pl.player_real_name} (${pl.role_name.split(" ")[0]})`
                                  : pl?.role_name}
                              </span>
                            </span>
                          );
                        })}
                      </div>
                    )}

                    <p className="text-xs text-[#bfb39e] leading-relaxed">
                      {r.detail}
                    </p>
                  </div>
                ))}
              </div>
            </section>

            {/* 3. Coartadas de los 10 personajes (Sí/No rápido) */}
            <section className="space-y-2 pt-4 border-t hairline">
              <h3 className="font-mono text-[10px] uppercase tracking-[0.24em] text-[#c49e58]">
                Coartadas Reales vs. Falsa (Los 10 Invitados)
              </h3>
              <div className="divide-y hairline">
                {players.map((p) => {
                  const info = SOLVED_ALIBIS[p.id];
                  if (!info) return null;
                  return (
                    <div key={p.id} className="py-2.5 flex items-start gap-2.5 text-xs">
                      <img
                        src={`/images/characters/${p.id}.jpg`}
                        alt={p.role_name}
                        className="w-8 h-8 object-cover border border-[#c49e58]/30 shrink-0 mt-0.5"
                      />
                      <div className="min-w-0 flex-1">
                        <div className="flex items-baseline justify-between gap-2">
                          <p className="font-serif text-sm font-semibold text-[#efe6d5]">
                            {p.role_name}
                            {p.player_real_name ? ` (${p.player_real_name})` : ""}
                          </p>
                          <span
                            className={`font-mono text-[9px] uppercase shrink-0 ${
                              info.solid ? "text-[#c49e58]" : "text-[#e07a84]"
                            }`}
                          >
                            {info.solid ? "REAL" : "FALSA"}
                          </span>
                        </div>
                        <p className="text-[11px] text-[#d4c9b6]">
                          <strong>{info.location}</strong> · Con: {info.withWhom}
                        </p>
                        <p className="text-[11px] text-[#8a7f6d]">{info.note}</p>
                      </div>
                    </div>
                  );
                })}
              </div>
            </section>

            {/* 4. Armas y Móviles (para Examen Post-Mortem) */}
            <section className="space-y-2 pt-4 border-t hairline text-xs">
              <h3 className="font-mono text-[10px] uppercase tracking-[0.24em] text-[#c49e58]">
                Respuestas Rápidas · Examen Post-Mortem
              </h3>
              <div className="bg-[#161412] border hairline p-3 space-y-1.5 text-[#d4c9b6]">
                <p>
                  <strong className="text-[#c49e58]">Arma SÍ:</strong> Trofeo de
                  Oro de la Vendimia de Cómpeta (Contundente).
                </p>
                <p>
                  <strong className="text-[#8a7f6d]">Armas NO:</strong>{" "}
                  Candelabro (intacto), Sable (atornillado), Abrecartas (bajo
                  llave), Láudano (cerrado con polvo), Vino Dulce (precintado).
                </p>
                <p className="pt-1">
                  <strong className="text-[#c49e58]">Móvil SÍ:</strong> Estafa /
                  Encubrimiento (cuadros falsos).
                </p>
                <p>
                  <strong className="text-[#8a7f6d]">Móviles NO:</strong> Deuda
                  (perdonadas), Herencia (irrevocable), Chantaje (cuaderno
                  intacto), Venganza, Traición Sentimental.
                </p>
              </div>
            </section>
          </div>
        )}

        {/* ============================================================ */}
        {/* TAB 4: DECLARACIONES (POR ORDEN DE LLEGADA) */}
        {/* ============================================================ */}
        {activeTab === "votacion" && (
          <section className="space-y-4">
            <div>
              <h2 className="font-mono text-[10px] uppercase tracking-[0.24em] text-[#c49e58]">
                Declaraciones por Orden de Llegada ({scoredAccusations.length})
              </h2>
              <p className="text-xs text-[#a69a86] mt-1">
                Gana el primer inocente vivo en acertar los 4 ejes exactos.
              </p>
            </div>

            {scoredAccusations.length === 0 ? (
              <p className="py-10 text-center font-serif italic text-base text-[#6f6658]">
                Todavía no ha enviado nadie su declaración final.
              </p>
            ) : (
              <div className="divide-y hairline">
                {scoredAccusations.map((entry, idx) => {
                  const isWinner = entry.player.id === firstWinnerId;

                  return (
                    <div
                      key={entry.player.id}
                      className={`py-4 space-y-2 ${
                        isWinner ? "border-l-2 border-[#c49e58] pl-3.5" : ""
                      }`}
                    >
                      <div className="flex items-baseline justify-between gap-2">
                        <div>
                          <p className="font-mono text-[10px] text-[#c49e58]">
                            #{idx + 1} ·{" "}
                            {entry.acc.submitted_at
                              ? new Date(
                                  entry.acc.submitted_at
                                ).toLocaleString("es-ES", {
                                  day: "2-digit",
                                  month: "2-digit",
                                  hour: "2-digit",
                                  minute: "2-digit",
                                  second: "2-digit",
                                })
                              : ""}
                            {isWinner ? " · GANADOR/A" : ""}
                          </p>
                          <p className="font-serif text-lg font-semibold text-[#efe6d5]">
                            {entry.player.role_name}
                            {entry.player.player_real_name
                              ? ` (${entry.player.player_real_name})`
                              : ""}
                          </p>
                          <p className="font-mono text-[10px] text-[#8a7f6d]">
                            Secretos: {entry.player.validated_secrets} · En
                            mano: {entry.ownedCount} · Fichas:{" "}
                            {entry.player.coins}
                          </p>
                        </div>
                        <span className="font-mono text-sm font-semibold text-[#c49e58]">
                          {entry.hits}/4
                        </span>
                      </div>

                      <div className="grid grid-cols-2 gap-1 text-xs">
                        <p
                          className={
                            entry.acc.suspect === SOLUTION.suspect
                              ? "text-[#efe6d5]"
                              : "text-[#8f2430] line-through"
                          }
                        >
                          {entry.acc.suspect}
                        </p>
                        <p
                          className={
                            entry.acc.weapon === SOLUTION.weapon
                              ? "text-[#efe6d5]"
                              : "text-[#8f2430] line-through"
                          }
                        >
                          {entry.acc.weapon}
                        </p>
                        <p
                          className={
                            entry.acc.site === SOLUTION.site
                              ? "text-[#efe6d5]"
                              : "text-[#8f2430] line-through"
                          }
                        >
                          {entry.acc.site}
                        </p>
                        <p
                          className={
                            entry.acc.motive === SOLUTION.motive
                              ? "text-[#efe6d5]"
                              : "text-[#8f2430] line-through"
                          }
                        >
                          {entry.acc.motive}
                        </p>
                      </div>
                    </div>
                  );
                })}
              </div>
            )}
          </section>
        )}

        {/* ============================================================ */}
        {/* TAB 4: REGISTRO Y REINICIO */}
        {/* ============================================================ */}
        {activeTab === "registro" && (
          <div className="space-y-8">
            <section className="space-y-3">
              <h2 className="font-mono text-[10px] uppercase tracking-[0.24em] text-[#c49e58]">
                Registro de Movimientos
              </h2>
              <div className="divide-y hairline">
                {activityLog.map((item) => (
                  <div
                    key={item.id}
                    className="py-2.5 text-xs text-[#d4c9b6] flex items-start justify-between gap-3"
                  >
                    <span>{item.message}</span>
                    <span className="font-mono text-[10px] text-[#6f6658] shrink-0">
                      {new Date(item.created_at).toLocaleTimeString("es-ES", {
                        hour: "2-digit",
                        minute: "2-digit",
                      })}
                    </span>
                  </div>
                ))}
              </div>
            </section>

            <section className="border-t hairline pt-6 space-y-3">
              <h3 className="font-mono text-[10px] uppercase tracking-[0.22em] text-[#e07a84] flex items-center gap-1.5">
                <RotateCcw className="w-3.5 h-3.5" />
                Reiniciar Partida a Cero
              </h3>
              <p className="text-xs text-[#a69a86] leading-relaxed">
                Devuelve la partida al Día 1 con 4 fichas, todos vivos, pistas
                iniciales restauradas, nombres borrados y libretas vacías.
              </p>
              <button
                type="button"
                disabled={busy}
                onClick={async () => {
                  if (
                    confirm(
                      "¿Seguro que quieres REINICIAR TODA LA PARTIDA a cero?"
                    ) &&
                    confirm(
                      "Confirmación final: se borrarán nombres, libretas, declaraciones y pistas compradas."
                    )
                  ) {
                    const res = await runAction(
                      { action: "reset_game" },
                      "Partida reiniciada a cero."
                    );
                    if (res?.ok) {
                      setNameDrafts({});
                    }
                  }
                }}
                className="w-full py-3 bg-[#7c1d26] hover:bg-[#8f2430] text-[#efe6d5] font-mono text-xs uppercase tracking-wider cursor-pointer"
              >
                Reiniciar Partida a Cero
              </button>
            </section>
          </div>
        )}
      </main>

      {/* Modal Manual del Jugador */}
      <PlayerManualModal
        open={showManual}
        onClose={() => setShowManual(false)}
      />

      {/* Navegación inferior editorial */}
      <nav className="fixed bottom-0 inset-x-0 z-30 bg-[#100f0d]/95 backdrop-blur-md border-t hairline safe-bottom">
        <div className="max-w-2xl mx-auto grid grid-cols-5">
          {(
            [
              { id: "jugadores", label: "Invitados", icon: Users },
              { id: "ventanilla", label: "Ventanilla", icon: ScrollText },
              { id: "libreta", label: "Libreta", icon: BookOpen },
              {
                id: "votacion",
                label: `Declar. (${scoredAccusations.length})`,
                icon: Gavel,
              },
              { id: "registro", label: "Registro", icon: History },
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
