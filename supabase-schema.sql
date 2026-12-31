-- ============================================================================
-- EL CRIMEN DE LAS CAMPANADAS EN CÓMPETA — Esquema y Datos Iniciales (Supabase)
-- ============================================================================
-- Instrucciones:
-- 1. Ve a tu proyecto de Supabase -> SQL Editor -> New query
-- 2. Pega todo este archivo y pulsa "Run"
-- ============================================================================

-- Limpieza previa por si necesitas reiniciar la base de datos desde cero
drop table if exists public.activity_log cascade;
drop table if exists public.player_clues cascade;
drop table if exists public.clues cascade;
drop table if exists public.players cascade;
drop table if exists public.game_state cascade;

-- 1. Estado global de la partida (única tabla legible en tiempo real por los clientes)
create table public.game_state (
  id int primary key default 1 check (id = 1),
  current_day int not null default 1 check (current_day in (1, 2)),
  voting_open boolean not null default false,
  last_announcement text,
  updated_at timestamptz not null default now()
);

-- 2. Los 10 personajes / jugadores
create table public.players (
  id int primary key,
  code text unique not null,
  role_name text not null,
  player_real_name text not null default '',
  tone text not null,
  possible_motives text not null,
  ability_name text not null,
  ability_desc text not null,
  secret text not null,
  alibis jsonb not null,
  is_killer boolean not null default false,
  killer_brief text,
  coins int not null default 4,
  ability_used_day1 boolean not null default false,
  ability_used_day2 boolean not null default false,
  is_alive boolean not null default true,
  died_at timestamptz,
  validated_secrets int not null default 0,
  personal_alert text,
  notebook jsonb not null default '{}'::jsonb,
  accusation jsonb
);

-- 3. Las 50 pistas (I-01..I-20 iniciales + P-01..P-30 ventanilla)
create table public.clues (
  id text primary key,
  source text not null check (source in ('initial', 'ventanilla')),
  category text not null check (category in ('Caso', 'Secreto', 'Arma', 'Sitio', 'Móvil', 'Sospechoso')),
  is_humo boolean not null default false,
  text text not null,
  is_bought boolean not null default false,
  bought_by_player_id int references public.players(id) on delete set null,
  in_victim_folder boolean not null default false
);

-- 4. Pistas que tiene en mano ('owned') o ha visto ('viewed') cada jugador
create table public.player_clues (
  id bigserial primary key,
  player_id int not null references public.players(id) on delete cascade,
  clue_id text not null references public.clues(id) on delete cascade,
  access_type text not null check (access_type in ('owned', 'viewed')),
  granted_at timestamptz not null default now(),
  unique (player_id, clue_id)
);

-- 5. Registro de acciones para los 2 árbitros (para coordinarse sin pisarse)
create table public.activity_log (
  id bigserial primary key,
  message text not null,
  created_at timestamptz not null default now()
);

-- ============================================================================
-- SEGURIDAD (RLS) Y REALTIME
-- ============================================================================
-- Bloqueamos acceso directo con anon_key a jugadores y pistas para que ningún
-- invitado pueda cotillear la BD desde el navegador. La web accederá vía API
-- en el servidor (Vercel) usando la service_role key.
-- Solo game_state es legible por anon_key para disparar refrescos en tiempo real.

alter table public.game_state enable row level security;
alter table public.players enable row level security;
alter table public.clues enable row level security;
alter table public.player_clues enable row level security;
alter table public.activity_log enable row level security;

create policy "Lectura publica de game_state para Realtime"
  on public.game_state
  for select
  to anon, authenticated
  using (true);

-- Activar Realtime en game_state
alter publication supabase_realtime add table public.game_state;

-- ============================================================================
-- DATOS INICIALES (SEED)
-- ============================================================================

insert into public.game_state (id, current_day, voting_open, last_announcement)
values (
  1,
  1,
  false,
  '¡Bienvenidos a la casa rural de Cómpeta! El anfitrión ha aparecido muerto en el Salón tras los petardos.'
);

-- Los 10 personajes
insert into public.players (
  id, code, role_name, tone, possible_motives,
  ability_name, ability_desc, secret, alibis, is_killer, killer_brief
) values
(
  1, 'AGUA-01', 'Catador/a de Aguas Minerales',
  'Snob extremo. Habla de sales, manantiales y desprecia el agua del grifo de la Axarquía.',
  'Venganza Personal / Estafa',
  'Paladar Fino',
  'Elige una de las 4 categorías de ventanilla (Arma, Sitio, Móvil o Sospechoso) y los árbitros te dejan ver 1 pista gratis de esa categoría.',
  'Rellenaste botellas de agua mineral alpina de 80 € con agua del grifo de la casa rural.',
  '["Estuve en la Cocina discutiendo el pH del agua con el/la Chef durante los petardos.", "Fui un momento al Baño antes de cenar a enjuagarme el paladar."]'::jsonb,
  false, null
),
(
  2, 'ORO-02', 'Tasador/a de Antigüedades Dudosas',
  'Elegante, calculador y experto en poner precio a cualquier cacharro del cortijo.',
  'Estafa / Deuda de Juego',
  'Peritaje Falsificado',
  'Envía 1 informe o rumor anónimo (verdadero o inventado a tu elección) al expediente de otro invitado a través de los árbitros para sembrar dudas o desviar sospechas.',
  'Te llevaste a escondidas una cucharilla del servicio pensando que era plata del siglo XVIII (en el mango pone «IKEA»).',
  '["Estuve en el Comedor intentando calmar a Kala debajo de la mesa cuando empezaron los petardos. (FALSA: úsala para farolear)", "Pasé por el Salón antes del brindis."]'::jsonb,
  true,
  'ERES EL ASESINO: Mataste al anfitrión en la Bodega con el Trofeo de Oro de la Vendimia de Cómpeta por Estafa / Encubrimiento aprovechando los petardos, arrastraste el cuerpo al Salón y lavaste el arma en el Baño/Lavadero. Puedes mentir libremente en charla y sobre tus coartadas (CONSEJO TÁCTICO: si notas que hubo testigos en el Comedor, improvisa otra coartada como haber estado solo en el pasillo o el Baño). Usa tus fichas para comprar y retirar pruebas peligrosas y tu habilidad para plantar rumores falsos. Puedes matar a 1 jugador por día con un truco físico discreto SIN decirle nada a la víctima: avisa en secreto a los árbitros y ellos anunciarán la muerte 15-20 min después.'
),
(
  3, 'AIRE-03', 'Arquitecto/a de Castillos Hinchables de Lujo',
  'Obsesionado con estructuras, planos, salidas y metros cuadrados.',
  'Deuda de Juego / Venganza Personal',
  'Ojo de Plano',
  'Elige 1 estancia del cortijo: los árbitros te dicen cuántas personas estuvieron realmente allí en los petardos (23:50-00:00) o si el crimen ocurrió en ella (sí o no).',
  'Tu último castillo hinchable de lujo salió volando en la boda de un marqués en Marbella y te han denunciado.',
  '["Estuve en la Terraza/Jardín viendo los fuegos artificiales de Cómpeta con el/la Astrólogo/a durante los petardos.", "Miré los techos del Salón al llegar."]'::jsonb,
  false, null
),
(
  4, 'PRENSA-04', 'Cronista de Ecos de Sociedad',
  'Cotilla aristocrático, siempre libreta en mano buscando el escándalo de Nochevieja.',
  'Chantaje Escandaloso / Traición Sentimental',
  'Chismorreo VIP',
  'Elige a otro invitado y los árbitros te dejan ver 1 pista al azar de las que tiene en mano (el objetivo no sabe cuál has visto).',
  'Te inventas el 80 % de las entrevistas que publicas y llevas meses rebuscando en la basura del anfitrión.',
  '["Estuve en el Comedor preparando el cotillón con el/la Notario/a durante los petardos.", "Me retoqué en el Baño antes de cenar."]'::jsonb,
  false, null
),
(
  5, 'MASCOTA-05', 'Embalsamador/a de Mascotas Aristocráticas',
  'Siniestro, metódico y demasiado entusiasta con los cadáveres y los químicos (Kala te mira raro).',
  'Estafa / Venganza Personal',
  'Examen Post-Mortem',
  'Pregunta a los árbitros (sí o no) si un Arma o Móvil concreto encaja con el crimen, o consulta gratis 1 pista del Expediente de Víctima si hay algún muerto.',
  'Rellenaste el caniche premiado de una condesa con espuma de sofá barato y le pusiste un ojo de botón.',
  '["Estuve solo/a en el Baño/Lavadero durante los petardos intentando quitarme una mancha de vino dulce de la chaqueta.", "Pasé por la Cocina a pedir hielo antes de cenar."]'::jsonb,
  false, null
),
(
  6, 'ACTA-06', 'Notario/a de Causas Perdidas',
  'Burocrático, solemne, habla como si levantara acta de cada uva.',
  'Herencia y Título / Chantaje Escandaloso',
  'Fe Pública',
  'Elige a dos invitados: los árbitros te confirman (sí o no) si ambos estuvieron realmente juntos en la misma estancia durante los petardos (23:50-00:00).',
  'Tienes 14 multas de aparcamiento en Málaga sin pagar y estuviste rompiendo citaciones en el baño.',
  '["Estuve en el Comedor con el/la Cronista revisando las copas de cava durante los petardos.", "Dejé mi maletín en el Salón al entrar."]'::jsonb,
  false, null
),
(
  7, 'LINAJE-07', 'Heredero/a Arruinado/a',
  'Vive de apariencias, presume de linaje pero no tiene ni para la gasolina hasta Cómpeta.',
  'Herencia y Título / Deuda de Juego',
  'Embargo Exprés',
  'Obliga a otro jugador a intercambiar 1 pista al azar contigo (no puede negarse; identidad y tarjeta de asesino no entran).',
  'Tu reloj «suizo» es una réplica de mercadillo y viniste a la casa rural solo a intentar vendérselo a otro invitado.',
  '["Estuve solo/a en el pasillo cerca del Salón durante los petardos hablando por teléfono para suplicar un préstamo.", "Fui al Salón a cotillear la decoración al llegar."]'::jsonb,
  false, null
),
(
  8, 'LLAVE-08', 'Cerrajero/a de Cajas Fuertes Reales',
  'Discreto, técnico y obsesionado con cerraduras, pestillos y seguridad.',
  'Deuda de Juego / Estafa',
  'Ganzúa Maestra',
  'Compra y tacha 1 pista de ventanilla por solo 1 ficha en lugar de 2 (o anula un intercambio 1x1 entre otros dos jugadores devolviéndoles la ficha).',
  'Te hiciste el esguince de muñeca intentando forzar la despensa del jamón de bellota sin llave.',
  '["Estuve solo/a junto a la despensa durante los petardos (puedes decir que revisabas las cerraduras de la casa).", "Comprobé la cerradura de la entrada al llegar."]'::jsonb,
  false, null
),
(
  9, 'ESPUMA-09', 'Chef de Cocina Molecular con Espumas',
  'Dramático, temperamental y defensor a muerte de su «alta cocina» de Nochevieja.',
  'Venganza Personal / Traición Sentimental',
  'Confesión en los Fogones',
  'Obliga a otro jugador a responder sí o no (verdad literal) sobre si tiene en su mano alguna pista de una categoría concreta (Arma, Sitio, Móvil, Sospechoso o Secreto).',
  'La «espuma de bogavante de autor» de la cena de Nochevieja era ensaladilla rusa de supermercado pasada por la batidora.',
  '["No salí de la Cocina durante los petardos; estuve preparando las uvas y discutiendo con el/la Catador/a.", "Llevé bandejas al Comedor antes del brindis."]'::jsonb,
  false, null
),
(
  10, 'ASTRO-10', 'Astrólogo/a de la Alta Sociedad',
  'Místico, intenso y teatral; culpa a Mercurio retrógrado del cambio de año.',
  'Chantaje Escandaloso / Herencia y Título',
  'Lectura del Destino',
  'Elige a un invitado: los árbitros te confirman (sí o no) si su coartada de los petardos es real, o te dan un indicio verdadero sobre su secreto personal.',
  'Sacas todos tus horóscopos de Año Nuevo de una app gratuita y no distingues la Osa Mayor de una farola de Cómpeta.',
  '["Estuve en la Terraza/Jardín leyendo las estrellas con el/la Arquitecto/a durante los petardos.", "Medité cinco minutos en el Baño antes de cenar."]'::jsonb,
  false, null
);

-- Las 20 pistas iniciales (I-01 a I-20)
insert into public.clues (id, source, category, is_humo, text) values
('I-01', 'initial', 'Caso', false, 'La Botella de Vino Dulce de Cómpeta Reserva sigue precintada con su lacre original; nadie la ha abierto.'),
('I-02', 'initial', 'Secreto', false, 'Viste al/a la Chef escondiendo un táper de ensaladilla rusa de supermercado detrás de los sifones de espuma.'),
('I-03', 'initial', 'Caso', false, 'El testamento definitivo ya estaba firmado desde hace meses; la muerte del anfitrión no cambia la herencia.'),
('I-04', 'initial', 'Secreto', false, 'El/La Heredero/a intentó venderte en el pasillo su reloj «suizo», pero al mirarlo de cerca viste que es una réplica barata de mercadillo.'),
('I-05', 'initial', 'Caso', false, 'El cadáver apareció en el Salón, pero hay marcas de arrastre en la alfombra que vienen de la estancia contigua.'),
('I-06', 'initial', 'Secreto', false, 'Mientras estabas en la Terraza/Jardín con el/la Astrólogo/a durante los petardos, viste que leía sus «predicciones» de una app gratuita de horóscopos y confundió la Osa Mayor con una farola.'),
('I-07', 'initial', 'Caso', false, 'La víctima no tenía ningún lío amoroso con nadie de la casa; sus cartas privadas son puro aburrimiento.'),
('I-08', 'initial', 'Secreto', false, 'Pillaste al/a la Notario/a rompiendo citaciones de 14 multas de aparcamiento impagadas en el Baño.'),
('I-09', 'initial', 'Caso', false, 'A simple vista, el cadáver no tiene cortes ni heridas punzantes de arma blanca.'),
('I-10', 'initial', 'Secreto', false, 'El/La Cerrajero/a lleva una venda bajo la manga por un esguince fuerte en la muñeca derecha y olía a jamón tras merodear la despensa cerrada.'),
('I-11', 'initial', 'Caso', false, 'Estuviste en el Comedor con el/la Cronista durante toda la franja de los petardos; el mantel y las sillas están intactos y allí solo estaba Kala temblando debajo de la mesa.'),
('I-12', 'initial', 'Secreto', false, 'Al hojear la libreta olvidada del/de la Cronista, viste entrevistas inventadas al 80 % y papeles sacados de la basura del anfitrión.'),
('I-13', 'initial', 'Caso', false, 'El Sable de Caballería del Salón está atornillado a la pared con remaches oxidados; no se puede descolgar.'),
('I-14', 'initial', 'Secreto', false, 'Pillaste al/a la Catador/a rellenando una botella de agua mineral alpina de 80 € con agua del grifo de la casa rural.'),
('I-15', 'initial', 'Caso', false, 'Los zapatos de la víctima están impecables, sin tierra, barro ni hojas de vid de la Terraza/Jardín.'),
('I-16', 'initial', 'Secreto', false, 'Viste al/a la Tasador/a guardarse a escondidas una cucharilla del servicio creyendo que era plata del XVIII, pero en el mango pone «IKEA».'),
('I-17', 'initial', 'Caso', false, 'No saliste de la Cocina en toda la franja de los petardos; estuviste discutiendo con el/la Catador/a sobre el pH del agua.'),
('I-18', 'initial', 'Secreto', false, 'El/La Embalsamador/a te confesó tras dos copas que rellenó el caniche premiado de una condesa con espuma de sofá barato y un ojo de botón.'),
('I-19', 'initial', 'Caso', false, 'En el brindis previo a las uvas, la víctima perdonó en broma todas las deudas de póker para humillar a sus amigos.'),
('I-20', 'initial', 'Secreto', false, 'Oíste al/a la Arquitecto/a quejarse por teléfono de una demanda porque su último castillo hinchable salió volando en la boda de un marqués en Marbella.');

-- Las 30 pistas de ventanilla (P-01 a P-30) repartidas en 4 categorías
insert into public.clues (id, source, category, is_humo, text) values
-- ARMA (6 reales + 2 humo)
('P-01', 'ventanilla', 'Arma', false, 'Informe toxicológico exprés: cero rastros de veneno, sedantes ni láudano en la víctima.'),
('P-02', 'ventanilla', 'Arma', false, 'La herida fatal es un traumatismo por un único golpe seco con un objeto pesado y metálico.'),
('P-03', 'ventanilla', 'Arma', false, 'El Candelabro de Plata Maciza tiene la cera fría, intacta y sin abolladuras ni señales de lavado.'),
('P-04', 'ventanilla', 'Arma', false, 'En el borde de la herida hay polvo microscópico de mármol blanco y restos de baño de oro.'),
('P-05', 'ventanilla', 'Arma', false, 'El Abrecartas de Marfil estaba guardado bajo llave en una vitrina que nadie abrió.'),
('P-06', 'ventanilla', 'Arma', false, 'El Trofeo de Oro de la Vendimia de Cómpeta no está en su peana habitual de la Bodega; alguien lo movió y lo limpió.'),
('P-07', 'ventanilla', 'Arma', false, 'El Frasco de Láudano Vintage estaba guardado en el botiquín con el tapón pegado por el polvo; lleva años sin abrirse.'),
('P-08', 'ventanilla', 'Arma', false, 'El golpe fatal se produjo con una base pesada de unos 3 kilos; descartado cualquier objeto ligero o frágil de cristal.'),

-- SITIO (5 reales + 2 humo)
('P-09', 'ventanilla', 'Sitio', false, 'En la Cocina había gente entrando y saliendo entre humo de nitrógeno y uvas; imposible matar allí.'),
('P-10', 'ventanilla', 'Sitio', false, 'En el desagüe del Baño/Lavadero hay agua rosada y jabón: allí se lavó el arma, pero no hubo lucha ni caída.'),
('P-11', 'ventanilla', 'Sitio', false, 'Detrás de un barril de la Bodega hay pequeñas astillas de mármol blanco y una lámpara tumbada.'),
('P-12', 'ventanilla', 'Sitio', false, 'El suelo de la Bodega tiene una marca de arrastre que conecta directo con la puerta del Salón.'),
('P-13', 'ventanilla', 'Sitio', false, 'Había dos invitados en la Terraza/Jardín viendo los fuegos artificiales de Cómpeta; imposible cometer un crimen allí sin ser visto.'),
('P-14', 'ventanilla', 'Sitio', false, 'En el Baño/Lavadero apareció la chaqueta del/de la Embalsamador/a recién enjuagada por una mancha de vino dulce, confirmando por qué estuvo allí en los petardos.'),
('P-15', 'ventanilla', 'Sitio', true, 'Una silla volcada en el Salón hizo pensar en un forcejeo allí, pero fue derribada a oscuras durante el apagón de las campanadas.'),

-- MÓVIL (5 reales + 2 humo)
('P-16', 'ventanilla', 'Móvil', false, 'El cuaderno de chismes de la víctima seguía intacto en su bolsillo; el asesino no buscaba tapar un escándalo social.'),
('P-17', 'ventanilla', 'Móvil', false, 'Un audio en el móvil de la víctima confirma que encargó un peritaje sobre tres cuadros antiguos comprados hace seis meses.'),
('P-18', 'ventanilla', 'Móvil', false, 'En la papelera de la Bodega hay restos medio quemados de un certificado de arte falsificado con la nota «Denuncia el 2 de enero».'),
('P-19', 'ventanilla', 'Móvil', false, 'Testigos del brindis confirman que nadie actuó por rencor pasado, sino por pánico a una denuncia judicial al acabar las fiestas.'),
('P-20', 'ventanilla', 'Móvil', false, 'El/La Notario/a certificó antes de la cena que el testamento era irrevocable desde el año pasado.'),
('P-21', 'ventanilla', 'Móvil', false, 'En el móvil de Don Aurelio hay un mensaje enviado a las 22:15 a su abogado: «Mañana te mando el informe pericial de los cuadros».'),
('P-22', 'ventanilla', 'Móvil', false, 'La víctima no tenía rencillas sentimentales ni familiares recientes; su único frente abierto era una operación económica de alto valor.'),

-- SOSPECHOSO (6 reales + 2 humo)
('P-23', 'ventanilla', 'Sospechoso', false, 'Una fibra de guante de algodón blanco (típico de manipular obras de arte y antigüedades) quedó en el pestillo de la Bodega.'),
('P-24', 'ventanilla', 'Sospechoso', false, 'El/La Tasador/a asegura haber estado en el Comedor calmando a Kala, pero quienes estaban allí durante los petardos confirman que jamás entró.'),
('P-25', 'ventanilla', 'Sospechoso', false, 'La única «estafa» del/de la Embalsamador/a fue rellenar un caniche con espuma; jamás vendió obras de arte a la víctima.'),
('P-26', 'ventanilla', 'Sospechoso', false, 'El/La Arquitecto/a y el/la Astrólogo/a coincidieron en la Terraza/Jardín durante los petardos; se confirman mutuamente.'),
('P-27', 'ventanilla', 'Sospechoso', false, 'El/La Catador/a no salió de la Cocina en toda la franja crítica, confirmado por el/la Chef.'),
('P-28', 'ventanilla', 'Sospechoso', false, 'Por su lesión de muñeca, el/la Cerrajero/a no pudo levantar un objeto pesado ni arrastrar un cadáver.'),
('P-29', 'ventanilla', 'Sospechoso', false, 'El registro de llamadas del/de la Heredero/a Arruinado/a confirma que estuvo al teléfono con su banco desde las 23:48 hasta las 00:01 en el pasillo.'),
('P-30', 'ventanilla', 'Sospechoso', true, 'Se encontró un botón dorado suelto junto a la puerta de la Bodega; tras revisarlo, resultó ser de una cortina vieja del cortijo.');

-- Reparto inicial de pistas (cada jugador empieza con sus 2 pistas en mano)
insert into public.player_clues (player_id, clue_id, access_type) values
(1, 'I-01', 'owned'), (1, 'I-02', 'owned'),
(2, 'I-03', 'owned'), (2, 'I-04', 'owned'),
(3, 'I-05', 'owned'), (3, 'I-06', 'owned'),
(4, 'I-07', 'owned'), (4, 'I-08', 'owned'),
(5, 'I-09', 'owned'), (5, 'I-10', 'owned'),
(6, 'I-11', 'owned'), (6, 'I-12', 'owned'),
(7, 'I-13', 'owned'), (7, 'I-14', 'owned'),
(8, 'I-15', 'owned'), (8, 'I-16', 'owned'),
(9, 'I-17', 'owned'), (9, 'I-18', 'owned'),
(10, 'I-19', 'owned'), (10, 'I-20', 'owned');

insert into public.activity_log (message)
values ('Partida inicializada: 10 personajes y 50 pistas cargadas.');
