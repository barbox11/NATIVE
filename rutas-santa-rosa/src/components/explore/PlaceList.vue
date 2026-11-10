<script setup lang="ts">
import { storeToRefs } from 'pinia'
import { ChevronDown, Plus, SlidersHorizontal, X } from '@lucide/vue'
import PlaceCard from '@/components/explore/PlaceCard.vue'
import { useExploreStore } from '@/stores/explore'
import type { SortMode } from '@/stores/explore'

const emit = defineEmits<{ 'open-filters': []; propose: [] }>()

const explore = useExploreStore()
const { filtered, selectedId, savedIds, activeFilterCount } = storeToRefs(explore)

const SORT_LABEL: Record<SortMode, string> = {
  relevancia: 'Relevancia',
  cercania: 'Cercanía',
  rating: 'Mejor valorados',
}

function onSort(event: Event) {
  explore.sort = (event.target as HTMLSelectElement).value as SortMode
}
</script>

<template>
  <section class="list" aria-label="Listado de lugares">
    <div class="list__head">
      <p class="list__count">
        <strong>{{ filtered.length }}</strong>
        <span>{{ filtered.length === 1 ? 'lugar' : 'lugares' }}</span>
      </p>

      <div class="list__actions">
        <button
          type="button"
          class="filter-btn"
          :class="{ 'is-active': activeFilterCount > 0 }"
          :aria-label="`Filtros avanzados, ${activeFilterCount} activos`"
          @click="emit('open-filters')"
        >
          <SlidersHorizontal aria-hidden="true" />
          <span>Filtros</span>
          <span v-if="activeFilterCount > 0" class="filter-btn__badge">{{ activeFilterCount }}</span>
        </button>

        <label class="sort">
          <span class="sr-only">Ordenar lugares</span>
          <select :value="explore.sort" @change="onSort">
            <option v-for="(label, mode) in SORT_LABEL" :key="mode" :value="mode">
              {{ label }}
            </option>
          </select>
          <ChevronDown aria-hidden="true" />
        </label>
      </div>
    </div>

    <div class="list__body scroll-area">
      <TransitionGroup v-if="filtered.length" name="list" tag="div" class="list__items">
        <PlaceCard
          v-for="place in filtered"
          :key="place.id"
          :place="place"
          :index="explore.indexOf(place)"
          :selected="place.id === selectedId"
          :saved="savedIds.has(place.id)"
          :distance-km="explore.distanceOf(place)"
          @select="explore.select"
          @toggle-save="explore.toggleSaved"
          @hover="explore.hover"
        />
      </TransitionGroup>

      <div v-else class="empty">
        <svg class="empty__art" viewBox="0 0 120 68" fill="none" aria-hidden="true">
          <g stroke="currentColor" stroke-width="1.1" opacity="0.5">
            <path d="M2 60c14-3 20-16 32-16s16 12 28 12 19-14 30-16 16 6 26 5" />
            <path d="M2 68c14-3 20-16 32-16s16 12 28 12 19-14 30-16 16 6 26 5" />
            <path d="M6 46c12-2 17-12 26-12s13 9 22 9 15-10 24-11 13 4 20 4" opacity="0.55" />
          </g>
          <circle cx="88" cy="20" r="7" fill="currentColor" opacity="0.14" />
          <path d="M88 13v14M81 20h14" stroke="currentColor" stroke-width="1.4" opacity="0.6" />
        </svg>

        <h3>Sin resultados por aquí</h3>
        <p>No encontramos lugares con esos filtros. Prueba con menos criterios o busca otro nombre.</p>

        <div class="empty__actions">
          <button type="button" class="btn btn--primary" @click="explore.clearFilters()">
            <X aria-hidden="true" />
            Quitar filtros
          </button>
          <button type="button" class="btn btn--ghost" @click="emit('propose')">
            <Plus aria-hidden="true" />
            Proponer lugar
          </button>
        </div>
      </div>
    </div>
  </section>
</template>

<style scoped>
.list {
  display: flex;
  flex-direction: column;
  min-height: 0;
}

.list__head {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 8px;
  padding: 9px 18px;
  border-top: 1px solid var(--color-line);
  border-bottom: 1px solid var(--color-line);
  background: color-mix(in srgb, var(--color-paper) 82%, transparent);
}

.list__count {
  display: flex;
  align-items: baseline;
  gap: 4px;
  font-size: 12px;
  color: var(--color-ink-mute);
}

.list__count strong {
  font-family: var(--font-mono);
  font-size: 15px;
  font-weight: 600;
  color: var(--color-ink);
  font-variant-numeric: tabular-nums;
  line-height: 1;
}

.list__actions {
  display: flex;
  align-items: center;
  gap: 6px;
}

.filter-btn {
  display: inline-flex;
  align-items: center;
  gap: 5px;
  height: 32px;
  padding: 0 9px;
  border: 1px solid var(--color-line);
  border-radius: 10px;
  background: var(--color-card);
  color: var(--color-ink-soft);
  font-size: 12px;
  font-weight: 600;
  transition:
    background 0.15s ease,
    color 0.15s ease,
    border-color 0.15s ease;
}

.filter-btn:hover {
  border-color: var(--color-line-strong);
  color: var(--color-ink);
}

.filter-btn.is-active {
  border-color: var(--color-ink);
  background: var(--color-ink);
  color: var(--color-paper);
}

.filter-btn svg {
  width: 14px;
  height: 14px;
}

.filter-btn__badge {
  display: grid;
  place-items: center;
  min-width: 15px;
  height: 15px;
  padding: 0 4px;
  border-radius: 999px;
  background: var(--color-amber);
  color: #141414;
  font-size: 9.5px;
  font-weight: 800;
}

.sort {
  position: relative;
  display: inline-flex;
  align-items: center;
}

.sort select {
  height: 32px;
  max-width: 116px;
  padding: 0 24px 0 9px;
  appearance: none;
  border: 1px solid var(--color-line);
  border-radius: 10px;
  background: var(--color-card);
  color: var(--color-ink-soft);
  font-size: 12px;
  font-weight: 600;
  text-overflow: ellipsis;
  cursor: pointer;
}

.sort svg {
  position: absolute;
  right: 7px;
  width: 13px;
  height: 13px;
  pointer-events: none;
  color: var(--color-ink-mute);
}

.list__body {
  flex: 1;
  min-height: 0;
  overflow-y: auto;
  padding: 12px 16px 18px;
}

.list__items {
  display: grid;
  gap: 9px;
}

.list-move,
.list-enter-active,
.list-leave-active {
  transition:
    opacity 0.22s ease,
    transform 0.22s ease;
}

.list-enter-from,
.list-leave-to {
  opacity: 0;
  transform: translateY(8px);
}

.list-leave-active {
  position: absolute;
  width: 100%;
}

.empty {
  display: flex;
  flex-direction: column;
  align-items: center;
  gap: 6px;
  padding: 26px 14px 30px;
  border: 1px dashed var(--color-line-strong);
  border-radius: 18px;
  background: color-mix(in srgb, var(--color-card) 60%, transparent);
  text-align: center;
}

.empty__art {
  width: 118px;
  height: auto;
  color: var(--color-moss);
  margin-bottom: 2px;
}

.empty h3 {
  font-size: 17px;
  letter-spacing: -0.015em;
}

.empty p {
  max-width: 30ch;
  font-size: 12.5px;
  line-height: 1.45;
  color: var(--color-ink-mute);
}

.empty__actions {
  display: flex;
  flex-wrap: wrap;
  justify-content: center;
  gap: 7px;
  margin-top: 10px;
}

.btn {
  display: inline-flex;
  align-items: center;
  gap: 6px;
  height: 36px;
  padding: 0 13px;
  border-radius: 11px;
  border: 1px solid transparent;
  font-size: 12.5px;
  font-weight: 600;
  transition:
    background 0.15s ease,
    color 0.15s ease,
    border-color 0.15s ease;
}

.btn svg {
  width: 14px;
  height: 14px;
}

.btn--primary {
  background: var(--color-ink);
  color: var(--color-paper);
}

.btn--primary:hover {
  background: #171717;
}

.btn--ghost {
  border-color: var(--color-line-strong);
  background: transparent;
  color: var(--color-ink-soft);
}

.btn--ghost:hover {
  background: var(--color-paper-2);
  color: var(--color-ink);
}

@media (max-width: 1023px) {
  .list__head {
    padding: 6px 14px 8px;
    border-top: 0;
  }

  .list__body {
    padding: 8px 12px 24px;
  }
}
</style>
