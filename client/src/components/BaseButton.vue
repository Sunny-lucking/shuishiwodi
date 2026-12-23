<script setup lang="ts">
withDefaults(
  defineProps<{
    variant?: "ink" | "coral" | "lime" | "cream" | "ghost" | "danger";
    size?: "sm" | "md" | "lg";
    block?: boolean;
    loading?: boolean;
    disabled?: boolean;
    type?: "button" | "submit";
    iconOnly?: boolean;
  }>(),
  {
    variant: "ink",
    size: "md",
    block: false,
    loading: false,
    disabled: false,
    type: "button",
    iconOnly: false
  }
);
</script>

<template>
  <button
    :type="type"
    class="btn"
    :class="[
      `btn--${variant}`,
      size !== 'md' ? `btn--${size}` : '',
      block ? 'btn--block' : '',
      iconOnly ? 'btn--icon-only' : ''
    ]"
    :disabled="disabled || loading"
    :aria-busy="loading"
  >
    <span v-if="loading" class="btn__spinner" aria-hidden="true" />
    <slot v-else name="icon" />
    <span v-if="!iconOnly"><slot /></span>
  </button>
</template>
