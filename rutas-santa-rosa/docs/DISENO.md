# Diseño de NATIVE

Referencia viva de la identidad visual del frontend: paleta, tipografía, reglas
de tema y criterios de QA. Los valores viven en `src/style.css`; este documento
explica **por qué** están así para no volver a decidirlos en cada pantalla.

## 1. Paleta

La paleta de marca son seis colores. El resto de tokens son pasos accesibles
derivados de ellos (superficies, líneas, variantes `*-ink` para texto).

| Token           | Claro     | Oscuro    | Uso                                              |
| --------------- | --------- | --------- | ------------------------------------------------ |
| `--color-paper` | `#f8f5f2` | `#121212` | Fondo de la app                                  |
| `--color-card`  | `#fffffe` | `#1b1b1b` | Superficie principal: tarjetas, hojas, paneles   |
| `--color-ink`   | `#232323` | `#f6f4f1` | Titulares (`Headline`)                           |
| `--color-ink-soft` | `#222525` | `#cfcdc8` | Párrafos (`Paragraph`)                       |
| `--color-moss`  | `#078080` | `#078080` | Acento / botón primario (`Button`)               |
| `--color-on-moss` | `#fffffe` | `#fffffe` | Etiqueta del botón turquesa (`Button text`)    |
| `--color-amber` | `#f45d48` | `#f45d48` | Secundario / premios (`Secondary`)               |

Reglas:

- **Nunca** se escribe un hex de marca directamente en un componente. Se usa el
  token (`var(--color-amber)`), porque el tema oscuro solo reasigna tokens.
- El turquesa de marca (`#078080`) **no** se usa como color de texto: sobre
  papel se queda en 4.39:1. Para texto existe `--color-moss-ink`
  (`#056464` claro / `#6fd4d1` oscuro), que pasa AA.
- Las variantes `*-ink` son siempre la versión de texto de su familia
  (`river`, `amber`, `clay`, `earth`, `alert`, `reward`).
- Los estados semánticos no se mezclan: `alert` solo para peligro, `reward`
  solo para premios, `earth` para acampada.
- Colores fijos que **no** cambian con el tema: `--color-on-dark`,
  `--color-inverse-surface`, `--color-inverse-ink`. Se usan sobre superficies
  nocturnas o píldoras claras dentro del hero.

## 2. Tipografía

Cuatro familias, cada una con un trabajo:

| Familia               | Token            | Papel                                                     |
| --------------------- | ---------------- | --------------------------------------------------------- |
| **Bricolage Grotesque** | `--font-display` | Titulares, cifras grandes, rótulos de sección            |
| **Instrument Sans**     | `--font-sans`    | Texto corrido, formularios, botones, navegación          |
| **Instrument Serif**    | `--font-accent`  | Cursivas editoriales (`<em>` dentro de titulares)        |
| **Geist Mono**          | `--font-mono`    | Microtipografía: coordenadas, kickers, metadatos, tablas |

Reglas:

- **No hay una quinta familia.** Cualquier `font-family` nueva debe justificarse
  aquí antes de entrar.
- Bricolage no tiene cursiva real. Los acentos editoriales (`<em>`) usan
  Instrument Serif en cursiva, nunca una oblicua sintética.
- Peso mínimo en uso: 400. Máximo: 800 (solo titulares). El rango cargado es
  400–800 para display, 400–700 para texto y 400–600 para mono.
- **Suelo tipográfico: 9 px.** Ninguna microetiqueta baja de ahí. Por debajo se
  vuelve ilegible en móvil y en pantallas con escalado.
- La mono va siempre con `letter-spacing` positivo (0.06–0.14em) y
  `text-transform: uppercase` cuando es un rótulo.
- Jerarquía de titulares: `clamp()` para que la portada no rompa entre 320 y
  1440 px.

Google Fonts se carga una sola vez en `index.html` con los ejes usados
(`opsz,wght` en Bricolage, `wght` en Geist e Instrument Sans, `ital@1` en
Instrument Serif). No se piden ejes `wdth` ni cursivas que no se usan.

## 3. Tema claro / oscuro

- El tema se aplica con `data-theme="light|dark"` en `<html>`.
- Persistencia: `localStorage['native-theme']`. Sin valor guardado se respeta
  `prefers-color-scheme`.
- Un script en línea en `index.html` aplica el tema **antes** del primer
  pintado para evitar el destello claro; `color-scheme` y `theme-color` se
  actualizan en el mismo paso.
- El botón de tema cambia toda la app: portada, fichas, mapa, cuaderno,
  comunidad, liga, perfil, rangos y PWA.
- En oscuro, `--color-paper` es `#121212` y `--color-card` `#1b1b1b`: las
  tarjetas se separan del fondo por elevación, no por sombra.
- El mapa conserva su topografía: en oscuro se invierte en parte
  (`invert(0.9) hue-rotate(180deg) saturate(0.55) brightness(1.08)`) para
  volverse nocturno sin perder curvas de nivel ni etiquetas. Los controles, la
  atribución y la hoja que lo envuelven usan los tokens del tema.

## 4. Ilustraciones de paleta fija

`RouteArt.vue`, `PostArt.vue` y `BrandLockup.vue` usan paletas fijas
(turquesa, río, coral, tierra) que **no** se invierten en tema oscuro.

Decisión: se tratan como **láminas de papel** pegadas en el cuaderno. Un grabado
no se “modo oscuro”: conserva su tinta. Invertirlas rompería la lectura de las
categorías (sendero turquesa, río azul, ciclismo coral, acampada tierra) y
produciría verdes y corales apagados que no existen en la paleta de marca.

Consecuencias:

- La lámina conserva su fondo de papel (`#f8f5f2`) en ambos temas y funciona
  como contraste deliberado dentro de la tarjeta oscura.
- Los rótulos internos de la lámina (N, distancia, “NATIVE · CAMPO”) usan la
  tinta de la propia lámina, nunca `--color-ink`.
- `HeroLandscape.vue` es la excepción: no es una lámina, es la portada. Sí
  cambia a paisaje nocturno por tokens (`--hero-*`).

## 5. Componentes y movimiento

- Botones: `.btn` global con variantes `--primary`, `--ghost`, `--sm`. No se
  duplican estilos locales de botón.
- Radios: 999 px en píldoras, 11–16 px en tarjetas, 0 en separadores.
- Movimiento sobrio: 150–220 ms, `ease` o `cubic-bezier` suave. Nada rebota
  (`bounce`) salvo el aviso puntual del rango, que es intencionado.
- Se respeta `prefers-reduced-motion`: las animaciones decorativas se apagan.

## 6. Checklist de QA

Antes de cerrar un cambio visual:

1. **Tipografía** — en DevTools, las familias computadas son solo Bricolage,
   Instrument Sans, Instrument Serif o Geist Mono. Ningún `font-size` < 9 px.
2. **Color** — todo texto pasa AA (4.5:1 normal, 3:1 grande). Ningún hex de
   marca escrito a mano en componentes.
3. **Tema** — la pantalla se ve correcta en claro y oscuro, sin destello al
   recargar, y el botón alterna sin recargar.
4. **Responsive** — sin desbordes horizontales a 320, 360, 390, 768, 1024 y
   1440 px. La barra inferior móvil no tapa el último control ni el pie.
5. **Táctil** — objetivos de al menos 24 × 24 px (ideal 44 px) y foco visible.
6. **Contenido** — los textos largos no rompen la retícula; los números usan
   `tabular-nums` cuando se comparan en columna.
