export const SUSPECTS = [
  { name: "Catador/a de Aguas Minerales", motives: "Venganza / Estafa" },
  { name: "Tasador/a de Antigüedades Dudosas", motives: "Estafa / Deuda" },
  { name: "Arquitecto/a de Castillos Hinchables de Lujo", motives: "Deuda / Venganza" },
  { name: "Cronista de Ecos de Sociedad", motives: "Chantaje / Traición" },
  { name: "Embalsamador/a de Mascotas Aristocráticas", motives: "Estafa / Venganza" },
  { name: "Notario/a de Causas Perdidas", motives: "Herencia / Chantaje" },
  { name: "Heredero/a Arruinado/a", motives: "Herencia / Deuda" },
  { name: "Cerrajero/a de Cajas Fuertes Reales", motives: "Deuda / Estafa" },
  { name: "Chef de Cocina Molecular con Espumas", motives: "Venganza / Traición" },
  { name: "Astrólogo/a de la Alta Sociedad", motives: "Chantaje / Herencia" },
] as const;

export const WEAPONS = [
  {
    name: "Candelabro de Plata Maciza",
    type: "Contundente",
    image: "/images/weapons/candelabro.jpg",
  },
  {
    name: "Trofeo de Oro de la Vendimia de Cómpeta",
    type: "Contundente",
    image: "/images/weapons/trofeo.jpg",
  },
  {
    name: "Sable de Caballería",
    type: "Afilada",
    image: "/images/weapons/sable.jpg",
  },
  {
    name: "Abrecartas de Marfil y Oro",
    type: "Afilada",
    image: "/images/weapons/abrecartas.jpg",
  },
  {
    name: "Frasco de Láudano Vintage",
    type: "Tóxica",
    image: "/images/weapons/laudano.jpg",
  },
  {
    name: "Botella de Vino Dulce de Cómpeta Reserva",
    type: "Tóxica",
    image: "/images/weapons/vino.jpg",
  },
] as const;

export const ROOM_IMAGES: Record<string, string> = {
  Salón: "/images/rooms/salon.jpg",
  Bodega: "/images/rooms/bodega.jpg",
  Comedor: "/images/rooms/comedor.jpg",
  Cocina: "/images/rooms/cocina.jpg",
  "Terraza / Jardín": "/images/manor-competa.jpg",
};

export const SITES = [
  "Cocina",
  "Salón",
  "Comedor",
  "Bodega",
  "Terraza / Jardín",
  "Baño / Lavadero",
] as const;

export const MOTIVES = [
  "Deuda de Juego",
  "Chantaje Escandaloso",
  "Herencia y Título",
  "Venganza Personal",
  "Estafa / Encubrimiento",
  "Traición Sentimental",
] as const;

export const VENTANILLA_CATEGORIES = [
  "Arma",
  "Sitio",
  "Móvil",
  "Sospechoso",
] as const;

export const SOLUTION = {
  suspect: "Tasador/a de Antigüedades Dudosas",
  weapon: "Trofeo de Oro de la Vendimia de Cómpeta",
  site: "Bodega",
  motive: "Estafa / Encubrimiento",
} as const;

export const ACTIONS_REFERENCE = [
  {
    name: "Ver pista en ventanilla",
    cost: "1 ficha",
    desc: "Eliges 1 categoría desde tu pestaña Pistas y lees 1 pista al azar. Al verla, decides si la dejas libre o pagas +1 ficha para comprarla y tacharla.",
  },
  {
    name: "Comprar y tachar pista vista",
    cost: "+1 ficha",
    desc: "Tras ver una pista de ventanilla, puedes aportar 1 ficha más para quedártela en mano y tacharla para que nadie más pueda sacarla.",
  },
  {
    name: "Ver pista de un muerto",
    cost: "1 ficha",
    desc: "Lees 1 pista al azar del «Expediente de Víctima» en ventanilla.",
  },
  {
    name: "Intercambio cerrado (1×1)",
    cost: "1 ficha c/u",
    desc: "Dos jugadores os enseñáis o cambiáis 1 pista real en privado (verdad literal).",
  },
  {
    name: "Exigir dato con verdad",
    cost: "2 fichas",
    desc: "Pregunta cerrada sobre pistas en mano o paradero. Nunca identidad. El Asesino puede mentir en coartadas.",
  },
  {
    name: "Reclamar secreto ajeno",
    cost: "1 ficha",
    desc: "Si aciertas ante un árbitro, le robas 1 pista de su mano (+1 punto de desempate). Si fallas, pierdes la ficha.",
  },
  {
    name: "Habilidad de oficio",
    cost: "Gratis (1/día)",
    desc: "Tu poder especial de personaje. Se reinicia al pasar al Día 2.",
  },
] as const;
