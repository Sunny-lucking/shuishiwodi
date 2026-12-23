<script setup lang="ts">
import { computed } from "vue";

const props = withDefaults(
  defineProps<{
    active: boolean;
    count?: number;
    zIndex?: number;
  }>(),
  {
    count: 30,
    zIndex: 950
  }
);

const colors = ["#16a34a", "#ff2b4e", "#ff2b4e", "#f59e0b", "#34d399", "#1b1b1f", "#10b981"];

const pieces = computed(() =>
  Array.from({ length: props.count }, (_, index) => {
    const width = index % 4 === 0 ? 10 : index % 3 === 0 ? 5 : 7;
    return {
      id: index,
      left: `${(index * 37 + 7) % 100}%`,
      delay: `${(index % 10) * 0.075}s`,
      duration: `${2.3 + (index % 6) * 0.22}s`,
      drift: `${((index % 9) - 4) * 17}px`,
      spin: `${420 + (index % 5) * 160}deg`,
      color: colors[index % colors.length] ?? "#ff2b4e",
      width: `${width}px`,
      height: `${width + (index % 2 === 0 ? 8 : 3)}px`,
      rounded: index % 5 === 0 ? "50%" : "2px"
    };
  })
);
</script>

<template>
  <Teleport to="body">
    <div
      v-if="active"
      class="confetti"
      :style="{ zIndex }"
      aria-hidden="true"
    >
      <i
        v-for="piece in pieces"
        :key="piece.id"
        :style="{
          left: piece.left,
          background: piece.color,
          width: piece.width,
          height: piece.height,
          borderRadius: piece.rounded,
          animationDelay: piece.delay,
          animationDuration: piece.duration,
          '--drift': piece.drift,
          '--spin': piece.spin
        }"
      />
    </div>
  </Teleport>
</template>

<style scoped>
.confetti {
  position: fixed;
  inset: 0;
  overflow: hidden;
  pointer-events: none;
}

.confetti i {
  position: absolute;
  top: -20px;
  display: block;
  animation-name: confetti-fall;
  animation-timing-function: cubic-bezier(0.22, 0.61, 0.36, 1);
  animation-iteration-count: 1;
  animation-fill-mode: both;
}
</style>
