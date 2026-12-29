---
target: rutas-santa-rosa/src/views/AccesoView.vue (pantalla /acceso)
total_score: 28
max_score: 40
na_heuristics: 
p0_count: 1
p1_count: 2
target_identity: "file:C:\\Users\\57320\\Desktop\\NATIVE\\rutas-santa-rosa\\src\\views\\AccesoView.vue"
target_fingerprint: "sha256:997df9e845ca455d5c331ae541a68e81d053f6ec11cf61891fd5048e7b974f53"
target_path: "C:\\Users\\57320\\Desktop\\NATIVE\\rutas-santa-rosa\\src\\views\\AccesoView.vue"
timestamp: 2026-12-23T15-29-45Z
slug: rutas-santa-rosa-src-views-accesoview-vue
---
# Critique · Pantalla de acceso `/acceso` (`AccesoView.vue`)

**Fecha:** 2026-06-24 · **Modo:** Operate (tarea: entrar con correo y contraseña)
**Aislamiento:** Evaluación A (revisión de diseño) y Evaluación B (detector + navegador) ejecutadas como subagentes separados, sin verse entre sí.

## Veredicto de especificidad del diseño

**Específico y por encima de la media — con una salvedad.** El marco es claramente de NATIVE: kicker mono con filete, titular Bricolage de 56 px con acento en Instrument Serif itálica («*a la casa.*»), sello punteado rotado −8°, microcopy mono en mayúsculas, papel cálido `#f8f5f2` con textura de curvas de nivel, tarjeta blanca con sombra suave y pie editorial oscuro. Nada de plantilla genérica.

La salvedad: **el widget de auth en sí es el estándar** (icono+label, botón píldora a ancho completo, separador «o bien», botón Google), y la cabecera completa del sitio (6 enlaces + Publicar + 4 iconos) compite con una tarea de 2 campos. El sabor de marca está, pero también el ruido.

## Heurísticas de Nielsen

| # | Heurística | Pts | Problema clave |
|---|---|---|---|
| 1 | Visibilidad del estado del sistema | 3 | «Entrando…/Creando…» y `aria-busy` existen, pero no se explica por qué «Entrar» y «Google» están muertos al cargar. |
| 2 | Correspondencia con el mundo real | 4 | «Entra a la casa», Ley 1581 en lenguaje llano, «Tú eliges cómo». |
| 3 | Control y libertad del usuario | 2 | **No existe «Olvidé mi contraseña» en todo el proyecto** (grep: 0 resultados). |
| 4 | Consistencia y estándares | 4 | Reutiliza `s-page-head`, `.btn`, `.s-field`, foco global turquesa, `autocomplete` correcto. |
| 5 | Prevención de errores | 2 | El gate de la casilla corta la acción sin aviso previo; el copy de error habla de «crear la cuenta» también al entrar. |
| 6 | Reconocimiento en vez de recordar | 3 | Labels, placeholders, hint visibles; el modo entrar/crear se autodescribe. |
| 7 | Flexibilidad y eficiencia | 2 | El camino rápido (Google) está apagado sin etiqueta; no hay atajo para «no recuerdo mi clave». |
| 8 | Diseño estético y minimalista | 3 | Tarea clara con jerarquía, pero 6 enlaces + Publicar + 4 iconos + 3 promesas + footer gigante rodean un form de 2 campos. |
| 9 | Ayuda a reconocer/diagnosticar/recuperar errores | 2 | `s-error` con `role="alert>` bien, pero sin error por campo, sin causa en los botones muertos y sin recuperación. |
| 10 | Ayuda y documentación | 3 | Política en pestaña nueva, regla de contraseña, 3 promesas; falta contexto para el botón Google apagado. |

**Total: 28 / 40**

## Carga cognitiva (checklist de 8) — 4 fallos

1. Número de decisiones/elementos — **FALLO** (nav + sello + 7 controles + 3 microtextos + footer).
2. Jargon — **parcial** (la casilla de Ley 1581 es densa aunque está explicada).
3. Memoria/recordar datos — OK.
4. Estados visibles — **FALLO** (dos botones deshabilitados sin razón).
5. Modo entrar vs crear — OK.
6. Distracciones — **FALLO** (6 enlaces + Publicar + badge «4» en una pantalla de acceso).
7. Progresividad — OK.
8. Recuperación de errores — **FALLO** (sin «olvidé mi contraseña», sin errores inline).

**Recorrido emocional:** *Acogida* («Entra a la casa» + sello) → *Fricción* (el primer clic en «Entrar» no hace nada) → *Desconfianza* («¿está roto?») → *Alivio* (marcas la casilla y el botón cobra vida) → *Compromiso* (pie: «Tu contraseña no sale de tu dispositivo»). El usuario nuevo **falla su primer intento por diseño**, justo en el momento de mayor fragilidad.

## Fortalezas

1. Identidad de marca muy lograda y coherente con el resto de la app.
2. Excelente semántica y accesibilidad base: `label for/id`, `autocomplete`, `inputmode`, `aria-label`, `role="alert"`, `aria-busy`, foco visible turquesa 2 px, targets de 44–50 px, contraste del botón 4.76:1.
3. Responsive sin desbordamiento: verificado 320/390/1280 → `scrollWidth == innerWidth`; inputs a 16 px en móvil (anti-zoom iOS).

## Problemas prioritarios

**P0 · Los dos botones de acción están deshabilitados sin explicar la causa**
Al cargar, `.ac-submit` y `.ac-google` salen `disabled` hasta marcar la casilla (medido en pantalla: `true`). Un clic que no responde se percibe como bug.
*Arreglo:* quitar `!acepta` del `:disabled` de ambos y hacer cumplir la regla en `enviar()`/`conGoogle()` mostrando `sesion.error`, con copy según el modo («Para entrar necesitamos tu autorización (Ley 1581)»). Alternativa mínima: hint visible «Marca la casilla de Ley 1581 para poder entrar» con `aria-describedby`.

**P1 · No existe recuperación de contraseña**
Ni ruta, ni enlace, ni flujo en todo `src/`. Usuarios bloqueados de forma permanente.
*Arreglo:* fila `label + «¿Olvidaste tu contraseña?»` en el campo de clave; mientras la ruta no exista, `mailto:` de soporte.

**P1 · Asimetría real en desktop: 560 px de vacío junto a la tarjeta**
La tarjeta ocupa x=43→663 dentro de un contenedor de 1180; la derecha queda vacía y `.ac-foot` se estira a 1180. No incomoda la alineación izquierda: incomoda **la falta de contrapeso**.
*Arreglo:* centrar la columna (ver respuesta directa) o grid de 2 columnas que llene el ancho editorial.

**P2 · La cabecera completa compite con la tarea**
6 enlaces + Publicar + 4 iconos (badge «4» incluido) sobre un form de 2 campos.
*Arreglo:* variante quieta de `SiteHeader` en `/acceso` (solo logo + tema); mínimo viable: ocultar Publicar y el badge.

**P2 · El botón Google apagado no dice por qué, y el copy del guard es incoherente**
`.ac-google:disabled{opacity:.5}` sin etiqueta; el guard emite «…para **crear la cuenta**» también al entrar.
*Arreglo:* si `!sesion.disponible`, `aria-disabled` + «Próximamente» en vez de `disabled`; unificar el copy del guard.

**P3 · Microtipografía de 9 px en instrucciones esenciales**
`.s-hint` («Usa al menos 8 caracteres»), `.ac-ver` y `.ac-foot` a 9 px.
*Arreglo:* `.s-hint{font-size:11px}`, `.ac-ver{font-size:10.5px}`; reservar 9 px a decoración pura.

## Banderas rojas de personas

- **Sam (no técnico):** pulsa «Entrar» → no pasa nada; pulsa «Google» → no pasa nada; no relaciona la casilla con el botón. **Cierra la pestaña creyendo que la app está caída.** Con el P0 aplicado el fallo desaparece.
- **Riley (accesibilidad):** al tabular, los dos targets principales llegan `disabled` → se los salta sin anuncio de la causa; la regla de contraseña está a 9 px.
- **Casey (móvil, una mano):** el sello de 88 px invade la fila del titular; el form mide 607 px de alto y el scroll total llega a 1988 px; el checkbox de 17 px es el único target por debajo de 44 px.

## Evidencia del detector (Evaluación B)

- **CLI:** limpio (0 hallazgos de código).
- **Navegador en vivo:** `undersized-ui-text` ×2 (9,5 px en «Santa Rosa de Cabal» y kicker «Cuenta · NATIVE»), `italic-serif-display` ×2 (h1 56 px y h2 del pie), `overused-font` (Instrument Sans 67 %), `kicker-above-heading` (eyebrow del CTA de pie).
- **Falsos positivos probables:** el h2 del pie (alcance de la regla es el hero), el kicker del pie (patrón deliberado) y el 67 % de fuente (métrica agregada).

## Observaciones menores

- CSS muerto: `.ac-code`, `.ac-enviado` y `.ac-input .s-field` (selector que nunca coincide).
- `.ac-check--previa{margin-top:20px}` se suma al `gap:15px` del flex → 35 px reales.
- La «G» en círculo es sustituto casero del logo de Google; si llega el OAuth, mejor el SVG oficial.
- `theme-color` = `#fffefe` mientras esta página es papel `#f8f5f2`.
- El error de consentimiento es hoy casi inalcanzable (los botones ya vienen deshabilitados), o sea que **la razón no se muestra nunca**.

## Preguntas provocativas

1. Si el usuario nuevo falla su primer clic por diseño, ¿cuántos se van antes de descubrir que la casilla era la llave?
2. ¿La portada de la casa debería tener la misma densidad que un formulario de 2 campos, o la cabecera completa está aquí por inercia del layout compartido?
3. ¿Qué es peor para la confianza en una pantalla de Ley 1581: un botón apagado sin explicación, o un botón que funciona y explica la norma en el momento exacto en que hace falta?

## Respuesta directa: ¿centrar o no centrar?

**Sí, hay que centrar — pero se centra la *columna*, no el texto y no solo la tarjeta.** El problema no es la alineación izquierda en sí (es el estilo de casa, coherente con todas las vistas `s-page-head`), sino que **la tarjeta de 620 px vive dentro de un contenedor de 1180 px y deja 560 px de hueco muerto a su derecha**, con el pie de confianza estirado a 1180 debajo. Eso se lee como desequilibrio, no como intención.

*Cómo exactamente:* envolver header, panel y `.ac-foot` en una columna de `max-width:720px; margin-inline:auto`, con `.ac-panel` y `.ac-foot` a `max-width:100%`. A 1280 px la columna queda de x≈280 a x≈1000, el sello salta al borde derecho de la columna (no de la pantalla) y desaparece el vacío. En 390 px no cambia nada. **Nunca** centrar labels ni texto dentro de los campos, ni pasar todo a `text-align:center`.

*Alternativa (conservar el ancho editorial de 1180):* no centrar, **llenar** — grid a ≥1024 px `minmax(0,620px) minmax(0,1fr)`, tarjeta a la izquierda y a la derecha el sello + las 3 promesas + una ilustración, para que la alineación izquierda se lea como decisión.

*Lo que no haría:* centrar solo la tarjeta dejando header y pie a 1180 (crea una escalera de tres ejes), ni justificar todo al centro.
