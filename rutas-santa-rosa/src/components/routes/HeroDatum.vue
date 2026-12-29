<script setup lang="ts">
import { computed, onBeforeUnmount, onMounted, ref } from 'vue'
import { animate, useMotionValue, useMotionValueEvent, useReducedMotion } from 'motion-v'
import { formatNumber } from '@/utils/format'

/* Misma curva de la casa (--ease-out) que usa el resto del movimiento,
   para que la cuenta conviva con GSAP sin una segunda identidad. */
const EASE_OUT: [number, number, number, number] = [0.2, 0.8, 0.2, 1]

const props = withDefaults(
  defineProps<{
    /** Valor final de la cifra. */
    value: number
    /** Etiqueta pequeña bajo la cifra. */
    label: string
    /** Unidad junto al número (km, m…). */
    unit?: string
    /** Formato con cero a la izquierda (07) en vez de separador de miles. */
    pad?: boolean
    /** Retardo de la cuenta (s) para escalonar las cuatro. */
    delay?: number
  }>(),
  { unit: undefined, pad: false, delay: 0 },
)

/* Formatea redondeando primero: «5.830» sale de formatNumber igual que en
   el resto de la página, y durante la cuenta el separador aparece solo
   al cruzar el millar, sin formato especial. */
function format(n: number): string {
  const r = Math.round(n)
  return props.pad ? String(r).padStart(2, '0') : formatNumber(r)
}

const finalText = computed(() => format(props.value))

/* Movimiento reducido: se pinta el valor final sin animar (nunca 0). */
const reduced = useReducedMotion()
const count = useMotionValue(reduced.value ? props.value : 0)
const liveText = ref(reduced.value ? format(props.value) : format(0))

useMotionValueEvent(count, 'change', (v) => {
  liveText.value = format(v)
})

let controls: ReturnType<typeof animate> | undefined

onMounted(() => {
  if (reduced.value) return
  controls = animate(count, props.value, {
    duration: 1,
    delay: props.delay,
    ease: EASE_OUT,
  })
})

/* Si el usuario sale a mitad de la cuenta, se para la animación. */
onBeforeUnmount(() => controls?.stop())
</script>

<template>
  <span class="hero-datum">
    <strong>
      <!-- La cuenta es decorativa a efectos de lectura: lo que se anuncia
           es el valor final, una sola vez. El sizer invisible reserva el
           ancho definitivo para que el número no empuje a sus vecinos
           al crecer (p. ej. al aparecer el separador de miles). -->
      <span class="hero-datum__count" aria-hidden="true">
        <span class="hero-datum__sizer"
          >{{ finalText }}<small v-if="unit">{{ unit }}</small></span
        >
        <span class="hero-datum__live"
          >{{ liveText }}<small v-if="unit">{{ unit }}</small></span
        >
      </span>
      <span class="sr-only">{{ finalText }}<template v-if="unit"> {{ unit }}</template></span>
    </strong>
    <small>{{ label }}</small>
  </span>
</template>

<style scoped>
/* El dato como titular: Geist Mono a 600 con la etiqueta pequeña debajo,
   en lugar de la línea de mayúsculas diminutas con puntos. */
.hero-datum {
  display: flex;
  flex-direction: column;
  align-items: center;
  gap: 4px;
}

.hero-datum strong {
  font-family: var(--font-mono);
  font-size: var(--fs-28);
  font-weight: 600;
  line-height: 1;
  color: var(--color-ink);
  font-variant-numeric: tabular-nums;
}

.hero-datum strong small {
  font-size: 0.7em;
  font-weight: 500;
  color: var(--color-ink-mute);
}

.hero-datum > small {
  font-family: var(--font-mono);
  font-size: var(--fs-11);
  font-weight: 500;
  letter-spacing: 0.12em;
  text-transform: uppercase;
  color: var(--color-ink-mute);
}

/* Sizer y vivo ocupan la misma celda: el sizer (invisible) manda en el
   ancho, el vivo se centra encima; tabular-nums hace el resto. */
.hero-datum__count {
  display: grid;
  justify-items: center;
}

.hero-datum__count > span {
  grid-area: 1 / 1;
  white-space: nowrap;
}

.hero-datum__sizer {
  visibility: hidden;
}
</style>
