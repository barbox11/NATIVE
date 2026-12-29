<script setup lang="ts">
import { computed, ref, watch } from 'vue'
import { Building2, Compass, ShieldCheck } from '@lucide/vue'
import { aconsejarGuiaEnRuta, crearFuenteGuias } from '@/lib/api/guias'
import type { GuiaAvalado } from '@/lib/api/types'
import type { Difficulty } from '@/types'
import { DIFFICULTY_LABEL } from '@/utils/format'

/**
 * Acompañamiento aconsejado en la ficha de ruta.
 *
 * Solo se pinta en nivel medio (`moderada`) y medio alto (`dificil`).
 * Los guías y empresas vienen de la tabla `guias` (solo avalados y
 * vigentes, máx. 3); sin backend o sin red el bloque enseña su estado
 * vacío honesto. Nunca inventa nombres ni credenciales.
 */
const props = defineProps<{
  dificultad: Difficulty
  /** Slug de la ruta, para enlazar a «publicar» con esta ruta preseleccionada. */
  rutaSlug?: string
}>()

const visible = computed(() => aconsejarGuiaEnRuta(props.dificultad))
const guias = ref<GuiaAvalado[]>([])
const cargando = ref(true)

const fuente = crearFuenteGuias()

async function cargar() {
  if (!visible.value) {
    guias.value = []
    cargando.value = false
    return
  }
  cargando.value = true
  try {
    guias.value = await fuente.listar()
  } catch {
    /* La fuente ya nunca lanza; esto es solo el último seguro. */
    guias.value = []
  } finally {
    cargando.value = false
  }
}

/* Al montar y si la ruta cambia de dificultad navegando entre fichas. */
watch(() => props.dificultad, cargar, { immediate: true })

function etiquetaTipo(guia: GuiaAvalado): string {
  return guia.tipo === 'persona_juridica' ? 'Empresa' : 'Guía'
}

function fechaCorta(iso: string): string {
  const fecha = new Date(`${iso}T12:00:00`)
  if (Number.isNaN(fecha.getTime())) return iso
  return new Intl.DateTimeFormat('es-CO', {
    day: 'numeric',
    month: 'short',
    year: 'numeric',
  }).format(fecha)
}
</script>

<template>
  <section v-if="visible" class="guia" aria-labelledby="guia-ruta-titulo" :aria-busy="cargando">
    <div class="guia__head">
      <p class="guia__kicker">
        <ShieldCheck aria-hidden="true" />
        Nivel {{ DIFFICULTY_LABEL[dificultad].toLowerCase() }} · Acompañamiento recomendado
      </p>
      <h2 id="guia-ruta-titulo">Guía o empresa avalada para esta ruta</h2>
      <p class="guia__lede">
        En niveles medio y medio alto conviene salir con quien conoce el terreno. Estos son los
        guías y las empresas con aval vigente registrados en NATIVE.
      </p>
    </div>

    <!-- Cargando: hueco reservado desde el primer pintado, sin salto de layout. -->
    <div v-if="cargando" class="guia__cargando" role="status" aria-label="Buscando guías avalados">
      <span class="guia__barra" aria-hidden="true" />
      <span class="guia__barra" aria-hidden="true" />
      <span class="guia__barra guia__barra--corta" aria-hidden="true" />
    </div>

    <template v-else-if="guias.length">
      <ul class="guia__lista">
        <li v-for="guia in guias" :key="guia.id" class="guia__tarjeta">
          <p class="guia__tipo">
            <Building2 v-if="guia.tipo === 'persona_juridica'" aria-hidden="true" />
            <Compass v-else aria-hidden="true" />
            {{ etiquetaTipo(guia) }}
            <span class="guia__aval">
              <ShieldCheck aria-hidden="true" />
              Avalado
            </span>
          </p>
          <h3>{{ guia.razonSocial }}</h3>
          <p v-if="guia.apodo" class="guia__apodo">@{{ guia.apodo }}</p>
          <dl class="guia__datos">
            <div>
              <dt>Credencial</dt>
              <dd><code>{{ guia.credencial }}</code></dd>
            </div>
            <div>
              <dt>Vigencia</dt>
              <dd>Hasta el {{ fechaCorta(guia.validoHasta) }}</dd>
            </div>
          </dl>
        </li>
      </ul>
      <p class="guia__nota">
        Datos del registro de guías de NATIVE. Confirma disponibilidad, precio y condiciones
        directamente con quien guía antes de salir.
      </p>
    </template>

    <!-- Vacío honesto: aún no hay nadie avalado que aconsejar. -->
    <div v-else class="guia__vacio">
      <p>
        Todavía no hay ningún guía ni empresa con aval vigente registrado en NATIVE para
        recomendar en este nivel. Si eres guía u operador, pide tu aval; si buscas compañía
        para esta ruta, publícala en la comunidad y coordina la salida con quien la conozca.
      </p>
      <div class="guia__acciones">
        <RouterLink to="/aval" class="btn btn--primary btn--sm">
          <ShieldCheck aria-hidden="true" />
          Pedir aval de guía o empresa
        </RouterLink>
        <RouterLink
          v-if="rutaSlug"
          :to="`/publicar?ruta=${rutaSlug}`"
          class="btn btn--ghost btn--sm"
        >
          Publicar una salida en la comunidad
        </RouterLink>
      </div>
    </div>
  </section>
</template>

<style scoped>
.guia {
  margin-bottom: 18px;
  padding: clamp(16px, 2.4vw, 24px);
  border: 1px solid color-mix(in srgb, var(--color-moss) 30%, var(--color-line));
  border-radius: 18px;
  background:
    radial-gradient(90% 120% at 96% 0%, color-mix(in srgb, var(--color-moss-soft) 72%, transparent), transparent 58%),
    var(--color-card);
}

.guia__kicker {
  display: flex;
  align-items: center;
  gap: 6px;
  margin: 0;
  font-family: var(--font-mono);
  font-size: var(--fs-11);
  font-weight: 500;
  letter-spacing: 0.12em;
  text-transform: uppercase;
  color: var(--color-moss-dark);
}

.guia__kicker svg {
  width: 13px;
  height: 13px;
  flex: none;
}

.guia h2 {
  margin-top: 6px;
  font-size: clamp(var(--fs-22), 2.6vw, var(--fs-28));
  line-height: 1.1;
  letter-spacing: -0.01em;
  color: var(--color-ink);
}

.guia__lede {
  max-width: 78ch;
  margin-top: 6px;
  font-size: var(--fs-13);
  line-height: 1.6;
  color: var(--color-ink-soft);
}

/* Cargando: altura estable mientras llega la lectura (sin salto). */
.guia__cargando {
  display: grid;
  gap: 10px;
  min-height: 172px;
  margin-top: 16px;
  align-content: start;
}

.guia__barra {
  display: block;
  height: 48px;
  border: 1px dashed var(--color-line-strong);
  border-radius: 12px;
  background: color-mix(in srgb, var(--color-paper) 65%, transparent);
  animation: guia-respira 1.4s ease-in-out infinite;
}

.guia__barra--corta {
  width: 62%;
}

@keyframes guia-respira {
  0%,
  100% {
    opacity: 0.55;
  }
  50% {
    opacity: 1;
  }
}

@media (prefers-reduced-motion: reduce) {
  .guia__barra {
    animation: none;
  }
}

.guia__lista {
  display: grid;
  grid-template-columns: repeat(3, minmax(0, 1fr));
  gap: 12px;
  margin: 16px 0 0;
  padding: 0;
  list-style: none;
}

.guia__tarjeta {
  padding: 14px 16px;
  border: 1px solid var(--color-line);
  border-radius: 14px;
  background: var(--color-paper);
}

.guia__tipo {
  display: flex;
  align-items: center;
  gap: 6px;
  margin: 0;
  font-family: var(--font-mono);
  font-size: var(--fs-11);
  font-weight: 600;
  letter-spacing: 0.12em;
  text-transform: uppercase;
  color: var(--color-moss-dark);
}

.guia__tipo svg {
  width: 13px;
  height: 13px;
  flex: none;
}

.guia__aval {
  display: inline-flex;
  align-items: center;
  gap: 4px;
  margin-left: auto;
  padding: 2px 7px;
  border-radius: 999px;
  background: var(--color-moss-soft);
  color: var(--color-moss-dark);
  letter-spacing: 0.06em;
}

.guia__aval svg {
  width: 10px;
  height: 10px;
}

.guia__tarjeta h3 {
  margin-top: 8px;
  font-family: var(--font-display);
  font-size: var(--fs-18);
  font-weight: 600;
  line-height: 1.2;
  letter-spacing: -0.02em;
  color: var(--color-ink);
  overflow-wrap: anywhere;
}

.guia__apodo {
  margin-top: 2px;
  font-family: var(--font-mono);
  font-size: var(--fs-11);
  color: var(--color-ink-mute);
}

.guia__datos {
  display: grid;
  gap: 8px;
  margin: 12px 0 0;
  padding-top: 10px;
  border-top: 1px dashed color-mix(in srgb, var(--color-line) 82%, transparent);
}

.guia__datos dt {
  font-family: var(--font-mono);
  font-size: var(--fs-11);
  letter-spacing: 0.12em;
  text-transform: uppercase;
  color: var(--color-ink-mute);
}

.guia__datos dd {
  margin: 2px 0 0;
  font-size: var(--fs-13);
  font-weight: 600;
  color: var(--color-ink);
}

.guia__datos code {
  font-family: var(--font-mono);
  font-size: var(--fs-13);
  letter-spacing: 0.02em;
  color: var(--color-moss-dark);
}

.guia__nota {
  margin-top: 12px;
  font-size: var(--fs-11);
  line-height: 1.55;
  color: var(--color-ink-mute);
}

.guia__vacio {
  display: flex;
  flex-direction: column;
  gap: 14px;
  margin-top: 16px;
  padding: clamp(16px, 2.4vw, 22px);
  border: 1px dashed var(--color-line-strong);
  border-radius: 14px;
  background: color-mix(in srgb, var(--color-paper) 55%, transparent);
}

.guia__vacio p {
  max-width: 68ch;
  margin: 0;
  font-size: var(--fs-13);
  line-height: 1.65;
  color: var(--color-ink-soft);
}

.guia__acciones {
  display: flex;
  flex-wrap: wrap;
  gap: 10px;
}

.guia__acciones .btn svg {
  width: 15px;
  height: 15px;
}

@media (max-width: 1023px) {
  .guia__lista {
    grid-template-columns: 1fr;
  }
}
</style>
