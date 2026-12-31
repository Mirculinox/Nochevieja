import type { MarkStatus, NotebookData, RoomNotebookEntry } from "@/lib/types";

interface DeductionEffect {
  discardWeapons?: string[];
  discardSites?: string[];
  discardMotives?: string[];
  roomGuests?: Record<string, number[]>;
  roomNotes?: Record<string, string>;
  suspectNotes?: Record<string, string>;
}

/**
 * Regla de diseño del autocompletado:
 * - NUNCA marca automáticamente el culpable, arma, sitio o móvil ganador (★).
 *   La deducción final siempre la hace el jugador.
 * - Solo anota hechos objetivos y literales: descartes explícitos (✕),
 *   ubicación literal de invitados en el plano y notas breves (incluidas las
 *   pistas de humo y secretos) para que no delate qué pista es clave.
 */
const CLUE_EFFECTS: Record<string, DeductionEffect> = {
  // Pistas iniciales (I-01 a I-20)
  "I-01": {
    discardWeapons: ["Botella de Vino Dulce de Cómpeta Reserva"],
  },
  "I-02": {
    suspectNotes: {
      "Chef de Cocina Molecular con Espumas":
        "Escondió táper de ensaladilla tras los sifones",
    },
  },
  "I-03": {
    discardMotives: ["Herencia y Título"],
  },
  "I-04": {
    suspectNotes: {
      "Heredero/a Arruinado/a":
        "Intentó vender reloj «suizo» falso de mercadillo",
    },
  },
  "I-05": {
    discardSites: ["Salón"],
    roomNotes: { Salón: "Marcas de arrastre desde la estancia contigua" },
  },
  "I-06": {
    roomGuests: { "Terraza / Jardín": [3, 10] },
    suspectNotes: {
      "Astrólogo/a de la Alta Sociedad":
        "En Terraza en petardos; usa app de horóscopos",
    },
  },
  "I-07": {
    discardMotives: ["Traición Sentimental"],
  },
  "I-08": {
    suspectNotes: {
      "Notario/a de Causas Perdidas":
        "Rompió citaciones de 14 multas en el Baño",
    },
  },
  "I-09": {
    discardWeapons: ["Sable de Caballería", "Abrecartas de Marfil y Oro"],
  },
  "I-10": {
    suspectNotes: {
      "Cerrajero/a de Cajas Fuertes Reales":
        "Esguince fuerte en muñeca derecha; olía a jamón",
    },
  },
  "I-11": {
    roomGuests: { Comedor: [4, 6] },
    discardSites: ["Comedor"],
    roomNotes: { Comedor: "Mantel intacto; solo Kala bajo la mesa" },
  },
  "I-12": {
    suspectNotes: {
      "Cronista de Ecos de Sociedad":
        "Libreta con entrevistas inventadas al 80 %",
    },
  },
  "I-13": {
    discardWeapons: ["Sable de Caballería"],
  },
  "I-14": {
    suspectNotes: {
      "Catador/a de Aguas Minerales":
        "Rellenó botella alpina de 80 € con agua del grifo",
    },
  },
  "I-15": {
    discardSites: ["Terraza / Jardín"],
  },
  "I-16": {
    suspectNotes: {
      "Tasador/a de Antigüedades Dudosas":
        "Se guardó una cucharilla pensando que era plata (IKEA)",
    },
  },
  "I-17": {
    roomGuests: { Cocina: [1, 9] },
    roomNotes: { Cocina: "Catador y Chef juntos durante los petardos" },
  },
  "I-18": {
    suspectNotes: {
      "Embalsamador/a de Mascotas Aristocráticas":
        "Rellenó un caniche con espuma barata y ojo de botón",
    },
  },
  "I-19": {
    discardMotives: ["Deuda de Juego"],
  },
  "I-20": {
    suspectNotes: {
      "Arquitecto/a de Castillos Hinchables de Lujo":
        "Demandado por un castillo hinchable volador en Marbella",
    },
  },

  // Ventanilla — Arma
  "P-01": {
    discardWeapons: [
      "Frasco de Láudano Vintage",
      "Botella de Vino Dulce de Cómpeta Reserva",
    ],
  },
  "P-02": {
    discardWeapons: [
      "Sable de Caballería",
      "Abrecartas de Marfil y Oro",
      "Frasco de Láudano Vintage",
      "Botella de Vino Dulce de Cómpeta Reserva",
    ],
  },
  "P-03": {
    discardWeapons: ["Candelabro de Plata Maciza"],
  },
  "P-04": {
    roomNotes: {
      Salón: "Herida con polvo de mármol blanco y restos de baño de oro",
    },
  },
  "P-05": {
    discardWeapons: ["Abrecartas de Marfil y Oro"],
  },
  "P-06": {
    roomNotes: {
      Bodega: "El Trofeo de Oro no está en su peana; fue movido y limpiado",
    },
  },
  "P-07": {
    discardWeapons: ["Frasco de Láudano Vintage"],
  },
  "P-08": {
    discardWeapons: [
      "Sable de Caballería",
      "Abrecartas de Marfil y Oro",
      "Frasco de Láudano Vintage",
      "Botella de Vino Dulce de Cómpeta Reserva",
    ],
  },

  // Ventanilla — Sitio
  "P-09": {
    discardSites: ["Cocina"],
  },
  "P-10": {
    discardSites: ["Baño / Lavadero"],
    roomNotes: { "Baño / Lavadero": "Agua rosada: aquí se lavó el arma" },
  },
  "P-11": {
    roomNotes: { Bodega: "Astillas de mármol blanco y lámpara tumbada" },
  },
  "P-12": {
    roomNotes: { Bodega: "Marca de arrastre directa a la puerta del Salón" },
  },
  "P-13": {
    discardSites: ["Terraza / Jardín"],
  },
  "P-14": {
    roomGuests: { "Baño / Lavadero": [5] },
    roomNotes: { "Baño / Lavadero": "Chaqueta del Embalsamador con vino dulce" },
  },
  "P-15": {
    roomNotes: { Salón: "Silla volcada durante el apagón de las campanadas" },
  },

  // Ventanilla — Móvil
  "P-16": {
    discardMotives: ["Chantaje Escandaloso"],
  },
  "P-17": {
    roomNotes: { Salón: "Audio en el móvil: peritaje de 3 cuadros antiguos" },
  },
  "P-18": {
    roomNotes: {
      Bodega: "Certificado de arte falso quemado («Denuncia el 2 de enero»)",
    },
  },
  "P-19": {
    discardMotives: ["Venganza Personal"],
  },
  "P-20": {
    discardMotives: ["Herencia y Título"],
  },
  "P-21": {
    roomNotes: {
      Salón: "Mensaje al abogado (22:15): informe pericial de los cuadros",
    },
  },
  "P-22": {
    discardMotives: ["Traición Sentimental", "Venganza Personal"],
  },

  // Ventanilla — Sospechoso
  "P-23": {
    roomNotes: {
      Bodega: "Fibra de guante de algodón blanco (obras de arte) en el pestillo",
    },
  },
  "P-24": {
    suspectNotes: {
      "Tasador/a de Antigüedades Dudosas":
        "Testigos del Comedor niegan que entrase allí",
    },
  },
  "P-25": {
    suspectNotes: {
      "Embalsamador/a de Mascotas Aristocráticas":
        "Jamás vendió arte a la víctima",
    },
  },
  "P-26": {
    roomGuests: { "Terraza / Jardín": [3, 10] },
    roomNotes: { "Terraza / Jardín": "Arquitecto y Astrólogo confirmados juntos" },
  },
  "P-27": {
    roomGuests: { Cocina: [1, 9] },
    roomNotes: { Cocina: "Catador y Chef confirmados juntos" },
  },
  "P-28": {
    suspectNotes: {
      "Cerrajero/a de Cajas Fuertes Reales":
        "Por su lesión no pudo levantar peso ni arrastrar",
    },
  },
  "P-29": {
    suspectNotes: {
      "Heredero/a Arruinado/a":
        "Registro confirma llamada al banco (23:48–00:01)",
    },
  },
  "P-30": {
    roomNotes: {
      Bodega: "Botón dorado suelto en la puerta (era de una cortina vieja)",
    },
  },
};

function mergeMark(
  current: MarkStatus | undefined,
  incoming: MarkStatus
): MarkStatus {
  if (current === "suspect" && incoming === "discarded") return "suspect";
  return incoming;
}

function appendNote(existing: string | undefined, incoming: string): string {
  const cur = (existing || "").trim();
  if (!cur) return incoming;
  if (cur.includes(incoming)) return cur;
  return `${cur} · ${incoming}`;
}

export function applyCluesToNotebook(
  existing: NotebookData | null | undefined,
  clueIds: string[]
): { notebook: NotebookData; changesCount: number } {
  const nb: NotebookData = {
    ...(existing || {}),
    suspects: { ...(existing?.suspects || {}) },
    suspectNotes: { ...(existing?.suspectNotes || {}) },
    weapons: { ...(existing?.weapons || {}) },
    sites: { ...(existing?.sites || {}) },
    rooms: { ...(existing?.rooms || {}) },
    motives: { ...(existing?.motives || {}) },
  };

  let changes = 0;

  for (const cid of clueIds) {
    const eff = CLUE_EFFECTS[cid];
    if (!eff) continue;

    for (const w of eff.discardWeapons || []) {
      const next = mergeMark(nb.weapons![w], "discarded");
      if (nb.weapons![w] !== next) {
        nb.weapons![w] = next;
        changes++;
      }
    }

    for (const m of eff.discardMotives || []) {
      const next = mergeMark(nb.motives![m], "discarded");
      if (nb.motives![m] !== next) {
        nb.motives![m] = next;
        changes++;
      }
    }

    const ensureRoom = (name: string): RoomNotebookEntry => {
      const cur = nb.rooms![name];
      return {
        status: cur?.status ?? nb.sites![name] ?? "none",
        guests: [...(cur?.guests || [])],
        note: cur?.note || "",
      };
    };

    for (const site of eff.discardSites || []) {
      const r = ensureRoom(site);
      const next = mergeMark(r.status, "discarded");
      if (r.status !== next) {
        r.status = next;
        nb.rooms![site] = r;
        nb.sites![site] = next;
        changes++;
      }
    }

    for (const [roomName, guestIds] of Object.entries(eff.roomGuests || {})) {
      const r = ensureRoom(roomName);
      let added = false;
      for (const gid of guestIds) {
        if (!r.guests!.includes(gid)) {
          r.guests!.push(gid);
          added = true;
        }
      }
      if (added) {
        nb.rooms![roomName] = r;
        changes++;
      }
    }

    for (const [roomName, noteText] of Object.entries(eff.roomNotes || {})) {
      const r = ensureRoom(roomName);
      const nextNote = appendNote(r.note, noteText);
      if (nextNote !== r.note) {
        r.note = nextNote;
        nb.rooms![roomName] = r;
        changes++;
      }
    }

    for (const [suspectName, noteText] of Object.entries(
      eff.suspectNotes || {}
    )) {
      const nextNote = appendNote(nb.suspectNotes![suspectName], noteText);
      if (nextNote !== nb.suspectNotes![suspectName]) {
        nb.suspectNotes![suspectName] = nextNote;
        changes++;
      }
    }
  }

  return { notebook: nb, changesCount: changes };
}
