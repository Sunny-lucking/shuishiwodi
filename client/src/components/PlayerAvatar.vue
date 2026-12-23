<script setup lang="ts">
import { AVATAR_PRESETS } from "@wodi/shared";
import { computed } from "vue";

const props = withDefaults(
  defineProps<{
    name: string;
    avatar?: number;
    size?: number;
    muted?: boolean;
    ring?: boolean;
  }>(),
  {
    avatar: 0,
    size: 42,
    muted: false,
    ring: false
  }
);

const preset = computed(() => AVATAR_PRESETS[props.avatar] ?? AVATAR_PRESETS[0]);
const initial = computed(() => {
  const chars = Array.from(props.name.trim());
  const first = chars[0] ?? "?";
  return /[a-z]/.test(first) ? first.toUpperCase() : first;
});
const style = computed(() => ({
  width: `${props.size}px`,
  height: `${props.size}px`,
  background: preset.value?.bg ?? "#ff2b4e",
  color: preset.value?.fg ?? "#fff8ec",
  fontSize: `${Math.max(13, Math.round(props.size * 0.4))}px`,
  borderColor: props.ring ? "var(--line-strong)" : "rgba(20, 20, 30, 0.08)"
}));
</script>

<template>
  <span
    class="avatar"
    :class="{ 'avatar--muted': muted }"
    :style="style"
    :title="name"
    aria-hidden="true"
  >
    {{ initial }}
    <span v-if="muted" class="avatar__slash" />
  </span>
</template>

<style scoped>
.avatar {
  position: relative;
  display: inline-flex;
  flex: 0 0 auto;
  align-items: center;
  justify-content: center;
  overflow: hidden;
  font-weight: 900;
  letter-spacing: -0.03em;
  border: 1.5px solid rgba(20, 20, 30, 0.18);
  border-radius: 50%;
  filter: saturate(0.95);
}

.avatar--muted {
  filter: grayscale(1) brightness(1.04);
  opacity: 0.62;
}

.avatar__slash {
  position: absolute;
  width: 130%;
  height: 2px;
  background: currentColor;
  opacity: 0.7;
  transform: rotate(-45deg);
}
</style>
