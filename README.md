# El Crimen de las Campanadas en Cómpeta

Aplicación web interactiva (estilo *Incómodos Invitados*) para jugar en casa rural en Nochevieja: **10 invitados + 2 árbitros**, sincronizada en tiempo real con **Supabase** y lista para desplegar en **Vercel**.

## Códigos de acceso

| Personaje | Código |
| --- | --- |
| Catador/a de Aguas Minerales | `AGUA-01` |
| Tasador/a de Antigüedades Dudosas *(Asesino)* | `ORO-02` |
| Arquitecto/a de Castillos Hinchables de Lujo | `AIRE-03` |
| Cronista de Ecos de Sociedad | `PRENSA-04` |
| Embalsamador/a de Mascotas Aristocráticas | `MASCOTA-05` |
| Notario/a de Causas Perdidas | `ACTA-06` |
| Heredero/a Arruinado/a | `LINAJE-07` |
| Cerrajero/a de Cajas Fuertes Reales | `LLAVE-08` |
| Chef de Cocina Molecular con Espumas | `ESPUMA-09` |
| Astrólogo/a de la Alta Sociedad | `ASTRO-10` |
| **Árbitros (Admin)** | `COMPETA-ADMIN` *(o el valor de `ADMIN_CODE`)* |

## Variables de entorno (Vercel y `.env.local`)

```env
NEXT_PUBLIC_SUPABASE_URL=https://tu-proyecto.supabase.co
NEXT_PUBLIC_SUPABASE_ANON_KEY=tu_anon_key
SUPABASE_SERVICE_ROLE_KEY=tu_service_role_key
ADMIN_CODE=COMPETA-ADMIN
```

## Despliegue en Vercel

1. Sube este repositorio a GitHub.
2. En [Vercel](https://vercel.com), importa el repositorio `Nochevieja`.
3. Añade las 4 variables de entorno anteriores en **Settings → Environment Variables**.
4. Pulsa **Deploy** ¡y listo!
