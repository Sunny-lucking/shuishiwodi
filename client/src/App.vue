<script setup lang="ts">
import { RouterView } from "vue-router";
import RulesSheet from "@/components/RulesSheet.vue";
import ToastStack from "@/components/ToastStack.vue";
import { useUiStore } from "@/stores/ui";

const ui = useUiStore();
</script>

<template>
  <RouterView v-slot="{ Component, route }">
    <Transition name="page" mode="out-in">
      <component :is="Component" :key="route.path" />
    </Transition>
  </RouterView>
  <ToastStack />
  <RulesSheet v-model="ui.rulesOpen" />
</template>
