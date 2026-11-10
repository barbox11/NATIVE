<script setup lang="ts">
withDefaults(defineProps<{ progress?: number }>(), { progress: 0 })

const firs = [
  { x: 118, y: 906, s: 1.05 },
  { x: 172, y: 922, s: 0.78 },
  { x: 236, y: 898, s: 1.18 },
  { x: 292, y: 928, s: 0.86 },
  { x: 356, y: 910, s: 1.02 },
  { x: 1196, y: 900, s: 1.12 },
  { x: 1258, y: 924, s: 0.82 },
  { x: 1318, y: 906, s: 1.04 },
  { x: 1382, y: 928, s: 0.76 },
  { x: 1452, y: 908, s: 1.16 },
]
</script>

<template>
  <div class="land" aria-hidden="true">
    <svg class="land__svg" viewBox="0 0 1600 1000" preserveAspectRatio="xMidYMid slice">
      <defs>
        <linearGradient id="hero-sky" x1="0" y1="0" x2="0.15" y2="1">
          <stop offset="0" stop-color="#0f0f0f" />
          <stop offset="0.42" stop-color="#141414" />
          <stop offset="0.72" stop-color="#242424" />
          <stop offset="1" stop-color="#2c2c2c" />
        </linearGradient>

        <radialGradient id="hero-glow" cx="0.5" cy="0.5" r="0.5">
          <stop offset="0" stop-color="#ffb3a8" stop-opacity="0.5" />
          <stop offset="0.45" stop-color="#f7a89b" stop-opacity="0.2" />
          <stop offset="1" stop-color="#f7a89b" stop-opacity="0" />
        </radialGradient>

        <linearGradient id="hero-mist" x1="0" y1="0" x2="1" y2="0">
          <stop offset="0" stop-color="#f7a89b" stop-opacity="0" />
          <stop offset="0.5" stop-color="#f7a89b" stop-opacity="0.16" />
          <stop offset="1" stop-color="#f7a89b" stop-opacity="0" />
        </linearGradient>

        <linearGradient id="hero-fade" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0" stop-color="#1b1b1b" stop-opacity="0" />
          <stop offset="0.55" stop-color="#1b1b1b" stop-opacity="0.55" />
          <stop offset="1" stop-color="#1b1b1b" stop-opacity="1" />
        </linearGradient>

        <filter id="hero-blur" x="-10%" y="-40%" width="120%" height="180%">
          <feGaussianBlur stdDeviation="26" />
        </filter>
      </defs>

      <rect width="1600" height="1000" fill="url(#hero-sky)" />

      <!-- Estrellas -->
      <g fill="#fffefe" opacity="0.42">
        <circle cx="180" cy="120" r="1.5" />
        <circle cx="300" cy="196" r="1.1" />
        <circle cx="420" cy="96" r="1.6" />
        <circle cx="560" cy="168" r="1" />
        <circle cx="690" cy="112" r="1.3" />
        <circle cx="840" cy="190" r="1" />
        <circle cx="960" cy="104" r="1.5" />
        <circle cx="1100" cy="170" r="1.1" />
        <circle cx="1260" cy="120" r="1.4" />
        <circle cx="1400" cy="200" r="1" />
        <circle cx="1490" cy="130" r="1.2" />
      </g>

      <!-- Sol bajo -->
      <g :transform="`translate(0 ${progress * 22})`">
        <circle class="land__glow" cx="1180" cy="386" r="360" fill="url(#hero-glow)" />
        <circle cx="1180" cy="386" r="74" fill="#ffd9d3" opacity="0.92" />
        <circle
          cx="1180"
          cy="386"
          r="98"
          fill="none"
          stroke="#f7a89b"
          stroke-opacity="0.2"
          stroke-width="1"
          stroke-dasharray="2 7"
        />
      </g>

      <!-- Cordillera lejana con nieve -->
      <g :transform="`translate(0 ${progress * 34})`">
        <path
          d="M0 590 L110 548 L190 566 L280 512 L350 548 L440 500 L520 540 L610 470 L700 528 L790 490 L880 542 L970 476 L1060 530 L1150 500 L1240 548 L1330 515 L1420 556 L1510 528 L1600 566 L1600 1000 L0 1000 Z"
          fill="#2a2a2a"
        />
        <g fill="#e9eded" opacity="0.2">
          <path d="M578 502 L610 470 L642 502 L630 498 L622 510 L610 500 L596 508 Z" />
          <path d="M944 508 L970 476 L998 508 L986 504 L978 516 L966 506 L952 514 Z" />
          <path d="M416 532 L440 500 L464 532 L454 528 L446 540 L436 530 L424 538 Z" />
          <path d="M766 522 L790 490 L816 522 L805 518 L797 530 L787 520 L775 528 Z" />
          <path d="M1126 530 L1150 500 L1174 530 L1164 526 L1156 538 L1146 528 L1134 536 Z" />
        </g>
        <path
          d="M0 590 L110 548 L190 566 L280 512 L350 548 L440 500 L520 540 L610 470 L700 528 L790 490 L880 542 L970 476 L1060 530 L1150 500 L1240 548 L1330 515 L1420 556 L1510 528 L1600 566"
          fill="none"
          stroke="#f7a89b"
          stroke-opacity="0.14"
          stroke-width="1.5"
        />
      </g>

      <!-- Niebla baja -->
      <g class="land__mist" :transform="`translate(0 ${progress * 48})`">
        <ellipse cx="470" cy="626" rx="420" ry="54" fill="url(#hero-mist)" filter="url(#hero-blur)" />
        <ellipse cx="1080" cy="650" rx="520" ry="46" fill="url(#hero-mist)" filter="url(#hero-blur)" />
      </g>

      <!-- Cordillera media y río -->
      <g :transform="`translate(0 ${progress * 52})`">
        <path
          d="M0 720 C160 668 300 700 460 676 C620 652 720 700 880 674 C1040 648 1180 696 1320 668 C1440 646 1530 678 1600 660 L1600 1000 L0 1000 Z"
          fill="#202020"
        />
        <path
          d="M0 762 C170 714 315 746 470 722 C630 698 735 748 895 722 C1055 696 1190 742 1330 716 C1450 694 1535 724 1600 708"
          fill="none"
          stroke="#fffefe"
          stroke-opacity="0.05"
          stroke-width="1.2"
        />
        <path
          d="M806 690 C800 728 850 762 820 800 C790 838 722 850 742 892 C762 934 690 960 660 1000"
          fill="none"
          stroke="#7cc4c2"
          stroke-opacity="0.34"
          stroke-width="3.4"
          stroke-linecap="round"
        />
        <path
          d="M806 690 C800 728 850 762 820 800 C790 838 722 850 742 892 C762 934 690 960 660 1000"
          fill="none"
          stroke="#fffefe"
          stroke-opacity="0.22"
          stroke-width="1.1"
          stroke-linecap="round"
        />
      </g>

      <!-- Pájaros -->
      <g
        :transform="`translate(0 ${progress * 26})`"
        fill="none"
        stroke="#fffefe"
        stroke-opacity="0.34"
        stroke-width="1.6"
        stroke-linecap="round"
      >
        <path d="M466 418q9-7 18 0q9-7 18 0" />
        <path d="M524 392q7-5 14 0q7-5 14 0" />
        <path d="M492 452q6-4 12 0q6-4 12 0" />
      </g>

      <!-- Cordillera cercana -->
      <g :transform="`translate(0 ${progress * 76})`">
        <path
          d="M0 850 C180 800 360 840 540 812 C740 782 880 830 1080 802 C1280 774 1440 820 1600 792 L1600 1000 L0 1000 Z"
          fill="#1a1a1a"
        />
        <path
          d="M0 850 C180 800 360 840 540 812 C740 782 880 830 1080 802 C1280 774 1440 820 1600 792"
          fill="none"
          stroke="#f7a89b"
          stroke-opacity="0.12"
          stroke-width="1.4"
        />

        <g fill="#141414" opacity="0.9">
          <path
            v-for="fir in firs"
            :key="`${fir.x}-${fir.y}`"
            :d="`M${fir.x} ${fir.y}l${9 * fir.s} ${-28 * fir.s}l${9 * fir.s} ${28 * fir.s}z`"
          />
        </g>
      </g>

      <!-- Primer plano -->
      <g :transform="`translate(0 ${progress * 100})`">
        <path
          d="M0 940 C220 900 420 936 640 916 C860 896 1080 940 1320 918 C1450 906 1540 922 1600 912 L1600 1000 L0 1000 Z"
          fill="#101010"
        />
        <path
          d="M380 1000 C430 958 520 946 600 928"
          fill="none"
          stroke="#f7a89b"
          stroke-opacity="0.16"
          stroke-width="2"
          stroke-dasharray="2 9"
          stroke-linecap="round"
        />
      </g>

      <rect y="620" width="1600" height="380" fill="url(#hero-fade)" />
    </svg>

    <div class="land__noise" />
  </div>
</template>

<style scoped>
.land {
  position: absolute;
  inset: 0;
  overflow: hidden;
  background: var(--color-night);
}

.land__svg {
  display: block;
  width: 100%;
  height: 100%;
}

.land__noise {
  position: absolute;
  inset: 0;
  opacity: 0.42;
  pointer-events: none;
  mix-blend-mode: overlay;
  background-image: url("data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' width='160' height='160'%3E%3Cfilter id='n'%3E%3CfeTurbulence type='fractalNoise' baseFrequency='0.86' numOctaves='2'/%3E%3C/filter%3E%3Crect width='100%25' height='100%25' filter='url(%23n)' opacity='0.06'/%3E%3C/svg%3E");
}

.land__glow {
  animation: hero-breathe 9s ease-in-out infinite;
}

.land__mist {
  animation: hero-drift 26s ease-in-out infinite alternate;
}

@keyframes hero-breathe {
  0%,
  100% {
    opacity: 0.86;
  }
  50% {
    opacity: 1;
  }
}

@keyframes hero-drift {
  from {
    transform: translateX(-18px);
  }
  to {
    transform: translateX(18px);
  }
}

@media (prefers-reduced-motion: reduce) {
  .land__glow,
  .land__mist {
    animation: none;
  }
}
</style>
