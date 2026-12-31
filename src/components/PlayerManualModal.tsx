"use client";

import { X } from "lucide-react";

interface PlayerManualModalProps {
  open: boolean;
  onClose: () => void;
}

export default function PlayerManualModal({
  open,
  onClose,
}: PlayerManualModalProps) {
  if (!open) return null;

  return (
    <div
      className="fixed inset-0 z-50 bg-[#080706]/85 backdrop-blur-sm flex items-end sm:items-center justify-center p-0 sm:p-4"
      onClick={onClose}
    >
      <div
        className="w-full max-w-lg max-h-[88vh] bg-[#12110f] border-t sm:border border-[#c49e58]/40 flex flex-col overflow-hidden"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Cabecera */}
        <div className="flex items-center justify-between px-5 py-4 border-b hairline shrink-0">
          <div>
            <p className="font-mono text-[9px] uppercase tracking-[0.24em] text-[#c49e58]">
              Guía Rápida · Cómpeta
            </p>
            <h2 className="font-serif text-2xl font-semibold text-[#efe6d5]">
              Manual del Invitado
            </h2>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Cerrar manual"
            className="p-2 text-[#a69a86] hover:text-[#efe6d5] cursor-pointer"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Contenido desplazable */}
        <div className="overflow-y-auto px-5 py-5 space-y-6 text-xs text-[#d4c9b6] leading-relaxed">
          {/* 1. Objetivo */}
          <section className="space-y-1.5">
            <h3 className="font-mono text-[10px] uppercase tracking-[0.22em] text-[#c49e58]">
              I. Cómo se gana
            </h3>
            <p>
              <strong className="text-[#efe6d5]">Solo hay 1 ganador.</strong>{" "}
              Puedes enviar tu <strong>Declaración Final</strong> en cualquier
              momento (solo tienes <strong>1 intento</strong> y queda sellada y
              oculta).
            </p>
            <ul className="list-disc pl-4 space-y-1 text-[#bfb39e]">
              <li>
                <strong className="text-[#efe6d5]">Gana un Inocente:</strong> el{" "}
                <strong>primero (por orden de llegada)</strong> que siga vivo y
                acierte los <strong>4 ejes exactos</strong> (Asesino + Arma +
                Sitio + Móvil).
              </li>
              <li>
                <strong className="text-[#efe6d5]">Gana el Asesino:</strong> si
                al llegar al gran final ningún inocente vivo ha acertado los 4
                ejes exactos.
              </li>
            </ul>
          </section>

          {/* 2. Fichas y Ventanilla */}
          <section className="space-y-2 pt-4 border-t hairline">
            <h3 className="font-mono text-[10px] uppercase tracking-[0.22em] text-[#c49e58]">
              II. Fichas (4 al día · No se acumulan)
            </h3>
            <p className="text-[#a69a86]">
              Hablar, teorizar, cotillear y mentir en voz alta es{" "}
              <strong className="text-[#efe6d5]">gratis</strong>. Las fichas se
              reinician a 4 al empezar el Día 2.
            </p>

            <div className="divide-y hairline border-y hairline">
              {[
                {
                  t: "Ver pista en Ventanilla",
                  c: "1 ficha",
                  d: "Desde tu pestaña Pistas, elige 1 categoría y lee 1 pista al azar. Sigue libre para los demás.",
                },
                {
                  t: "Comprar y tachar pista vista",
                  c: "+1 ficha",
                  d: "Tras ver una pista de ventanilla, paga 1 ficha extra para quedártela en mano y tacharla (nadie más podrá sacarla).",
                },
                {
                  t: "Expediente de Víctima",
                  c: "1 ficha",
                  d: "Si el Asesino mata a alguien, sus pistas pasan a esta carpeta y puedes consultar 1 al azar.",
                },
                {
                  t: "Intercambio cerrado (1×1)",
                  c: "1 ficha c/u",
                  d: "En privado, dos jugadores os enseñáis o cambiáis 1 pista real (verdad literal obligatoria).",
                },
                {
                  t: "Exigir dato con verdad",
                  c: "2 fichas",
                  d: "Pregunta cerrada a un jugador sobre sus pistas en mano o paradero (ver límites abajo).",
                },
                {
                  t: "Reclamar secreto ajeno",
                  c: "1 ficha",
                  d: "Dices ante un árbitro el secreto personal de otro invitado. Si aciertas, le robas 1 pista en mano.",
                },
                {
                  t: "Habilidad de oficio",
                  c: "Gratis (1/día)",
                  d: "Tu poder especial de personaje. Se recarga al pasar al Día 2.",
                },
              ].map((row) => (
                <div key={row.t} className="py-2">
                  <div className="flex items-baseline justify-between gap-2">
                    <span className="font-medium text-[#efe6d5]">{row.t}</span>
                    <span className="font-mono text-[10px] text-[#c49e58] shrink-0">
                      {row.c}
                    </span>
                  </div>
                  <p className="text-[11px] text-[#8a7f6d] mt-0.5">{row.d}</p>
                </div>
              ))}
            </div>
          </section>

          {/* 3. Los Secretos */}
          <section className="space-y-1.5 pt-4 border-t hairline">
            <h3 className="font-mono text-[10px] uppercase tracking-[0.22em] text-[#c49e58]">
              III. Los Secretos Personales
            </h3>
            <p>
              Cada invitado oculta un secreto vergonzoso ajeno al crimen. Al
              empezar recibes una pista anónima sobre el secreto de alguien (sin
              saber quién es).
            </p>
            <p className="text-[#bfb39e]">
              Si averiguas a quién pertenece, paga{" "}
              <strong className="text-[#efe6d5]">1 ficha</strong> ante un
              árbitro: si aciertas,{" "}
              <strong className="text-[#efe6d5]">
                le robas 1 pista en mano
              </strong>{" "}
              (desaparece de su móvil y pasa al tuyo). Si fallas, pierdes la
              ficha.
            </p>
          </section>

          {/* 4. Qué se puede y qué NO */}
          <section className="space-y-2 pt-4 border-t hairline">
            <h3 className="font-mono text-[10px] uppercase tracking-[0.22em] text-[#c49e58]">
              IV. Reglas de Oro (Qué sí y qué no)
            </h3>
            <ul className="space-y-1.5 text-[#bfb39e]">
              <li>
                <strong className="text-[#e07a84]">No enseñes tu móvil:</strong>{" "}
                las pistas privadas y tu ficha no se pueden mostrar en público.
              </li>
              <li>
                <strong className="text-[#e07a84]">
                  Prohibido preguntar identidad:
                </strong>{" "}
                ni siquiera pagando <em>Exigir dato con verdad</em> puedes
                preguntar si alguien es el Asesino o tiene la tarjeta extra.
              </li>
              <li>
                <strong className="text-[#efe6d5]">
                  Verdad literal vs. Mentiras:
                </strong>{" "}
                en intercambios y preguntas de verdad obligatoria sobre cartas
                de pista (<code>I-XX</code> / <code>P-XX</code>),{" "}
                <strong>todos dicen la verdad literal</strong>. Sobre coartadas
                o paradero, el Asesino <strong>sí puede mentir</strong>.
              </li>
              <li>
                <strong className="text-[#e07a84]">
                  Si te asesinan (Fantasmas):
                </strong>{" "}
                el Asesino puede matar 1 vez al día mediante un truco discreto
                (los árbitros lo anuncian 15–20 min después). Los eliminados no
                comercian, no votan y{" "}
                <strong>
                  tienen prohibido dar pistas o ayudar a ningún vivo
                </strong>
                .
              </li>
            </ul>
          </section>
        </div>

        {/* Pie */}
        <div className="px-5 py-3 border-t hairline shrink-0">
          <button
            type="button"
            onClick={onClose}
            className="w-full py-2.5 bg-[#c49e58] text-[#100f0d] font-serif font-semibold text-sm cursor-pointer"
          >
            Entendido
          </button>
        </div>
      </div>
    </div>
  );
}
