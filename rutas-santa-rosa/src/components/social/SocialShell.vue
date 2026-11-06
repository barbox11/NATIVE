<script setup lang="ts">
import RankUpModal from '@/components/social/RankUpModal.vue'
import SocialNav from '@/components/social/SocialNav.vue'
import SiteFooter from '@/components/ui/SiteFooter.vue'
import SiteHeader from '@/components/ui/SiteHeader.vue'
import { useSocialStore } from '@/stores/social'

const social = useSocialStore()
</script>

<template>
  <div class="social">
    <SiteHeader />

    <main id="contenido" tabindex="-1" class="social__main">
      <div class="social__frame" :class="{ 'social__frame--rail': $slots.rail }">
        <div class="social__content">
          <slot />
        </div>

        <aside v-if="$slots.rail" class="social__rail" aria-label="Contexto de comunidad">
          <slot name="rail" />
        </aside>
      </div>
    </main>

    <SiteFooter />

    <SocialNav />

    <RankUpModal
      v-if="social.rankUpNotice"
      :rank="social.rankUpNotice"
      @close="social.dismissRankUp"
    />
  </div>
</template>

<style scoped>
.social {
  position: relative;
  z-index: 1;
  min-height: 100%;
}

.social__main {
  width: min(1180px, 100% - 48px);
  margin: 0 auto;
  padding: clamp(22px, 4vw, 44px) 0 clamp(50px, 7vw, 90px);
}

.social__frame {
  display: block;
}

.social__frame--rail {
  display: grid;
  grid-template-columns: minmax(0, 1fr) 316px;
  align-items: start;
  gap: clamp(22px, 3vw, 40px);
}

.social__content {
  min-width: 0;
}

.social__rail {
  position: sticky;
  top: 92px;
  display: flex;
  flex-direction: column;
  gap: 16px;
}

@media (max-width: 1023px) {
  .social__frame--rail {
    grid-template-columns: minmax(0, 1fr) 280px;
    gap: 22px;
  }
}

@media (max-width: 899px) {
  .social__main {
    width: calc(100% - 28px);
    padding-bottom: 104px;
  }

  .social__frame--rail {
    display: flex;
    flex-direction: column;
    gap: 26px;
  }

  .social__content,
  .social__rail {
    width: 100%;
  }

  .social__rail {
    position: static;
  }
}
</style>
