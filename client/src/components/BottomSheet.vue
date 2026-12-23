<script setup lang="ts">
import { X } from "@lucide/vue";
import { onBeforeUnmount, watch } from "vue";

const props = withDefaults(
  defineProps<{
    modelValue: boolean;
    title?: string;
    closable?: boolean;
  }>(),
  {
    title: "",
    closable: true
  }
);

const emit = defineEmits<{ "update:modelValue": [value: boolean] }>();

let locked = false;

function setLock(next: boolean): void {
  if (typeof document === "undefined" || locked === next) return;
  locked = next;
  document.body.classList.toggle("no-scroll", next);
}

function close(): void {
  if (props.closable) emit("update:modelValue", false);
}

function onKeydown(event: KeyboardEvent): void {
  if (event.key === "Escape" && props.modelValue) close();
}

watch(
  () => props.modelValue,
  (open) => {
    setLock(open);
    if (open) window.addEventListener("keydown", onKeydown);
    else window.removeEventListener("keydown", onKeydown);
  },
  { immediate: true }
);

onBeforeUnmount(() => {
  setLock(false);
  window.removeEventListener("keydown", onKeydown);
});
</script>

<template>
  <Teleport to="body">
    <Transition name="sheet">
      <div v-if="modelValue" class="sheet-root">
        <div class="sheet-backdrop" @click="close" />
        <section class="sheet-panel" role="dialog" aria-modal="true" :aria-label="title || '弹窗'">
          <div class="sheet-handle" />
          <header v-if="title || $slots.head" class="sheet-head">
            <h2 v-if="title" class="sheet-title">{{ title }}</h2>
            <slot name="head" />
            <button
              v-if="closable"
              class="icon-btn icon-btn--sm icon-btn--ghost"
              type="button"
              aria-label="关闭"
              @click="close"
            >
              <X :size="18" :stroke-width="2.2" />
            </button>
          </header>
          <div class="sheet-body">
            <slot />
          </div>
          <div v-if="$slots.actions" class="sheet-actions">
            <slot name="actions" />
          </div>
        </section>
      </div>
    </Transition>
  </Teleport>
</template>
