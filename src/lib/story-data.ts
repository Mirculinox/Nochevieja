export const STORY_CASE = {
  manorName: "Cortijo La Viña de las Estrellas",
  location: "Cómpeta, Málaga",
  date: "Nochevieja · 31 de diciembre",
  victimName: "Don Aurelio de Valdepeñas y Larios",
  victimTitle: "Excéntrico mecenas, coleccionista y anfitrión",
  openingQuote:
    "«Brindemos por el año que termina… porque el 2 de enero saldrán a la luz ciertas verdades que alguien en esta mesa preferiría dejar enterradas.»",
  synopsis: [
    "Diez invitados de la más pintoresca aristocracia contemporánea fueron convocados a pasar la Nochevieja y el Año Nuevo en el aislado Cortijo La Viña de las Estrellas, encaramado en las lomas de Cómpeta.",
    "La velada transcurría entre copas de vino dulce reserva, espumas de «alta cocina» y conversaciones cargadas de doble filo. A las 23:30, Don Aurelio reunió a todos en el Salón para un brindis previo a las uvas que heló más de una sonrisa.",
    "Apenas veinte minutos después, el estruendo de los primeros cohetes y petardos del pueblo retumbó contra los muros blancos del cortijo. La perra Kala, muerta de miedo, corrió a refugiarse debajo de la mesa del Comedor. Durante diez minutos exactos, el ruido exterior tapó cualquier sonido dentro de la casa.",
    "Cuando dieron las doce campanadas, la luz parpadeó durante un segundo. Al encenderse de nuevo, Don Aurelio yacía sin vida sobre la alfombra del Salón, rodeado de las doce uvas desparramadas. La cancela de la finca sigue cerrada desde la tarde: el asesino es uno de los diez invitados… y puede volver a matar una vez al día.",
  ],
  timeline: [
    {
      time: "21:30",
      title: "La Cena de Gala",
      detail:
        "Se sirve la cena de Nochevieja en el Comedor entre reproches velados, chismes y copas de vino dulce de Cómpeta.",
    },
    {
      time: "23:30",
      title: "El Brindis de las Verdades",
      detail:
        "Don Aurelio brinda en el Salón, perdona en broma las deudas de póker y advierte que el 2 de enero destapará un asunto grave.",
    },
    {
      time: "23:45",
      title: "Dispersión por el Cortijo",
      detail:
        "Los invitados se reparten entre Cocina, Comedor, Terraza, Baño y pasillos antes de las campanadas. El anfitrión se ausenta brevemente.",
    },
    {
      time: "23:50 – 00:00",
      title: "La Franja Crítica (Los Petardos)",
      detail:
        "Estallan los petardos en Cómpeta. Kala se esconde temblando bajo la mesa del Comedor. Es la única ventana en la que pudo cometerse el crimen sin que nadie oyera el golpe.",
      critical: true,
    },
    {
      time: "00:01",
      title: "El Hallazgo en el Salón",
      detail:
        "Tras un apagón de un segundo con las campanadas, Don Aurelio aparece sin vida en el Salón. Nadie ha salido de la finca.",
    },
  ],
  rooms: [
    {
      name: "Salón",
      desc: "Estancia principal donde apareció el cadáver con las doce uvas. Conecta directamente con la puerta de la Bodega y el pasillo.",
    },
    {
      name: "Bodega",
      desc: "Contigua al Salón. Guarda barricas de vino dulce, trofeos de la vendimia y recuerdos antiguos de la finca.",
    },
    {
      name: "Comedor",
      desc: "Mesa larga preparada para el cotillón y las uvas. Refugio de Kala debajo del mantel durante los petardos.",
    },
    {
      name: "Cocina",
      desc: "Dominio de sifones, humo frío y bandejas de uvas en plena ebullición antes de medianoche.",
    },
    {
      name: "Terraza / Jardín",
      desc: "Mirador abierto hacia el pueblo de Cómpeta y los fuegos artificiales de la medianoche.",
    },
    {
      name: "Baño / Lavadero",
      desc: "Zona interior de servicio con lavabo, grifería y acceso discreto desde el pasillo.",
    },
  ],
} as const;
