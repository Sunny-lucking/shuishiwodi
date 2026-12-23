<script setup lang="ts">
import BaseButton from "@/components/BaseButton.vue";
import BottomSheet from "@/components/BottomSheet.vue";

withDefaults(
  defineProps<{
    modelValue: boolean;
    title: string;
    description?: string;
    confirmText?: string;
    cancelText?: string;
    tone?: "coral" | "danger" | "ink" | "lime";
    loading?: boolean;
  }>(),
  {
    description: "",
    confirmText: "确认",
    cancelText: "再想想",
    tone: "coral",
    loading: false
  }
);

const emit = defineEmits<{
  "update:modelValue": [value: boolean];
  confirm: [];
  cancel: [];
}>();

function close(): void {
  emit("update:modelValue", false);
  emit("cancel");
}
</script>

<template>
  <BottomSheet
    :model-value="modelValue"
    :title="title"
    @update:model-value="emit('update:modelValue', $event)"
  >
    <slot />
    <p v-if="description" class="confirm-desc">{{ description }}</p>
    <template #actions>
      <BaseButton
        :variant="tone"
        size="lg"
        block
        :loading="loading"
        @click="emit('confirm')"
      >
        {{ confirmText }}
      </BaseButton>
      <BaseButton variant="ghost" block :disabled="loading" @click="close">
        {{ cancelText }}
      </BaseButton>
    </template>
  </BottomSheet>
</template>

<style scoped>
.confirm-desc {
  color: var(--muted);
  font-size: 13.5px;
  line-height: 1.7;
}

.confirm-desc:first-child {
  margin-top: 0;
}

.confirm-desc:not(:first-child) {
  margin-top: 12px;
}
</style>
