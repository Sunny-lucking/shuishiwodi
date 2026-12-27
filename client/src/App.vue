<script setup lang="ts">
import { Copy, MessageCircle, MoreHorizontal } from "@lucide/vue";
import { computed, onMounted } from "vue";
import { RouterView, useRoute, useRouter } from "vue-router";
import { configureAuthKit, LoginSheet, useAuthStore } from "@peigexing/auth-kit/vue";
import AppHeader from "@/components/AppHeader.vue";
import RulesSheet from "@/components/RulesSheet.vue";
import ToastStack from "@/components/ToastStack.vue";
import { copyText } from "@/lib/clipboard";
import { useOnlineStore } from "@/stores/online";
import { useUiStore } from "@/stores/ui";

const ui = useUiStore();
configureAuthKit({
  baseUrl: import.meta.env.VITE_AUTH_API_BASE || "",
  toast: (text, kind) => ui.toast(text, kind === "success" ? "lime" : "dark")
});

const auth = useAuthStore();
const online = useOnlineStore();
const route = useRoute();
const router = useRouter();

const isRoom = computed(
  () => route.name === "online-room" || route.name === "offline-room"
);
const isOfflineRoom = computed(
  () => online.room?.mode === "offline" || route.path.startsWith("/offline")
);
const roomCode = computed(() => {
  const raw = typeof route.params.code === "string" ? route.params.code : "";
  return raw.replace(/\D/g, "").slice(0, 4);
});
const inRoom = computed(() => isRoom.value && Boolean(online.room));
const showBack = computed(() => Boolean(route.name) && route.name !== "home");

async function copyRoomCode(): Promise<void> {
  if (!roomCode.value) return;
  const success = await copyText(roomCode.value);
  ui.toast(
    success ? `房间号 ${roomCode.value} 已复制` : "复制失败，请手动分享",
    success ? "lime" : "coral",
    2000
  );
}

function onBack(): void {
  if (inRoom.value) {
    ui.leaveConfirmOpen = true;
    return;
  }
  if (isRoom.value) {
    void router.replace(isOfflineRoom.value ? "/offline" : "/online");
    return;
  }
  void router.push("/");
}

onMounted(() => {
  void auth.refresh();
});
</script>

<template>
  <AppHeader :back="showBack" :room="isRoom" @back="onBack">
    <template #actions>
      <template v-if="inRoom">
        <button
          class="hdr-room-code"
          type="button"
          aria-label="复制房间号"
          @click="copyRoomCode"
        >
          <span>房间</span>
          <strong>{{ roomCode }}</strong>
          <Copy :size="12" />
        </button>
        <button
          v-if="!isOfflineRoom"
          class="hdr-btn hdr-chat-btn"
          type="button"
          aria-label="讨论区"
          @click="online.openChat()"
        >
          <MessageCircle :size="18" />
          <span v-if="online.unreadMessages" class="hdr-chat-badge">
            {{ online.unreadMessages > 9 ? "9+" : online.unreadMessages }}
          </span>
        </button>
        <button
          class="hdr-btn"
          type="button"
          aria-label="更多操作"
          @click="ui.roomMenuOpen = true"
        >
          <MoreHorizontal :size="20" />
        </button>
      </template>
    </template>
  </AppHeader>

  <RouterView v-slot="{ Component, route }">
    <Transition name="page" mode="out-in">
      <component :is="Component" :key="route.path" />
    </Transition>
  </RouterView>
  <ToastStack />
  <RulesSheet v-model="ui.rulesOpen" />
  <LoginSheet />
</template>

<style scoped>
.hdr-btn {
  position: relative;
  display: inline-grid;
  place-items: center;
  width: 34px;
  height: 34px;
  flex: none;
  border-radius: 50%;
  color: var(--ink-2);
  background: transparent;
  transition:
    color 0.15s ease,
    background 0.15s ease,
    transform 0.12s ease;
}

.hdr-btn:hover {
  color: var(--coral);
  background: var(--paper-deep);
}

.hdr-btn:active {
  transform: scale(0.94);
}

.hdr-room-code {
  display: inline-flex;
  align-items: center;
  gap: 4px;
  height: 32px;
  padding: 0 9px;
  flex: none;
  color: var(--ink);
  background: var(--paper-warm);
  border: 1px solid var(--line);
  border-radius: 999px;
  transition:
    border-color 0.15s ease,
    background 0.15s ease;
}

.hdr-room-code:hover {
  border-color: rgba(255, 43, 78, 0.35);
  background: var(--coral-soft);
}

.hdr-room-code span {
  font-size: 9px;
  font-weight: 700;
  color: var(--muted);
}

.hdr-room-code strong {
  font-family: var(--font-display);
  font-size: 13px;
  font-weight: 900;
  letter-spacing: 0.08em;
}

.hdr-room-code svg {
  color: var(--muted-2);
}

.hdr-chat-badge {
  position: absolute;
  top: -2px;
  right: -2px;
  display: inline-flex;
  align-items: center;
  justify-content: center;
  min-width: 16px;
  height: 16px;
  padding: 0 3px;
  font-family: var(--font-mono);
  font-size: 7px;
  font-weight: 800;
  line-height: 1;
  color: #fff;
  background: var(--coral);
  border-radius: 999px;
  box-shadow: 0 0 0 2px #fff;
}
</style>
