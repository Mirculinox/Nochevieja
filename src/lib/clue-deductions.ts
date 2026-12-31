import type { MarkStatus, NotebookData, RoomNotebookEntry } from "@/lib/types";

interface DeductionEffect {
  discardWeapons?: string[];
  suspectWeapons?: string[];
  discardSites?: string[];
  suspectSites?: string[];
  discardMotives?: string[];
  suspectMotives?: string[];
  discardSuspects?: string[];
  suspectSuspects?: string[];
  roomGuests?: Record<string, number[]>;
  roomNotes?: Record<string, string>;
  suspectNotes?: Record<string, string>;
}

const CLUE_EFFECTS: Record<string, DeductionEffect> = {
  // Pistas iniciales (I-01 a I-20)
  "I-01": {
    discardWeapons: ["Botella de Vino Dulce de Cómpeta Reserva"],
  },
  "I-03": {
    discardMotives: ["Herencia y Título"],
  },
  "I-05": {
    discardSites: ["Salón"],
    roomNotes: { Salón: "Marcas de arrastre desde la estancia contigua" },
  },
  "I-06": {
    roomGuests: { "Terraza / Jardín": [3, 10] },
    discardSuspects: [
      "Arquitecto/a de Castillos Hinchables de Lujo",
      "Astrólogo/a de la Alta Sociedad",
    ],
  },
  "I-07": {
    discardMotives: ["Traición Sentimental"],
  },
  "I-09": {
    discardWeapons: ["Sable de Caballería", "Abrecartas de Marfil y Oro"],
  },
  "I-10": {
    suspectNotes: {
      "Cerrajero/a de Cajas Fuertes Reales":
        "Esguince fuerte en muñeca derecha",
    },
  },
  "I-11": {
    roomGuests: { Comedor: [4, 6] },
    discardSites: ["Comedor"],
    discardSuspects: [
      "Cronista de Ecos de Sociedad",
      "Notario/a de Causas Perdidas",
    ],
    roomNotes: { Comedor: "Mantel intacto, solo Kala debajo" },
  },
  "I-13": {
    discardWeapons: ["Sable de Caballería"],
  },
  "I-15": {
    discardSites: ["Terraza / Jardín"],
  },
  "I-17": {
    roomGuests: { Cocina: [1, 9] },
    discardSuspects: [
      "Catador/a de Aguas Minerales",
      "Chef de Cocina Molecular con Espumas",
    ],
  },
  "I-19": {
    discardMotives: ["Deuda de Juego"],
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
    suspectWeapons: ["Trofeo de Oro de la Vendimia de Cómpeta"],
  },
  "P-05": {
    discardWeapons: ["Abrecartas de Marfil y Oro"],
  },
  "P-06": {
    suspectWeapons: ["Trofeo de Oro de la Vendimia de Cómpeta"],
    roomNotes: { Bodega: "Falta el Trofeo de Oro de su peana" },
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
    suspectSites: ["Bodega"],
    roomNotes: { Bodega: "Astillas de mármol blanco y lámpara tumbada" },
  },
  "P-12": {
    suspectSites: ["Bodega"],
    roomNotes: { Bodega: "Marca de arrastre directa al Salón" },
  },
  "P-13": {
    discardSites: ["Terraza / Jardín"],
  },
  "P-14": {
    roomGuests: { "Baño / Lavadero": [5] },
    roomNotes: { "Baño / Lavadero": "Chaqueta del Embalsamador con vino" },
  },

  // Ventanilla — Móvil
  "P-16": {
    discardMotives: ["Chantaje Escandaloso"],
  },
  "P-17": {
    suspectMotives: ["Estafa / Encubrimiento"],
  },
  "P-18": {
    suspectMotives: ["Estafa / Encubrimiento"],
    roomNotes: { Bodega: "Certificado de arte falso quemado en papelera" },
  },
  "P-19": {
    discardMotives: ["Venganza Personal"],
  },
  "P-20": {
    discardMotives: ["Herencia y Título"],
  },
  "P-21": {
    suspectMotives: ["Estafa / Encubrimiento"],
  },
  "P-22": {
    discardMotives: ["Traición Sentimental", "Venganza Personal"],
  },

  // Ventanilla — Sospechoso
  "P-23": {
    suspectSuspects: ["Tasador/a de Antigüedades Dudosas"],
    roomNotes: { Bodega: "Fibra de guante blanco de arte en el pestillo" },
  },
  "P-24": {
    suspectSuspects: ["Tasador/a de Antigüedades Dudosas"],
    suspectNotes: {
      "Tasador/a de Antigüedades Dudosas": "Mintió: nunca entró al Comedor",
    },
  },
  "P-25": {
    discardSuspects: ["Embalsamador/a de Mascotas Aristocráticas"],
  },
  "P-26": {
    roomGuests: { "Terraza / Jardín": [3, 10] },
    discardSuspects: [
      "Arquitecto/a de Castillos Hinchables de Lujo",
      "Astrólogo/a de la Alta Sociedad",
    ],
  },
  "P-27": {
    roomGuests: { Cocina: [1, 9] },
    discardSuspects: [
      "Catador/a de Aguas Minerales",
      "Chef de Cocina Molecular con Espumas",
    ],
  },
  "P-28": {
    discardSuspects: ["Cerrajero/a de Cajas Fuertes Reales"],
    suspectNotes: {
      "Cerrajero/a de Cajas Fuertes Reales":
        "Imposible levantar peso por lesión",
    },
  },
  "P-29": {
    discardSuspects: ["Heredero/a Arruinado/a"],
    suspectNotes: {
      "Heredero/a Arruinado/a": "Al teléfono con el banco (23:48-00:01)",
    },
  },
};

function mergeMark(
  current: MarkStatus | undefined,
  incoming: MarkStatus
): MarkStatus {
  // Never downgrade a user's explicit "suspect" mark to "discarded" automatically
  if (current === "suspect" && incoming === "discarded") return "suspect";
  return incoming;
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
    for (const w of eff.suspectWeapons || []) {
      if (nb.weapons![w] !== "suspect") {
        nb.weapons![w] = "suspect";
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
    for (const m of eff.suspectMotives || []) {
      if (nb.motives![m] !== "suspect") {
        nb.motives![m] = "suspect";
        changes++;
      }
    }

    for (const s of eff.discardSuspects || []) {
      const next = mergeMark(nb.suspects![s], "discarded");
      if (nb.suspects![s] !== next) {
        nb.suspects![s] = next;
        changes++;
      }
    }
    for (const s of eff.suspectSuspects || []) {
      if (nb.suspects![s] !== "suspect") {
        nb.suspects![s] = "suspect";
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
    for (const site of eff.suspectSites || []) {
      const r = ensureRoom(site);
      if (r.status !== "suspect") {
        r.status = "suspect";
        nb.rooms![site] = r;
        nb.sites![site] = "suspect";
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
      if (!r.note) {
        r.note = noteText;
        nb.rooms![roomName] = r;
        changes++;
      }
    }

    for (const [suspectName, noteText] of Object.entries(
      eff.suspectNotes || {}
    )) {
      if (!nb.suspectNotes![suspectName]) {
        nb.suspectNotes![suspectName] = noteText;
        changes++;
      }
    }
  }

  return { notebook: nb, changesCount: changes };
}
