<script setup lang="ts">
withDefaults(
  defineProps<{
    size?: "sm" | "md" | "lg";
    showWord?: boolean;
    subtitle?: string;
    href?: string;
  }>(),
  { size: "md", showWord: true, subtitle: "", href: "" }
);
</script>

<template>
  <component
    :is="href ? 'a' : 'span'"
    class="pbrand"
    :class="[`pbrand--${size}`, { 'pbrand--link': href }]"
    :href="href || undefined"
  >
    <span class="pbrand__mark">行</span>
    <span v-if="showWord || subtitle" class="pbrand__body">
      <span v-if="showWord" class="pbrand__word">培歌行</span>
      <span v-if="subtitle" class="pbrand__sub">{{ subtitle }}</span>
    </span>
  </component>
</template>

<style scoped>
.pbrand {
  display: inline-flex;
  align-items: center;
  gap: 8px;
  flex: none;
  color: inherit;
  text-decoration: none;
}

.pbrand--link {
  cursor: pointer;
  -webkit-tap-highlight-color: transparent;
  transition: opacity 0.18s ease, transform 0.18s ease;
}

.pbrand--link:hover {
  opacity: 0.82;
}

.pbrand--link:active {
  transform: scale(0.97);
}

.pbrand__mark {
  display: grid;
  place-items: center;
  flex: none;
  background: var(--coral);
  color: #fff;
  font-weight: 700;
  line-height: 1;
  box-shadow: 0 4px 12px rgba(255, 43, 78, 0.28);
}

.pbrand__body {
  display: grid;
  line-height: 1.15;
}

.pbrand__word {
  font-weight: 700;
  letter-spacing: -0.02em;
  color: var(--ink);
}

.pbrand__sub {
  margin-top: 2px;
  font-size: 9px;
  font-weight: 600;
  letter-spacing: 0.08em;
  color: var(--muted);
  white-space: nowrap;
}

.pbrand--sm .pbrand__mark {
  width: 22px;
  height: 22px;
  border-radius: 7px;
  font-size: 12px;
}
.pbrand--sm .pbrand__word {
  font-size: 14px;
}

.pbrand--md .pbrand__mark {
  width: 30px;
  height: 30px;
  border-radius: 9px;
  font-size: 17px;
}
.pbrand--md .pbrand__word {
  font-size: 17px;
}

.pbrand--lg .pbrand__mark {
  width: 40px;
  height: 40px;
  border-radius: 12px;
  font-size: 22px;
}
.pbrand--lg .pbrand__word {
  font-size: 21px;
}
.pbrand--lg .pbrand__sub {
  font-size: 10px;
  margin-top: 3px;
}
</style>
