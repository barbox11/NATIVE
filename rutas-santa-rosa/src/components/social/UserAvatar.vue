<script setup lang="ts">
import { computed, ref, watch } from 'vue'
import type { SocialUser } from '@/types/social'

const props = withDefaults(
  defineProps<{
    user: SocialUser
    size?: number
    /** Anillo de papel para separar del fondo. */
    ring?: boolean
  }>(),
  { size: 40, ring: true },
)

/**
 * Si la imagen está corrupta o no carga, `falla` se pone en true y se pinta
 * la inicial en vez de dejar un círculo vacío.
 */
const falla = ref(false)
watch(
  () => props.user.avatarSrc ?? props.user.avatar_url ?? '',
  () => {
    falla.value = false
  },
)

const initials = computed(() => {
  const words = props.user.name.trim().split(/\s+/).filter(Boolean)
  if (words.length === 0) return '?'
  if (words.length === 1) return words[0].slice(0, 2).toUpperCase()
  return `${words[0][0]}${words[words.length - 1][0]}`.toUpperCase()
})

const style = computed(() => ({
  width: `${props.size}px`,
  height: `${props.size}px`,
  background: `linear-gradient(150deg, ${props.user.avatarColor} 0%, color-mix(in srgb, ${props.user.avatarColor} 62%, #1b1b1b) 100%)`,
  fontSize: `${Math.max(9, Math.round(props.size * 0.34))}px`,
}))

/* Si la persona subió foto, manda la foto; si no, la inicial como siempre.
   `avatar_url` es la foto de la cuenta real (Supabase Storage). */
const photo = computed(() => (falla.value ? '' : (props.user.avatarSrc ?? props.user.avatar_url ?? '')))
</script>

<template>
  <span class="avatar" :class="{ 'avatar--ring': ring }" :style="style" aria-hidden="true">
    <img
      v-if="photo"
      class="avatar__photo"
      :src="photo"
      alt=""
      loading="lazy"
      decoding="async"
      :width="size"
      :height="size"
      @error="falla = true"
    />
    <template v-else>
      <span class="avatar__topo" />
      <span>{{ initials }}</span>
    </template>
  </span>
</template>

<style scoped>
.avatar {
  position: relative;
  display: inline-grid;
  place-items: center;
  flex: none;
  overflow: hidden;
  border-radius: 999px;
  font-family: var(--font-display);
  font-weight: 600;
  letter-spacing: 0.02em;
  color: var(--color-on-dark);
  box-shadow: inset 0 1px 0 rgba(255, 255, 255, 0.24);
}

.avatar--ring {
  box-shadow:
    inset 0 1px 0 rgba(255, 255, 255, 0.24),
    0 0 0 2px var(--color-card),
    0 0 0 3px color-mix(in srgb, var(--color-line) 75%, transparent);
}

.avatar__topo {
  position: absolute;
  inset: 12%;
  border: 1px solid rgba(255, 254, 254, 0.28);
  border-radius: 999px;
  clip-path: polygon(0 55%, 100% 0, 100% 100%, 0 100%);
}

.avatar__photo {
  position: absolute;
  inset: 0;
  width: 100%;
  height: 100%;
  object-fit: cover;
}

.avatar > span:last-child {
  position: relative;
  line-height: 1;
}
</style>
