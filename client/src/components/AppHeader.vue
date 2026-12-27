<script setup lang="ts">
import { computed } from "vue";
import { AppHeader as SharedAppHeader, type HeaderBrand } from "@peigexing/auth-kit/vue";

/**
 * 本站顶栏：复用 @peigexing/auth-kit 的公共头部（与「小账本」/ 培歌行 / 听文同款）
 * 品牌 + 返回 + 任意门/登录头像；页面专属操作通过 actions 插槽补充。
 */
const props = withDefaults(
  defineProps<{
    sub?: string;
    back?: boolean;
    explore?: boolean;
    room?: boolean;
  }>(),
  {
    sub: "谁是卧底 · 推理社交",
    back: false,
    explore: true,
    room: false
  }
);
const emit = defineEmits<{ back: [] }>();

const brand = computed<HeaderBrand>(() => ({
  mark: "卧",
  name: "培歌行",
  sub: props.sub,
  to: "https://123.249.108.2",
  ariaLabel: "培歌行"
}));
</script>

<template>
  <SharedAppHeader
    class="wodi-header"
    :class="{ 'wodi-header--room': room }"
    :brand="brand"
    :back="back"
    :explore="explore"
    me-to="/me"
    me-external
    @back="emit('back')"
  >
    <template #actions>
      <slot name="actions" />
    </template>
  </SharedAppHeader>
</template>
