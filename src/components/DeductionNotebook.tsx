"use client";

import { useState } from "react";
import { MOTIVES, ROOM_IMAGES, SUSPECTS, WEAPONS } from "@/lib/game-data";
import type { MarkStatus, NotebookData, RoomNotebookEntry } from "@/lib/types";

interface DeductionNotebookProps {
  notebook: NotebookData;
  saveState: "idle" | "saving" | "saved";
  onChange: (next: NotebookData) => void;
  onSyncFromClues?: () => void;
}

type SubSection = "mapa" | "sospechosos" | "armas" | "notas";

const FLOORPLAN_ROOMS = [
  { name: "Terraza / Jardín", shortLabel: "Terraza / Jardín", hint: "Fuegos artificiales" },
  { name: "Salón", shortLabel: "Salón", hint: "Hallazgo · 00:01" },
  { name: "Bodega", shortLabel: "Bodega", hint: "Barricas y piedra" },
  { name: "Comedor", shortLabel: "Comedor", hint: "Kala bajo la mesa" },
  { name: "Baño / Lavadero", shortLabel: "Baño / Lavadero", hint: "Aseo y lavadero" },
  { name: "Cocina", shortLabel: "Cocina", hint: "Fogones y uvas" },
] as const;

function cycleStatus(current: MarkStatus | undefined): MarkStatus {
  if (!current || current === "none") return "discarded";
  if (current === "discarded") return "suspect";
  return "none";
}

export default function DeductionNotebook({
  notebook,
  saveState,
  onChange,
  onSyncFromClues,
}: DeductionNotebookProps) {
  const [subTab, setSubTab] = useState<SubSection>("mapa");
  const [selectedRoom, setSelectedRoom] = useState<string>("Salón");

  function getRoomEntry(roomName: string): RoomNotebookEntry {
    const existing = notebook.rooms?.[roomName];
    return {
      status: existing?.status ?? notebook.sites?.[roomName] ?? "none",
      guests: existing?.guests ?? [],
      note: existing?.note ?? "",
    };
  }

  function updateRoom(roomName: string, patch: Partial<RoomNotebookEntry>) {
    const current = getRoomEntry(roomName);
    const updated: RoomNotebookEntry = { ...current, ...patch };

    onChange({
      ...notebook,
      rooms: {
        ...(notebook.rooms || {}),
        [roomName]: updated,
      },
      sites: {
        ...(notebook.sites || {}),
        [roomName]: updated.status || "none",
      },
    });
  }

  function toggleGuestInRoom(roomName: string, guestId: number) {
    const entry = getRoomEntry(roomName);
    const exists = (entry.guests || []).includes(guestId);
    const nextGuests = exists
      ? (entry.guests || []).filter((id) => id !== guestId)
      : [...(entry.guests || []), guestId];
    updateRoom(roomName, { guests: nextGuests });
  }

  const activeRoomEntry = getRoomEntry(selectedRoom);

  function renderRoomBox(roomName: string, hint: string, extraClass = "") {
    const entry = getRoomEntry(roomName);
    const isSelected = selectedRoom === roomName;
    const status = entry.status || "none";
    const guests = entry.guests || [];

    return (
      <button
        key={roomName}
        type="button"
        onClick={() => setSelectedRoom(roomName)}
        className={`relative w-full min-h-[80px] p-2.5 text-left border transition flex flex-col justify-between cursor-pointer ${extraClass} ${
          isSelected
            ? "bg-[#221e18] border-[#c49e58]"
            : status === "suspect"
            ? "bg-[#261316] border-[#8f2430]"
            : status === "discarded"
            ? "bg-[#11100e] border-[#26211b] opacity-55"
            : "bg-[#171512] border-[#332c23] hover:border-[#c49e58]/45"
        }`}
      >
        <div className="flex items-start justify-between gap-1">
          <div className="min-w-0">
            <p
              className={`font-serif text-sm font-semibold leading-tight ${
                status === "discarded"
                  ? "line-through text-[#8a7f6d]"
                  : status === "suspect"
                  ? "text-[#e07a84]"
                  : "text-[#efe6d5]"
              }`}
            >
              {roomName}
            </p>
            <p className="font-mono text-[9px] text-[#6f6658] mt-0.5">{hint}</p>
          </div>
          <span
            className={`font-mono text-xs shrink-0 ${
              status === "suspect"
                ? "text-[#e07a84]"
                : status === "discarded"
                ? "text-[#6f6658]"
                : "text-[#3a3329]"
            }`}
          >
            {status === "suspect" ? "★" : status === "discarded" ? "✕" : "·"}
          </span>
        </div>

        <div className="flex items-center justify-between gap-1 pt-2">
          <div className="flex -space-x-1.5 flex-wrap">
            {guests.length === 0 ? (
              <span className="font-mono text-[9px] text-[#4a4338]">
                Sin situar
              </span>
            ) : (
              guests.map((gid) => (
                <img
                  key={gid}
                  src={`/images/characters/${gid}.jpg`}
                  alt={`Invitado ${gid}`}
                  className="w-6 h-6 rounded-full object-cover border border-[#c49e58]/80 bg-[#100f0d]"
                />
              ))
            )}
          </div>
          {entry.note && (
            <span
              className="w-1.5 h-1.5 rounded-full bg-[#c49e58] shrink-0"
              title="Tiene nota"
            />
          )}
        </div>
      </button>
    );
  }

  return (
    <div className="space-y-5 pb-4">
      {/* Sub-navegación limpia dentro de la Libreta */}
      <div className="flex items-center justify-between gap-2 border-b hairline">
        <div className="flex gap-4 overflow-x-auto">
          {(
            [
              { id: "mapa", label: "Plano" },
              { id: "sospechosos", label: "Sospechosos" },
              { id: "armas", label: "Armas y Móvil" },
              { id: "notas", label: "Notas" },
            ] as const
          ).map((t) => (
            <button
              key={t.id}
              type="button"
              onClick={() => setSubTab(t.id)}
              className={`pb-2.5 font-mono text-[10px] uppercase tracking-[0.16em] border-b-2 -mb-px whitespace-nowrap transition cursor-pointer ${
                subTab === t.id
                  ? "border-[#c49e58] text-[#efe6d5]"
                  : "border-transparent text-[#6f6658] hover:text-[#a69a86]"
              }`}
            >
              {t.label}
            </button>
          ))}
        </div>

        <span className="font-mono text-[10px] text-[#c49e58] shrink-0 pb-2">
          {saveState === "saving"
            ? "Guardando..."
            : saveState === "saved"
            ? "Guardado"
            : ""}
        </span>
      </div>

      {/* ============================================================ */}
      {/* SUB-TAB 1: PLANO INTERACTIVO DEL CORTIJO (INCÓMODOS INVITADOS) */}
      {/* ============================================================ */}
      {subTab === "mapa" && (
        <div className="space-y-5">
          <div className="flex items-start justify-between gap-3">
            <p className="text-xs text-[#a69a86] leading-relaxed">
              Toca una estancia para situar quién estuvo en los petardos (
              <span className="font-mono text-[#efe6d5]">23:50–00:00</span>).
              Las pistas nuevas se anotan solas.
            </p>
            {onSyncFromClues && (
              <button
                type="button"
                onClick={onSyncFromClues}
                className="shrink-0 px-2.5 py-1.5 border hairline font-mono text-[9px] uppercase tracking-wider text-[#c49e58] hover:bg-[#1a1712] cursor-pointer"
              >
                Auto-rellenar
              </button>
            )}
          </div>

          {/* Plano arquitectónico interactivo con puertas y pasillo central */}
          <div className="bg-[#141210] border border-[#c49e58]/35 p-3">
            <div className="flex items-center justify-between px-1 pb-2.5">
              <span className="font-mono text-[9px] uppercase tracking-[0.22em] text-[#c49e58]">
                Plano · Cortijo La Viña
              </span>
              <span className="font-mono text-[9px] uppercase tracking-wider text-[#6f6658]">
                ⇄ / ↕ Puertas
              </span>
            </div>

            {/* Nivel 1: Terraza / Jardín */}
            {renderRoomBox("Terraza / Jardín", "Fuegos artificiales")}

            {/* Puerta Terraza ↔ Salón */}
            <div className="grid grid-cols-2">
              <div className="flex flex-col items-center py-1">
                <span className="px-2 py-0.5 bg-[#100f0d] border border-[#c49e58]/45 font-mono text-[9px] uppercase tracking-wider text-[#c49e58]">
                  ↕ Puerta
                </span>
              </div>
              <div />
            </div>

            {/* Nivel 2: Salón ⇄ Bodega */}
            <div className="grid grid-cols-[1fr_auto_1fr] items-stretch">
              {renderRoomBox("Salón", "Hallazgo · 00:01")}
              <div className="flex items-center justify-center px-1">
                <span
                  title="Puerta directa Salón ↔ Bodega"
                  className="px-1.5 py-1 bg-[#100f0d] border border-[#c49e58]/55 font-mono text-[10px] text-[#c49e58]"
                >
                  ⇄
                </span>
              </div>
              {renderRoomBox("Bodega", "Barricas y piedra")}
            </div>

            {/* Puerta Salón ↔ Pasillo Central */}
            <div className="grid grid-cols-2">
              <div className="flex justify-center py-1">
                <span className="font-mono text-[11px] text-[#c49e58]">↕</span>
              </div>
              <div />
            </div>

            {/* Pasillo Central */}
            <div className="border-y border-dashed border-[#c49e58]/35 bg-[#100f0d]/70 py-1.5 text-center">
              <span className="font-mono text-[9px] uppercase tracking-[0.26em] text-[#8a7f6d]">
                Pasillo Central
              </span>
            </div>

            {/* Puertas Pasillo ↔ Comedor y Baño/Lavadero */}
            <div className="grid grid-cols-2">
              <div className="flex justify-center py-1">
                <span className="font-mono text-[11px] text-[#c49e58]">↕</span>
              </div>
              <div className="flex justify-center py-1">
                <span className="font-mono text-[11px] text-[#c49e58]">↕</span>
              </div>
            </div>

            {/* Nivel 3: Comedor | Baño / Lavadero */}
            <div className="grid grid-cols-2 gap-2.5">
              {renderRoomBox("Comedor", "Kala bajo la mesa")}
              {renderRoomBox("Baño / Lavadero", "Aseo y lavadero")}
            </div>

            {/* Puerta Comedor ↔ Cocina */}
            <div className="grid grid-cols-2">
              <div className="flex justify-center py-1">
                <span className="px-2 py-0.5 bg-[#100f0d] border border-[#c49e58]/45 font-mono text-[9px] uppercase tracking-wider text-[#c49e58]">
                  ↕ Puerta
                </span>
              </div>
              <div />
            </div>

            {/* Nivel 4: Cocina */}
            {renderRoomBox("Cocina", "Fogones y uvas")}
          </div>

          {/* Panel de edición rápida de la estancia seleccionada */}
          <div className="border-t hairline pt-4 space-y-4">
            {ROOM_IMAGES[selectedRoom] ? (
              <div className="relative h-28 overflow-hidden portrait-frame bg-[#161412]">
                <img
                  src={ROOM_IMAGES[selectedRoom]}
                  alt={selectedRoom}
                  className={`w-full h-full object-cover ${
                    activeRoomEntry.status === "discarded"
                      ? "grayscale opacity-60"
                      : "opacity-90"
                  }`}
                />
                <div className="absolute inset-0 bg-gradient-to-t from-[#100f0d] via-[#100f0d]/25 to-transparent" />
                <div className="absolute bottom-2.5 left-3 right-3">
                  <p className="font-mono text-[9px] uppercase tracking-[0.22em] text-[#c49e58]">
                    Estancia seleccionada
                  </p>
                  <h3 className="font-serif text-xl font-semibold text-[#efe6d5] leading-tight">
                    {selectedRoom}
                  </h3>
                </div>
              </div>
            ) : (
              <div>
                <p className="font-mono text-[9px] uppercase tracking-[0.22em] text-[#c49e58]">
                  Estancia seleccionada
                </p>
                <h3 className="font-serif text-xl font-semibold text-[#efe6d5] leading-tight">
                  {selectedRoom}
                </h3>
              </div>
            )}

            {/* Estado del sitio */}
            <div className="grid grid-cols-3 gap-1.5">
              {(
                [
                  { id: "none", label: "Sin marcar" },
                  { id: "discarded", label: "✕ Descartado" },
                  { id: "suspect", label: "★ Crimen" },
                ] as const
              ).map((opt) => (
                <button
                  key={opt.id}
                  type="button"
                  onClick={() => updateRoom(selectedRoom, { status: opt.id })}
                  className={`py-2 px-2 font-mono text-[10px] uppercase tracking-wider border transition cursor-pointer ${
                    activeRoomEntry.status === opt.id
                      ? opt.id === "suspect"
                        ? "bg-[#7c1d26] border-[#8f2430] text-[#efe6d5]"
                        : opt.id === "discarded"
                        ? "bg-[#231f1a] border-[#6f6658] text-[#efe6d5]"
                        : "bg-[#c49e58] border-[#c49e58] text-[#100f0d] font-semibold"
                      : "border hairline text-[#8a7f6d]"
                  }`}
                >
                  {opt.label}
                </button>
              ))}
            </div>

            {/* Selector visual de invitados en esta habitación */}
            <div className="space-y-2">
              <p className="font-mono text-[10px] uppercase tracking-[0.18em] text-[#a69a86]">
                ¿Quién estuvo aquí en los petardos?
              </p>
              <div className="grid grid-cols-5 gap-2">
                {SUSPECTS.map((s, idx) => {
                  const guestId = idx + 1;
                  const pinned = (activeRoomEntry.guests || []).includes(guestId);
                  const shortName = s.name.split(" ")[0].replace("/a", "");
                  return (
                    <button
                      key={s.name}
                      type="button"
                      onClick={() => toggleGuestInRoom(selectedRoom, guestId)}
                      className={`flex flex-col items-center p-1 border transition cursor-pointer ${
                        pinned
                          ? "border-[#c49e58] bg-[#c49e58]/15"
                          : "border-transparent opacity-55 hover:opacity-90"
                      }`}
                    >
                      <img
                        src={`/images/characters/${guestId}.jpg`}
                        alt={s.name}
                        className="w-10 h-10 object-cover border border-[#c49e58]/30"
                      />
                      <span className="font-mono text-[9px] text-[#efe6d5] truncate w-full text-center mt-1">
                        {shortName}
                      </span>
                    </button>
                  );
                })}
              </div>
            </div>

            {/* Nota rápida de la estancia */}
            <div>
              <label className="block font-mono text-[10px] uppercase tracking-[0.18em] text-[#a69a86] mb-1">
                Nota de {selectedRoom}
              </label>
              <input
                type="text"
                placeholder="Ej: marcas de arrastre, agua rosada, puerta cerrada..."
                value={activeRoomEntry.note || ""}
                onChange={(e) =>
                  updateRoom(selectedRoom, { note: e.target.value })
                }
                className="w-full bg-[#161412] border hairline px-3 py-2 text-xs text-[#efe6d5] placeholder:text-[#574f43] focus:outline-none focus:border-[#c49e58]"
              />
            </div>
          </div>
        </div>
      )}

      {/* ============================================================ */}
      {/* SUB-TAB 2: SOSPECHOSOS */}
      {/* ============================================================ */}
      {subTab === "sospechosos" && (
        <div className="space-y-2">
          <p className="font-mono text-[10px] uppercase tracking-[0.16em] text-[#8a7f6d]">
            Toca un personaje: Normal · ✕ Descartado · ★ Sospechoso
          </p>
          <div className="divide-y hairline">
            {SUSPECTS.map((s, idx) => {
              const guestId = idx + 1;
              const status = notebook.suspects?.[s.name] || "none";
              const note = notebook.suspectNotes?.[s.name] || "";

              // Find rooms where this guest is pinned on the map
              const pinnedRooms = FLOORPLAN_ROOMS.filter((r) =>
                (getRoomEntry(r.name).guests || []).includes(guestId)
              ).map((r) => r.shortLabel);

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
                      onChange({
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
                      src={`/images/characters/${guestId}.jpg`}
                      alt={s.name}
                      className={`w-11 h-11 object-cover border border-[#c49e58]/30 shrink-0 ${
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
                        {pinnedRooms.length > 0 && (
                          <span className="text-[#c49e58]">
                            {" "}
                            · En plano: {pinnedRooms.join(", ")}
                          </span>
                        )}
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
                    placeholder="Coartada o pista..."
                    value={note}
                    onChange={(e) =>
                      onChange({
                        ...notebook,
                        suspectNotes: {
                          ...(notebook.suspectNotes || {}),
                          [s.name]: e.target.value,
                        },
                      })
                    }
                    className="mt-2 ml-14 w-[calc(100%-3.5rem)] bg-transparent border-b border-[#2c261e] py-1 text-xs text-[#d4c9b6] placeholder:text-[#4b4439] focus:outline-none focus:border-[#c49e58]/50"
                  />
                </div>
              );
            })}
          </div>
        </div>
      )}

      {/* ============================================================ */}
      {/* SUB-TAB 3: ARMAS Y MÓVILES */}
      {/* ============================================================ */}
      {subTab === "armas" && (
        <div className="space-y-6">
          <section className="space-y-2">
            <h3 className="font-mono text-[10px] uppercase tracking-[0.24em] text-[#c49e58]">
              Posibles Armas (6)
            </h3>
            <div className="divide-y hairline">
              {WEAPONS.map((w) => {
                const status = notebook.weapons?.[w.name] || "none";
                return (
                    <button
                      key={w.name}
                      type="button"
                      onClick={() =>
                        onChange({
                          ...notebook,
                          weapons: {
                            ...(notebook.weapons || {}),
                            [w.name]: cycleStatus(status),
                          },
                        })
                      }
                      className={`w-full flex items-center gap-3 py-2.5 text-left transition cursor-pointer ${
                        status === "discarded" ? "opacity-45" : ""
                      }`}
                    >
                      <img
                        src={w.image}
                        alt={w.name}
                        className={`w-12 h-12 object-cover border shrink-0 ${
                          status === "suspect"
                            ? "border-[#c49e58]"
                            : "border-[#c49e58]/30"
                        } ${status === "discarded" ? "grayscale" : ""}`}
                      />
                      <div className="min-w-0 flex-1">
                        <p
                          className={`text-sm leading-tight ${
                            status === "discarded"
                              ? "line-through text-[#8a7f6d]"
                              : status === "suspect"
                              ? "text-[#c49e58] font-medium"
                              : "text-[#efe6d5]"
                          }`}
                        >
                          {w.name}
                        </p>
                        <p className="font-mono text-[10px] text-[#6f6658] mt-0.5">
                          {w.type}
                        </p>
                      </div>
                      <span className="font-mono text-sm w-7 text-center text-[#c49e58] shrink-0">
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

          <section className="space-y-2 pt-3 border-t hairline">
            <h3 className="font-mono text-[10px] uppercase tracking-[0.24em] text-[#c49e58]">
              Posibles Móviles (6)
            </h3>
            <div className="divide-y hairline">
              {MOTIVES.map((motive) => {
                const status = notebook.motives?.[motive] || "none";
                return (
                  <button
                    key={motive}
                    type="button"
                    onClick={() =>
                      onChange({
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
        </div>
      )}

      {/* ============================================================ */}
      {/* SUB-TAB 4: NOTAS Y SECRETOS */}
      {/* ============================================================ */}
      {subTab === "notas" && (
        <section className="space-y-3">
          <h3 className="font-mono text-[10px] uppercase tracking-[0.24em] text-[#c49e58]">
            Notas Libres y Secretos Ajenos
          </h3>
          <textarea
            rows={8}
            placeholder="Apunta aquí los secretos de otros invitados que descubras (para reclamarlos en ventanilla), contradicciones o sospechas..."
            value={notebook.generalNotes || ""}
            onChange={(e) =>
              onChange({
                ...notebook,
                generalNotes: e.target.value,
              })
            }
            className="w-full bg-[#161412] border hairline p-3.5 text-sm text-[#efe6d5] placeholder:text-[#574f43] focus:outline-none focus:border-[#c49e58]/60"
          />
        </section>
      )}
    </div>
  );
}
