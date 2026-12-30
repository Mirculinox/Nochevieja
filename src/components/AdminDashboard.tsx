"use client";

import { useState, useEffect, useCallback } from "react";
import { useRouter } from "next/navigation";
import {
  CheckCircle2,
  Coins,
  Crown,
  Dice5,
  Eye,
  EyeOff,
  Flame,
  Gavel,
  History,
  LogOut,
  Megaphone,
  Minus,
  Pencil,
  Plus,
  RefreshCw,
  RotateCcw,
  ScrollText,
  ShieldCheck,
  Skull,
  Sparkles,
  Trash2,
  Users,
} from "lucide-react";
import { getSupabaseBrowser } from "@/lib/supabase-client";
import { SOLUTION, VENTANILLA_CATEGORIES } from "@/lib/game-data";
import type {
  ActivityLogItem,
  ClueItem,
  GameState,
  PlayerData,
} from "@/lib/types";

type AdminTab = "jugadores" | "ventanilla" | "votacion" | "registro";

export default function AdminDashboard() {
  const router = useRouter();
  const [adminCode, setAdminCode] = useState("");
  const [loading, setLoading] = useState(true);
  const [busy, setBusy] = useState(false);
  const [toast, setToast] = useState<{ type: "ok" | "err"; text: string } | null>(
    null
  );

  const [gameState, setGameState] = useState<GameState | null>(null);
  const [players, setPlayers] = useState<PlayerData[]>([]);
  const [clues, setClues] = useState<ClueItem[]>([]);
  const [activityLog, setActivityLog] = useState<ActivityLogItem[]>([]);

  const [activeTab, setActiveTab] = useState<AdminTab>("jugadores");
  const [showSolution, setShowSolution] = useState(false);
  const [announcementText, setAnnouncementText] = useState("");
  const [expandedPlayerId, setExpandedPlayerId] = useState<number | null>(null);

  // Ventanilla state
  const [selectedPlayerId, setSelectedPlayerId] = useState<number>(1);
  const [ventanillaMode, setVentanillaMode] = useState<"view" | "buy">("view");
  const [deductCoins, setDeductCoins] = useState(true);
  const [clueCategoryFilter, setClueCategoryFilter] = useState<string>("Arma");

  // Name editing
  const [nameDrafts, setNameDrafts] = useState<Record<number, string>>({});

  // Custom clue creation & editing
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
    }, 4500);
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
            if (next[p.id] === undefined) {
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

  // Realtime sync between the 2 referees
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
      if (successMsg) {
        showToast("ok", successMsg);
      }
      await fetchAdminState(adminCode, true);
      return data;
    } catch {
      showToast("err", "Error de red ejecutando la acción.");
      return null;
    } finally {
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
      <div className="min-h-screen flex flex-col items-center justify-center gap-3 text-[#c9a24b]">
        <RefreshCw className="w-7 h-7 animate-spin" />
        <p className="font-serif text-sm tracking-widest uppercase">
          Cargando Panel de Árbitros...
        </p>
      </div>
    );
  }

  const victimFolderCount = clues.filter((c) => c.in_victim_folder).length;

  // Compute scored accusations for Votación tab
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
      return { player: p, acc, hits, ownedCount };
    })
    .sort((a, b) => {
      if (b.hits !== a.hits) return b.hits - a.hits;
      if (b.player.validated_secrets !== a.player.validated_secrets)
        return b.player.validated_secrets - a.player.validated_secrets;
      if (b.ownedCount !== a.ownedCount) return b.ownedCount - a.ownedCount;
      return b.player.coins - a.player.coins;
    });

  return (
    <div className="min-h-screen pb-28">
      {/* Cabecera Admin */}
      <header className="sticky top-0 z-30 bg-[#0d0f16]/95 backdrop-blur-md border-b border-[#c9a24b]/30 px-4 py-3">
        <div className="max-w-3xl mx-auto flex items-center justify-between gap-2">
          <div>
            <div className="flex items-center gap-2">
              <ShieldCheck className="w-4 h-4 text-[#e2c278]" />
              <span className="font-serif text-sm sm:text-base font-bold text-[#f6eedc]">
                Panel de Árbitros
              </span>
              <span className="px-2 py-0.5 rounded bg-[#c9a24b]/15 border border-[#c9a24b]/40 font-mono text-[10px] text-[#e2c278]">
                DÍA {gameState.current_day}
              </span>
            </div>
            <p className="text-[11px] text-[#9c8f77]">
              Cómpeta · Sincronizado en tiempo real
            </p>
          </div>

          <div className="flex items-center gap-2">
            <button
              onClick={() => fetchAdminState(adminCode, true)}
              className="p-2 rounded-xl bg-[#1a1c28] border border-[#c9a24b]/25 text-[#c9a24b] cursor-pointer"
              aria-label="Actualizar"
            >
              <RefreshCw className={`w-4 h-4 ${busy ? "animate-spin" : ""}`} />
            </button>
            <button
              onClick={handleLogout}
              className="p-2 rounded-xl bg-[#1a1c28] border border-[#c9a24b]/25 text-[#9c8f77] hover:text-[#f6eedc] cursor-pointer"
              aria-label="Salir"
            >
              <LogOut className="w-4 h-4" />
            </button>
          </div>
        </div>
      </header>

      {/* Toast flotante */}
      {toast && (
        <div className="fixed top-16 inset-x-4 z-40 max-w-md mx-auto">
          <div
            className={`rounded-xl px-4 py-3 text-xs font-medium shadow-xl border ${
              toast.type === "ok"
                ? "bg-emerald-950/95 border-emerald-500/50 text-emerald-100"
                : "bg-[#4a0e1a]/95 border-[#e65c6f]/60 text-[#ffd7dd]"
            }`}
          >
            {toast.text}
          </div>
        </div>
      )}

      <main className="max-w-3xl mx-auto px-4 pt-4 space-y-4">
        {/* Controles globales rápidos */}
        <section className="dossier-card rounded-2xl p-4 space-y-3">
          <div className="flex flex-wrap gap-2">
            <button
              disabled={busy}
              onClick={() => {
                if (
                  confirm(
                    "¿Pasar al DÍA 2? Se recargarán 5 fichas a todos los invitados vivos y se enviará aviso."
                  )
                ) {
                  runAction(
                    { action: "set_day", day: 2, resetCoins: true },
                    "¡Día 2 activado y 5 fichas recargadas!"
                  );
                }
              }}
              className={`px-3 py-2 rounded-xl text-xs font-medium border transition cursor-pointer ${
                gameState.current_day === 2
                  ? "bg-[#c9a24b] text-[#14110b] border-[#e2c278]"
                  : "bg-[#141620] border-[#c9a24b]/35 text-[#e2c278] hover:bg-[#1e2130]"
              }`}
            >
              🌅 Pasar a Día 2 (5 fichas)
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
                className="px-3 py-2 rounded-xl text-xs border border-[#c9a24b]/25 bg-[#141620] text-[#b5a78c] cursor-pointer"
              >
                Volver a Día 1
              </button>
            )}

            <button
              disabled={busy}
              onClick={() =>
                runAction(
                  { action: "toggle_voting", votingOpen: !gameState.voting_open },
                  gameState.voting_open
                    ? "Votación cerrada."
                    : "¡Votación final abierta en todos los móviles!"
                )
              }
              className={`px-3 py-2 rounded-xl text-xs font-medium border transition cursor-pointer ${
                gameState.voting_open
                  ? "bg-emerald-900/60 border-emerald-400/60 text-emerald-100"
                  : "bg-[#8b1e2d]/30 border-[#c12f42]/50 text-[#f7b2bc]"
              }`}
            >
              <Gavel className="w-3.5 h-3.5 inline mr-1.5" />
              {gameState.voting_open ? "Votación ABIERTA" : "Abrir Votación Final"}
            </button>

            <button
              onClick={() => setShowSolution((v) => !v)}
              className="px-3 py-2 rounded-xl text-xs border border-[#c9a24b]/25 bg-[#141620] text-[#b5a78c] hover:text-[#f6eedc] inline-flex items-center gap-1.5 cursor-pointer"
            >
              {showSolution ? (
                <EyeOff className="w-3.5 h-3.5" />
              ) : (
                <Eye className="w-3.5 h-3.5" />
              )}
              Solución
            </button>
          </div>

          {showSolution && (
            <div className="rounded-xl bg-[#2a0e16]/70 border border-[#e65c6f]/45 p-3 text-xs text-[#fde2e6] space-y-1">
              <p className="font-serif text-[11px] uppercase tracking-wider text-[#ff9aa9]">
                Sobre Lacrado (Solo Árbitros)
              </p>
              <p>
                <strong>Asesino:</strong> {SOLUTION.suspect} (ORO-02)
              </p>
              <p>
                <strong>Arma:</strong> {SOLUTION.weapon}
              </p>
              <p>
                <strong>Sitio:</strong> {SOLUTION.site}
              </p>
              <p>
                <strong>Móvil:</strong> {SOLUTION.motive}
              </p>
            </div>
          )}

          {/* Anuncio global */}
          <form
            onSubmit={(e) => {
              e.preventDefault();
              runAction(
                { action: "announce", message: announcementText },
                "Aviso enviado a todos los móviles."
              );
              setAnnouncementText("");
            }}
            className="flex gap-2"
          >
            <input
              type="text"
              placeholder="Enviar aviso a todos los móviles..."
              value={announcementText}
              onChange={(e) => setAnnouncementText(e.target.value)}
              className="flex-1 rounded-xl bg-[#0e1017] border border-[#c9a24b]/25 px-3 py-2 text-xs text-[#f6eedc] placeholder:text-[#5c5448] focus:outline-none focus:border-[#e2c278]"
            />
            <button
              type="submit"
              disabled={busy}
              className="px-3.5 py-2 rounded-xl bg-[#c9a24b]/20 border border-[#c9a24b]/45 text-[#e2c278] text-xs font-medium inline-flex items-center gap-1.5 cursor-pointer"
            >
              <Megaphone className="w-3.5 h-3.5" />
              Avisar
            </button>
          </form>
        </section>

        {/* ============================================================ */}
        {/* TAB 1: JUGADORES (FICHAS, MUERTES, SECRETOS, NOMBRES) */}
        {/* ============================================================ */}
        {activeTab === "jugadores" && (
          <div className="space-y-3">
            {players.map((p) => {
              const expanded = expandedPlayerId === p.id;
              const abilityUsed =
                gameState.current_day === 1
                  ? p.ability_used_day1
                  : p.ability_used_day2;

              return (
                <article
                  key={p.id}
                  className={`dossier-card rounded-2xl p-4 space-y-3 ${
                    !p.is_alive ? "opacity-75 border-[#e65c6f]/40" : ""
                  }`}
                >
                  <div className="flex items-start justify-between gap-2">
                    <div className="min-w-0">
                      <div className="flex flex-wrap items-center gap-1.5">
                        <span className="font-mono text-[11px] font-bold px-2 py-0.5 rounded bg-[#0c0e14] border border-[#c9a24b]/40 text-[#e2c278]">
                          {p.code}
                        </span>
                        {p.is_killer && (
                          <span className="text-[10px] font-mono uppercase px-2 py-0.5 rounded bg-[#8b1e2d] text-[#fde2e6] inline-flex items-center gap-1">
                            <Flame className="w-3 h-3" /> Asesino
                          </span>
                        )}
                        {!p.is_alive && (
                          <span className="text-[10px] font-mono uppercase px-2 py-0.5 rounded bg-[#3a0d16] text-[#ff9aa9] inline-flex items-center gap-1">
                            <Skull className="w-3 h-3" /> Muerto
                          </span>
                        )}
                      </div>
                      <h3 className="font-serif text-sm sm:text-base font-bold text-[#f6eedc] mt-1">
                        {p.role_name}
                      </h3>
                    </div>

                    {/* Botón Vivo / Muerto */}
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
                      className={`px-2.5 py-1.5 rounded-xl text-[11px] font-medium border shrink-0 cursor-pointer ${
                        p.is_alive
                          ? "bg-[#2a0e16]/60 border-[#e65c6f]/40 text-[#ff9aa9] hover:bg-[#4a1421]"
                          : "bg-emerald-950/60 border-emerald-500/40 text-emerald-300"
                      }`}
                    >
                      {p.is_alive ? "☠️ Matar" : "✨ Revivir"}
                    </button>
                  </div>

                  {/* Controles rápidos: Fichas, Secretos, Habilidad */}
                  <div className="grid grid-cols-3 gap-2">
                    {/* Fichas */}
                    <div className="rounded-xl bg-[#0f1119] border border-[#c9a24b]/20 p-2 flex flex-col items-center">
                      <span className="text-[10px] text-[#9c8f77] mb-1">
                        Fichas
                      </span>
                      <div className="flex items-center gap-2">
                        <button
                          disabled={busy || p.coins <= 0}
                          onClick={() =>
                            runAction({
                              action: "adjust_coins",
                              playerId: p.id,
                              delta: -1,
                            })
                          }
                          className="w-7 h-7 rounded-lg bg-[#1d2030] border border-[#c9a24b]/25 flex items-center justify-center text-[#f3ead8] disabled:opacity-35 cursor-pointer"
                        >
                          <Minus className="w-3.5 h-3.5" />
                        </button>
                        <span className="font-mono font-bold text-base text-[#e2c278] min-w-[1.5rem] text-center">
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
                          className="w-7 h-7 rounded-lg bg-[#1d2030] border border-[#c9a24b]/25 flex items-center justify-center text-[#f3ead8] cursor-pointer"
                        >
                          <Plus className="w-3.5 h-3.5" />
                        </button>
                      </div>
                    </div>

                    {/* Secretos validados */}
                    <div className="rounded-xl bg-[#0f1119] border border-[#c9a24b]/20 p-2 flex flex-col items-center">
                      <span className="text-[10px] text-[#9c8f77] mb-1">
                        Secretos
                      </span>
                      <div className="flex items-center gap-2">
                        <button
                          disabled={busy || p.validated_secrets <= 0}
                          onClick={() =>
                            runAction({
                              action: "adjust_secrets",
                              playerId: p.id,
                              delta: -1,
                            })
                          }
                          className="w-7 h-7 rounded-lg bg-[#1d2030] border border-[#c9a24b]/25 flex items-center justify-center text-[#f3ead8] disabled:opacity-35 cursor-pointer"
                        >
                          <Minus className="w-3.5 h-3.5" />
                        </button>
                        <span className="font-mono font-bold text-base text-[#f6eedc] min-w-[1.5rem] text-center">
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
                          className="w-7 h-7 rounded-lg bg-[#1d2030] border border-[#c9a24b]/25 flex items-center justify-center text-[#f3ead8] cursor-pointer"
                        >
                          <Plus className="w-3.5 h-3.5" />
                        </button>
                      </div>
                    </div>

                    {/* Habilidad */}
                    <button
                      disabled={busy}
                      onClick={() =>
                        runAction({
                          action: "toggle_ability",
                          playerId: p.id,
                          day: gameState.current_day,
                        })
                      }
                      className={`rounded-xl border p-2 flex flex-col items-center justify-center text-center cursor-pointer ${
                        abilityUsed
                          ? "bg-[#1a1820] border-[#575045]/40 text-[#9c8f77]"
                          : "bg-emerald-950/40 border-emerald-500/35 text-emerald-300"
                      }`}
                    >
                      <Sparkles className="w-3.5 h-3.5 mb-0.5" />
                      <span className="text-[10px] font-medium">
                        {abilityUsed ? "Usada" : "Lista"} (D{gameState.current_day})
                      </span>
                    </button>
                  </div>

                  {/* Nombre real del amigo + Desplegable pistas/secreto */}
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
                        if ((nameDrafts[p.id] || "") !== (p.player_real_name || "")) {
                          runAction({
                            action: "set_player_name",
                            playerId: p.id,
                            realName: nameDrafts[p.id] || "",
                          });
                        }
                      }}
                      className="flex-1 rounded-lg bg-[#0d0f16] border border-[#c9a24b]/20 px-2.5 py-1.5 text-xs text-[#f3ead8] placeholder:text-[#5c5448] focus:outline-none focus:border-[#c9a24b]/50"
                    />
                    <button
                      onClick={() =>
                        setExpandedPlayerId(expanded ? null : p.id)
                      }
                      className="px-3 py-1.5 rounded-lg bg-[#191c28] border border-[#c9a24b]/25 text-[11px] text-[#e2c278] cursor-pointer"
                    >
                      {expanded
                        ? "Ocultar"
                        : `Detalles (${(p.clues || []).length})`}
                    </button>
                  </div>

                  {expanded && (
                    <div className="pt-2 border-t border-[#c9a24b]/15 space-y-2.5 text-xs">
                      <div className="rounded-xl bg-[#0e1017] p-2.5 border border-[#c9a24b]/15">
                        <span className="text-[10px] uppercase tracking-wider text-[#c9a24b] block">
                          Secreto personal:
                        </span>
                        <p className="text-[#d2c5ae] mt-0.5">{p.secret}</p>
                      </div>

                      <div className="space-y-1.5">
                        <p className="text-[10px] uppercase tracking-wider text-[#c9a24b]">
                          Pistas asignadas ({(p.clues || []).length}):
                        </p>
                        {(p.clues || []).map((c) => (
                          <div
                            key={c.id}
                            className="flex items-start justify-between gap-2 rounded-xl bg-[#0e1017] p-2.5 border border-[#c9a24b]/15"
                          >
                            <div className="min-w-0">
                              <div className="flex items-center gap-1.5">
                                <span className="font-mono font-bold text-[#e2c278]">
                                  {c.id}
                                </span>
                                <span className="text-[10px] px-1.5 py-0.5 rounded bg-[#1b1e2b] text-[#b5a78c]">
                                  {c.access_type === "owned"
                                    ? "En mano"
                                    : "Solo vista"}
                                </span>
                                {c.is_humo && (
                                  <span className="text-[10px] px-1.5 py-0.5 rounded bg-[#4a2b10] text-amber-300">
                                    HUMO
                                  </span>
                                )}
                              </div>
                              <p className="text-[11px] text-[#c7baa3] mt-1">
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
                              className="p-1.5 rounded-lg text-[#9c8f77] hover:text-[#ff8f9f] cursor-pointer"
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
        )}

        {/* ============================================================ */}
        {/* TAB 2: VENTANILLA (ENTREGAR PISTAS AL AZAR O MANUAL) */}
        {/* ============================================================ */}
        {activeTab === "ventanilla" && (
          <div className="space-y-4">
            {/* Selector de jugador y modo */}
            <section className="dossier-card rounded-2xl p-4 space-y-3">
              <h2 className="font-serif text-sm uppercase tracking-wider text-[#e2c278] flex items-center gap-2">
                <Dice5 className="w-4 h-4" />
                Ventanilla Rápida (Al azar por categoría)
              </h2>

              <div>
                <label className="block text-[11px] uppercase tracking-wider text-[#9c8f77] mb-1">
                  ¿A qué invitado atiendes?
                </label>
                <select
                  value={selectedPlayerId}
                  onChange={(e) => setSelectedPlayerId(Number(e.target.value))}
                  className="w-full rounded-xl bg-[#0e1017] border border-[#c9a24b]/35 px-3 py-2.5 text-xs text-[#f6eedc]"
                >
                  {players.map((p) => (
                    <option key={p.id} value={p.id}>
                      {p.code} — {p.role_name}
                      {p.player_real_name ? ` (${p.player_real_name})` : ""} · 🪙{" "}
                      {p.coins}
                    </option>
                  ))}
                </select>
              </div>

              <div className="grid grid-cols-2 gap-2">
                <button
                  onClick={() => setVentanillaMode("view")}
                  className={`py-2.5 rounded-xl text-xs font-medium border cursor-pointer ${
                    ventanillaMode === "view"
                      ? "bg-[#c9a24b] text-[#14110b] border-[#e2c278]"
                      : "bg-[#0f1119] border-[#c9a24b]/25 text-[#b5a78c]"
                  }`}
                >
                  👁️ Ver (1 ficha)
                </button>
                <button
                  onClick={() => setVentanillaMode("buy")}
                  className={`py-2.5 rounded-xl text-xs font-medium border cursor-pointer ${
                    ventanillaMode === "buy"
                      ? "bg-[#8b1e2d] text-[#fde2e6] border-[#e65c6f]"
                      : "bg-[#0f1119] border-[#c9a24b]/25 text-[#b5a78c]"
                  }`}
                >
                  🏷️ Comprar y Tachar (2)
                </button>
              </div>

              <label className="flex items-center gap-2 text-xs text-[#d2c5ae] cursor-pointer">
                <input
                  type="checkbox"
                  checked={deductCoins}
                  onChange={(e) => setDeductCoins(e.target.checked)}
                  className="accent-[#c9a24b] w-4 h-4"
                />
                Descontar fichas automáticamente al entregar
              </label>

              {/* Botones de las 4 categorías */}
              <div className="grid grid-cols-2 gap-2 pt-1">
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
                            }) en modo ${
                              ventanillaMode === "buy" ? "COMPRADA" : "VISTA"
                            }.`
                          );
                        }
                      }}
                      className="rounded-xl bg-[#161926] hover:bg-[#202436] border border-[#c9a24b]/40 p-3 text-left transition disabled:opacity-40 cursor-pointer"
                    >
                      <p className="font-serif text-sm font-bold text-[#f6eedc]">
                        {cat}
                      </p>
                      <p className="text-[11px] text-[#c9a24b] mt-0.5">
                        {availCount} disponibles
                      </p>
                    </button>
                  );
                })}
              </div>

              {/* Expediente de víctima */}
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
                className="w-full py-2.5 px-4 rounded-xl bg-[#2a0e16]/70 border border-[#e65c6f]/45 text-xs font-medium text-[#ffd0d7] disabled:opacity-40 cursor-pointer"
              >
                ☠️ Ver pista al azar del Expediente de Víctima ({victimFolderCount}{" "}
                disponibles · 1 ficha)
              </button>
            </section>

            {/* Crear pista o rumor personalizado (Astrólogo / improvisación) */}
            <section className="dossier-card rounded-2xl p-4 space-y-3">
              <button
                type="button"
                onClick={() => setShowCreateClue((v) => !v)}
                className="w-full flex items-center justify-between text-left cursor-pointer"
              >
                <span className="font-serif text-sm uppercase tracking-wider text-[#e2c278] flex items-center gap-2">
                  <Plus className="w-4 h-4" />
                  Crear Pista / Rumor Personalizado
                </span>
                <span className="text-xs text-[#9c8f77]">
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
                      "Pista/rumor personalizado creado."
                    );
                    if (res?.ok) {
                      setNewClueText("");
                      setShowCreateClue(false);
                    }
                  }}
                  className="space-y-3 pt-2 border-t border-[#c9a24b]/15"
                >
                  <div className="grid grid-cols-2 gap-2">
                    <select
                      value={newClueCategory}
                      onChange={(e) => setNewClueCategory(e.target.value)}
                      className="rounded-xl bg-[#0e1017] border border-[#c9a24b]/30 px-3 py-2 text-xs text-[#f6eedc]"
                    >
                      {["Arma", "Sitio", "Móvil", "Sospechoso"].map((c) => (
                        <option key={c} value={c}>
                          Categoría: {c}
                        </option>
                      ))}
                    </select>

                    <button
                      type="button"
                      onClick={() => setNewClueIsHumo((v) => !v)}
                      className={`rounded-xl border px-3 py-2 text-xs font-medium cursor-pointer ${
                        newClueIsHumo
                          ? "bg-amber-950/70 border-amber-500/45 text-amber-200"
                          : "bg-emerald-950/70 border-emerald-500/45 text-emerald-200"
                      }`}
                    >
                      {newClueIsHumo ? "Tipo: HUMO / Rumor" : "Tipo: REAL"}
                    </button>
                  </div>

                  <textarea
                    rows={3}
                    placeholder="Escribe el texto de la pista o el rumor falso del Astrólogo..."
                    value={newClueText}
                    onChange={(e) => setNewClueText(e.target.value)}
                    className="w-full rounded-xl bg-[#0e1017] border border-[#c9a24b]/25 p-3 text-xs text-[#f6eedc] placeholder:text-[#5c5448]"
                  />

                  <label className="flex items-center gap-2 text-xs text-[#d2c5ae] cursor-pointer">
                    <input
                      type="checkbox"
                      checked={newClueSendDirect}
                      onChange={(e) => setNewClueSendDirect(e.target.checked)}
                      className="accent-[#c9a24b] w-4 h-4"
                    />
                    Enviar directamente al invitado seleccionado arriba
                  </label>

                  <button
                    type="submit"
                    disabled={busy || !newClueText.trim()}
                    className="w-full py-2.5 rounded-xl bg-[#c9a24b] text-[#14110b] font-serif font-semibold text-xs uppercase tracking-wider disabled:opacity-40 cursor-pointer"
                  >
                    Guardar y Crear Pista
                  </button>
                </form>
              )}
            </section>

            {/* Lista Maestra manual (P-01 a P-30 + I-01 a I-20) */}
            <section className="dossier-card rounded-2xl p-4 space-y-3">
              <h3 className="font-serif text-sm uppercase tracking-wider text-[#e2c278]">
                Lista Maestra (Entrega Manual / Robos / Intercambios)
              </h3>

              <div className="flex flex-wrap gap-1.5">
                {["Arma", "Sitio", "Móvil", "Sospechoso", "Caso", "Secreto"].map(
                  (cat) => (
                    <button
                      key={cat}
                      onClick={() => setClueCategoryFilter(cat)}
                      className={`px-2.5 py-1 rounded-lg text-[11px] border cursor-pointer ${
                        clueCategoryFilter === cat
                          ? "bg-[#c9a24b] text-[#14110b] border-[#e2c278]"
                          : "bg-[#0f1119] border-[#c9a24b]/20 text-[#b5a78c]"
                      }`}
                    >
                      {cat}
                    </button>
                  )
                )}
              </div>

              <div className="space-y-2">
                {clues
                  .filter((c) => c.category === clueCategoryFilter)
                  .map((c) => (
                    <div
                      key={c.id}
                      className={`rounded-xl p-3 border text-xs space-y-2 ${
                        c.is_bought
                          ? "bg-[#1a1316]/70 border-[#e65c6f]/30 opacity-70"
                          : "bg-[#0f1119] border-[#c9a24b]/20"
                      }`}
                    >
                      <div className="flex items-center justify-between gap-2">
                        <div className="flex items-center gap-1.5 flex-wrap">
                          <span className="font-mono font-bold text-[#e2c278]">
                            {c.id}
                          </span>
                          {c.is_humo ? (
                            <span className="text-[10px] px-1.5 py-0.5 rounded bg-amber-950/80 border border-amber-500/40 text-amber-300">
                              HUMO
                            </span>
                          ) : (
                            <span className="text-[10px] px-1.5 py-0.5 rounded bg-emerald-950/70 border border-emerald-500/35 text-emerald-300">
                              REAL
                            </span>
                          )}
                          {c.is_bought && (
                            <span className="text-[10px] px-1.5 py-0.5 rounded bg-[#8b1e2d] text-[#fde2e6]">
                              TACHADA
                            </span>
                          )}
                          {c.in_victim_folder && (
                            <span className="text-[10px] px-1.5 py-0.5 rounded bg-[#3a0d16] text-[#ff9aa9]">
                              EXP. VÍCTIMA
                            </span>
                          )}
                        </div>
                      </div>

                      <p
                        className={`text-[#e7dcc7] leading-relaxed ${
                          c.is_bought ? "line-through text-[#9c8f77]" : ""
                        }`}
                      >
                        {c.text}
                      </p>

                      {editingClueId === c.id && (
                        <div className="space-y-2 pt-2 border-t border-[#c9a24b]/15">
                          <textarea
                            rows={2}
                            value={editClueText}
                            onChange={(e) => setEditClueText(e.target.value)}
                            className="w-full rounded-lg bg-[#090b10] border border-[#c9a24b]/35 p-2 text-xs text-[#f6eedc]"
                          />
                          <div className="flex items-center justify-between gap-2">
                            <label className="flex items-center gap-1.5 text-[11px] text-[#d2c5ae]">
                              <input
                                type="checkbox"
                                checked={editClueIsHumo}
                                onChange={(e) =>
                                  setEditClueIsHumo(e.target.checked)
                                }
                                className="accent-[#c9a24b]"
                              />
                              Es Humo
                            </label>
                            <div className="flex gap-1.5">
                              <button
                                type="button"
                                onClick={() => setEditingClueId(null)}
                                className="px-2.5 py-1 rounded-lg bg-[#1c1f2e] text-[11px] text-[#b5a78c] cursor-pointer"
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
                                className="px-2.5 py-1 rounded-lg bg-[#c9a24b] text-[#14110b] font-semibold text-[11px] cursor-pointer"
                              >
                                Guardar
                              </button>
                            </div>
                          </div>
                        </div>
                      )}

                      <div className="flex flex-wrap gap-1.5 pt-1">
                        <button
                          disabled={busy}
                          onClick={() =>
                            runAction(
                              {
                                action: "grant_clue",
                                playerId: selectedPlayerId,
                                clueId: c.id,
                                mode: "view",
                                deductCoins,
                              },
                              `Pista ${c.id} enviada (Solo vista).`
                            )
                          }
                          className="px-2.5 py-1.5 rounded-lg bg-[#1a1d2b] border border-[#c9a24b]/30 text-[11px] text-[#e2c278] cursor-pointer"
                        >
                          Dar Vista
                        </button>
                        {c.source === "ventanilla" && !c.is_bought && (
                          <button
                            disabled={busy}
                            onClick={() =>
                              runAction(
                                {
                                  action: "grant_clue",
                                  playerId: selectedPlayerId,
                                  clueId: c.id,
                                  mode: "buy",
                                  deductCoins,
                                },
                                `Pista ${c.id} COMPRADA y tachada.`
                              )
                            }
                            className="px-2.5 py-1.5 rounded-lg bg-[#8b1e2d]/40 border border-[#e65c6f]/45 text-[11px] text-[#ffd0d7] cursor-pointer"
                          >
                            Comprar y Tachar
                          </button>
                        )}
                        <button
                          disabled={busy}
                          onClick={() =>
                            runAction(
                              {
                                action: "grant_clue",
                                playerId: selectedPlayerId,
                                clueId: c.id,
                                mode: "gift",
                                deductCoins: false,
                              },
                              `Pista ${c.id} entregada en mano (0 fichas).`
                            )
                          }
                          className="px-2.5 py-1.5 rounded-lg bg-emerald-950/50 border border-emerald-500/35 text-[11px] text-emerald-300 cursor-pointer"
                        >
                          Dar en mano (0)
                        </button>
                        <button
                          type="button"
                          onClick={() => {
                            setEditingClueId(c.id);
                            setEditClueText(c.text);
                            setEditClueIsHumo(Boolean(c.is_humo));
                          }}
                          className="px-2 py-1.5 rounded-lg bg-[#191c28] border border-[#c9a24b]/20 text-[11px] text-[#b5a78c] inline-flex items-center gap-1 cursor-pointer"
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
                            className="px-2 py-1.5 rounded-lg bg-[#2a0e16] border border-[#e65c6f]/40 text-[11px] text-[#ff9aa9] cursor-pointer"
                          >
                            Borrar
                          </button>
                        )}
                      </div>
                    </div>
                  ))}
              </div>
            </section>
          </div>
        )}

        {/* ============================================================ */}
        {/* TAB 3: VOTACIÓN Y RANKING DE GANADORES */}
        {/* ============================================================ */}
        {activeTab === "votacion" && (
          <div className="space-y-4">
            <section className="dossier-card rounded-2xl p-4 space-y-3">
              <div className="flex items-center justify-between">
                <h2 className="font-serif text-sm uppercase tracking-wider text-[#e2c278] flex items-center gap-2">
                  <Crown className="w-4 h-4" />
                  Papeletas Recibidas ({scoredAccusations.length})
                </h2>
              </div>

              {scoredAccusations.length === 0 ? (
                <p className="text-xs text-[#9c8f77] py-4 text-center">
                  Todavía no ha entregado nadie su acusación final.
                </p>
              ) : (
                <div className="space-y-3">
                  {scoredAccusations.map((entry, idx) => {
                    const isPerfect =
                      entry.hits === 4 &&
                      entry.player.is_alive &&
                      !entry.player.is_killer;

                    return (
                      <div
                        key={entry.player.id}
                        className={`rounded-xl p-3.5 border space-y-2 ${
                          isPerfect && idx === 0
                            ? "bg-emerald-950/40 border-emerald-400/60"
                            : "bg-[#0f1119] border-[#c9a24b]/20"
                        }`}
                      >
                        <div className="flex items-center justify-between gap-2">
                          <div>
                            <p className="font-serif text-sm font-bold text-[#f6eedc]">
                              {isPerfect && idx === 0 ? "🏆 " : ""}
                              {entry.player.role_name}
                              {entry.player.player_real_name
                                ? ` (${entry.player.player_real_name})`
                                : ""}
                            </p>
                            <p className="text-[11px] text-[#9c8f77]">
                              Secretos: {entry.player.validated_secrets} · En
                              mano: {entry.ownedCount} · Fichas:{" "}
                              {entry.player.coins}
                            </p>
                          </div>
                          <span
                            className={`font-mono text-xs font-bold px-2.5 py-1 rounded-lg ${
                              entry.hits === 4
                                ? "bg-emerald-500/20 text-emerald-300 border border-emerald-500/40"
                                : "bg-[#1c1f2e] text-[#b5a78c]"
                            }`}
                          >
                            {entry.hits}/4
                          </span>
                        </div>

                        <div className="grid grid-cols-2 gap-1.5 text-[11px]">
                          <p
                            className={
                              entry.acc.suspect === SOLUTION.suspect
                                ? "text-emerald-300"
                                : "text-[#d99aa4]"
                            }
                          >
                            <strong>Asesino:</strong> {entry.acc.suspect}
                          </p>
                          <p
                            className={
                              entry.acc.weapon === SOLUTION.weapon
                                ? "text-emerald-300"
                                : "text-[#d99aa4]"
                            }
                          >
                            <strong>Arma:</strong> {entry.acc.weapon}
                          </p>
                          <p
                            className={
                              entry.acc.site === SOLUTION.site
                                ? "text-emerald-300"
                                : "text-[#d99aa4]"
                            }
                          >
                            <strong>Sitio:</strong> {entry.acc.site}
                          </p>
                          <p
                            className={
                              entry.acc.motive === SOLUTION.motive
                                ? "text-emerald-300"
                                : "text-[#d99aa4]"
                            }
                          >
                            <strong>Móvil:</strong> {entry.acc.motive}
                          </p>
                        </div>
                      </div>
                    );
                  })}
                </div>
              )}
            </section>
          </div>
        )}

        {/* ============================================================ */}
        {/* TAB 4: REGISTRO DE ACTIVIDAD Y REINICIO */}
        {/* ============================================================ */}
        {activeTab === "registro" && (
          <div className="space-y-4">
            <section className="dossier-card rounded-2xl p-4 space-y-2.5">
              <h2 className="font-serif text-sm uppercase tracking-wider text-[#e2c278] flex items-center gap-2">
                <History className="w-4 h-4" />
                Últimos Movimientos (Árbitros)
              </h2>
              <div className="space-y-1.5">
                {activityLog.map((item) => (
                  <div
                    key={item.id}
                    className="rounded-xl bg-[#0f1119] border border-[#c9a24b]/15 px-3 py-2 text-xs text-[#d2c5ae] flex items-start justify-between gap-2"
                  >
                    <span>{item.message}</span>
                    <span className="font-mono text-[10px] text-[#7a705d] shrink-0">
                      {new Date(item.created_at).toLocaleTimeString("es-ES", {
                        hour: "2-digit",
                        minute: "2-digit",
                      })}
                    </span>
                  </div>
                ))}
              </div>
            </section>

            <section className="rounded-2xl bg-[#240b12]/70 border border-[#e65c6f]/40 p-4 space-y-2.5">
              <h3 className="font-serif text-xs uppercase tracking-wider text-[#ff9aa9] flex items-center gap-2">
                <RotateCcw className="w-4 h-4" />
                Zona de Pruebas / Reinicio
              </h3>
              <p className="text-xs text-[#e5b8c0] leading-relaxed">
                Devuelve la partida al Día 1 con 5 fichas, todos vivos, pistas
                iniciales restauradas y libretas vacías (conserva los nombres
                reales de los amigos).
              </p>
              <button
                type="button"
                disabled={busy}
                onClick={() => {
                  if (
                    confirm(
                      "⚠️ ¿Seguro que quieres REINICIAR TODA LA PARTIDA a cero?"
                    ) &&
                    confirm("Confirmación final: se borrarán libretas, votos y pistas compradas.")
                  ) {
                    runAction(
                      { action: "reset_game" },
                      "Partida reiniciada a cero correctamente."
                    );
                  }
                }}
                className="w-full py-2.5 rounded-xl bg-[#8b1e2d] hover:bg-[#a62639] text-[#fde2e6] text-xs font-semibold uppercase tracking-wider cursor-pointer"
              >
                Reiniciar Partida a Cero
              </button>
            </section>
          </div>
        )}
      </main>

      {/* Barra inferior de navegación Admin */}
      <nav className="fixed bottom-0 inset-x-0 z-30 bg-[#0d0f16]/95 backdrop-blur-md border-t border-[#c9a24b]/25 px-2 pt-2 safe-bottom">
        <div className="max-w-3xl mx-auto grid grid-cols-4 gap-1">
          {(
            [
              { id: "jugadores", label: "Invitados", icon: Users },
              { id: "ventanilla", label: "Ventanilla", icon: ScrollText },
              {
                id: "votacion",
                label: `Urna (${scoredAccusations.length})`,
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
