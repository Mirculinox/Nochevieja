export const STORY_CASE = {
  manorName: "Cortijo La Viña de las Estrellas",
  location: "Cómpeta, Málaga",
  date: "Nochevieja · 31 de diciembre",
  victimName: "Don Aurelio de Valdepeñas y Larios",
  victimTitle: "Excéntrico mecenas, coleccionista y vuestro anfitrión",
  openingQuote:
    "«Brindemos por el año que termina… porque el 2 de enero saldrán a la luz ciertas verdades que alguien en esta mesa preferiría dejar enterradas.»",
  synopsis: [
    "Diez invitados de la más pintoresca aristocracia contemporánea fuisteis convocados a pasar la Nochevieja y el Año Nuevo en el aislado Cortijo La Viña de las Estrellas, encaramado en las lomas de Cómpeta.",
    "Vuestra velada transcurría entre copas de vino dulce reserva, espumas de «alta cocina» y conversaciones cargadas de doble filo. A las 23:30, Don Aurelio os reunió a todos en el Salón para un brindis previo a las uvas que heló más de una sonrisa.",
    "Apenas veinte minutos después, el estruendo de los primeros cohetes y petardos del pueblo retumbó contra los muros blancos del cortijo. La perra Kala, muerta de miedo, corrió a refugiarse debajo de la mesa del Comedor. Durante diez minutos exactos, el ruido exterior tapó cualquier sonido dentro de la casa.",
    "Cuando dieron las doce campanadas, la luz parpadeó durante un segundo. Al encenderse de nuevo, encontrasteis a Don Aurelio sin vida sobre la alfombra del Salón, rodeado de las doce uvas desparramadas. La cancela de la finca sigue cerrada desde la tarde: el asesino es uno de vosotros… y puede volver a matar una vez al día.",
  ],
  timeline: [
    {
      time: "21:30",
      title: "La Cena de Gala",
      detail:
        "Compartisteis la cena de Nochevieja en el Comedor entre reproches velados, chismes y copas de vino dulce de Cómpeta.",
    },
    {
      time: "23:30",
      title: "El Brindis de las Verdades",
      detail:
        "Don Aurelio brindó con vosotros en el Salón, perdonó en broma las deudas de póker y os advirtió que el 2 de enero destaparía un asunto grave.",
    },
    {
      time: "23:45",
      title: "Dispersión por el Cortijo",
      detail:
        "Os repartisteis por las distintas estancias de la casa antes de las campanadas. Vuestro anfitrión se ausentó brevemente.",
    },
    {
      time: "23:50 – 00:00",
      title: "La Franja Crítica (Los Petardos)",
      detail:
        "Estallaron los petardos en Cómpeta mientras Kala se escondía temblando bajo la mesa del Comedor. Es la única ventana en la que pudo cometerse el crimen sin que ninguno de vosotros oyera nada sospechoso.",
      critical: true,
    },
    {
      time: "00:01",
      title: "El Hallazgo en el Salón",
      detail:
        "Tras un apagón de un segundo con las campanadas, Don Aurelio apareció sin vida ante vosotros en el Salón. Nadie ha salido de la finca.",
    },
  ],
  rooms: [
    {
      name: "Salón",
      image: "/images/rooms/salon.jpg",
      desc: "Estancia principal de la casa, presidida por la chimenea y los retratos antiguos. Aquí apareció el cadáver con las doce uvas.",
    },
    {
      name: "Bodega",
      image: "/images/rooms/bodega.jpg",
      desc: "Estancia fresca de piedra y madera donde descansan las barricas, las reservas de vino y recuerdos familiares del cortijo.",
    },
    {
      name: "Comedor",
      image: "/images/rooms/comedor.jpg",
      desc: "Mesa larga preparada para el cotillón y las uvas. Refugio de Kala debajo del mantel durante los petardos.",
    },
    {
      name: "Cocina",
      image: "/images/rooms/cocina.jpg",
      desc: "Estancia de fogones, despensa y bandejas en plena actividad antes de la medianoche.",
    },
    {
      name: "Terraza / Jardín",
      image: "/images/manor-competa.jpg",
      desc: "Mirador exterior abierto hacia las lomas de Cómpeta y los fuegos artificiales del pueblo.",
    },
    {
      name: "Baño / Lavadero",
      image: "",
      desc: "Zona interior de aseo y lavadero con acceso discreto desde el pasillo central.",
    },
  ],
} as const;
