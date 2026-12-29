<script setup lang="ts">
import { ArrowUpRight } from '@lucide/vue'
</script>

<template>
  <footer class="foot">
    <svg class="foot__topo" viewBox="0 0 900 420" fill="none" aria-hidden="true">
      <g stroke="currentColor" stroke-width="1" stroke-linecap="round">
        <path d="M-40 68c120-34 168 34 288 20s160-62 296-40 188 52 396 22" opacity="0.5" />
        <path d="M-40 108c118-30 166 30 286 16s162-56 298-34 186 46 396 18" opacity="0.42" />
        <path d="M-40 148c116-26 164 26 284 12s164-50 300-28 184 40 396 14" opacity="0.35" />
        <path d="M-40 188c114-22 162 22 282 8s166-44 302-22 182 34 396 10" opacity="0.28" />
        <path d="M-40 228c112-18 160 18 280 4s168-38 304-16 180 28 396 6" opacity="0.22" />
        <path d="M-40 268c110-14 158 14 278 0s170-32 306-10 178 22 396 2" opacity="0.16" />
        <path d="M-40 308c108-10 156 10 276-4s172-26 308-4 176 16 396-2" opacity="0.12" />
      </g>
    </svg>

    <div class="foot__inner">
      <div class="foot__cta">
        <p class="foot__eyebrow">Vuelve a la carta</p>
        <h2>La montaña no se explica: se camina.</h2>
        <RouterLink to="/mapa" class="btn btn--light">
          Abrir el mapa general
          <ArrowUpRight aria-hidden="true" />
        </RouterLink>
      </div>

      <div class="foot__cols">
        <div class="foot__col">
          <h3>Índice</h3>
          <RouterLink to="/">Todas las rutas</RouterLink>
          <RouterLink to="/mapa">Mapa general</RouterLink>
          <RouterLink to="/comunidad">Comunidad</RouterLink>
          <RouterLink to="/liga">Liga mensual</RouterLink>
        </div>
        <div class="foot__col">
          <h3>Comunidad</h3>
          <RouterLink to="/publicar">Publicar entrada</RouterLink>
          <RouterLink to="/rangos">Rangos y recompensas</RouterLink>
          <RouterLink to="/perfil">Mi perfil</RouterLink>
          <RouterLink to="/cuaderno">Mi cuaderno</RouterLink>
        </div>
        <div class="foot__col">
          <h3>Datos</h3>
          <a href="https://www.openstreetmap.org/copyright" target="_blank" rel="noreferrer">
            OpenStreetMap
          </a>
          <a href="https://opentopomap.org" target="_blank" rel="noreferrer">OpenTopoMap</a>
          <span>Datos de muestra</span>
          <span>CC-BY-SA</span>
        </div>
      </div>

      <div class="foot__base">
        <span>© 2026 NATIVE · Santa Rosa de Cabal, Risaralda</span>
        <span class="foot__base-mark" aria-hidden="true">4°52′N · 75°37′O · 1.710 m</span>
        <span>Comunidad de campo · Hecho con cuaderno y botas</span>
      </div>
    </div>
  </footer>
</template>

<style scoped>
.foot {
  position: relative;
  overflow: hidden;
  color: var(--color-on-dark);
  background: linear-gradient(165deg, #262626 0%, #1b1b1b 62%, #141414 100%);
}

.foot__topo {
  position: absolute;
  top: -40px;
  left: -10%;
  width: 120%;
  height: auto;
  color: #7cc4c2;
  opacity: 0.16;
  pointer-events: none;
}

.foot__inner {
  position: relative;
  width: min(1320px, 100% - 48px);
  margin: 0 auto;
  padding: clamp(52px, 7vw, 88px) 0 26px;
}

.foot__cta {
  display: flex;
  flex-direction: column;
  align-items: flex-start;
  gap: 18px;
  max-width: 720px;
}

.foot__eyebrow {
  font-family: var(--font-mono);
  font-size: var(--fs-11);
  letter-spacing: 0.12em;
  text-transform: uppercase;
  color: #7cc4c2;
}

/* Manifiesto del pie: la frase entera va en Instrument Serif; es una de
   las dos ranuras editoriales que conserva la serif en toda la app. */
.foot__cta h2 {
  font-family: var(--font-accent);
  font-style: italic;
  font-weight: 400;
  font-size: clamp(var(--fs-28), 4.4vw, var(--fs-56));
  line-height: 1.15;
  letter-spacing: -0.01em;
  text-wrap: balance;
}

.foot__cols {
  display: grid;
  grid-template-columns: repeat(3, minmax(0, 1fr));
  gap: 28px;
  margin-top: clamp(44px, 6vw, 72px);
  padding: 22px;
  border: 1px solid var(--color-line);
  border-radius: 16px;
  background: var(--color-card);
  color: var(--color-ink);
}

.foot__col {
  display: flex;
  flex-direction: column;
  gap: 9px;
}

.foot__col h3 {
  margin-bottom: 3px;
  font-family: var(--font-mono);
  font-size: var(--fs-11);
  font-weight: 500;
  letter-spacing: 0.12em;
  text-transform: uppercase;
  color: var(--color-moss-dark);
}

.foot__col a,
.foot__col span {
  width: fit-content;
  font-size: var(--fs-13);
  color: var(--color-ink);
  text-decoration: none;
}

.foot__col span {
  color: var(--color-ink-mute);
}

.foot__col a {
  /* 24 px de área táctil sin alterar el ritmo de la columna. */
  padding-block: 2px;
  margin-block: -2px;
  border-bottom: 1px solid transparent;
  transition:
    color 0.16s ease-out,
    border-color 0.16s ease-out,
    transform 0.16s ease-out;
}

.foot__col a:active {
  transform: scale(0.97);
}

@media (hover: hover) and (pointer: fine) {
  .foot__col a:hover {
    color: var(--color-moss-dark);
    border-color: var(--color-amber);
  }
}

.foot__base {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  justify-content: space-between;
  gap: 10px;
  margin-top: clamp(44px, 6vw, 72px);
  padding-top: 18px;
  border-top: 1px solid rgba(255, 254, 254, 0.14);
  font-family: var(--font-mono);
  font-size: var(--fs-11);
  letter-spacing: 0.03em;
  color: rgba(255, 254, 254, 0.62);
}

.foot__base-mark {
  /* Coordenadas del pie: marginalia mono decorativa, único 9 px junto al sello. */
  font-size: var(--fs-9);
  color: #f7a89b;
}

@media (max-width: 720px) {
  .foot__inner {
    width: calc(100% - 32px);
  }

  .foot__cols {
    grid-template-columns: 1fr 1fr;
    gap: 22px;
    padding: 16px;
  }

  .foot__col:last-child {
    grid-column: 1/-1;
  }

  .foot__base {
    flex-direction: column;
    align-items: flex-start;
    gap: 6px;
  }

  .foot__base-mark {
    order: -1;
  }
}

@media (prefers-reduced-motion: reduce) {
  .foot__col a:active {
    transform: none;
  }
}
</style>
