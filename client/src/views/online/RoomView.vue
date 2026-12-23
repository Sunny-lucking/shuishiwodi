<script setup lang="ts">
import type { RoomMode } from "@wodi/shared";
import {
  ChevronRight,
  CircleHelp,
  Copy,
  Hash,
  Link2,
  LogOut,
  MessageCircle,
  MoreHorizontal,
  VenetianMask,
  WifiOff
} from "@lucide/vue";
import { computed, nextTick, onMounted, ref, watch } from "vue";
import { onBeforeRouteLeave, useRoute, useRouter } from "vue-router";
import BaseButton from "@/components/BaseButton.vue";
import BottomSheet from "@/components/BottomSheet.vue";
import OfflinePanel from "@/components/offline/OfflinePanel.vue";
import ChatSheet from "@/components/online/ChatSheet.vue";
import GamePanel from "@/components/online/GamePanel.vue";
import LobbyPanel from "@/components/online/LobbyPanel.vue";
import ConfirmSheet from "@/components/ConfirmSheet.vue";
import TopBar from "@/components/TopBar.vue";
import { copyText } from "@/lib/clipboard";
import { useOnlineStore } from "@/stores/online";
import { useUiStore } from "@/stores/ui";

const route = useRoute();
const router = useRouter();
const online = useOnlineStore();
const ui = useUiStore();

const booting = ref(true);
const menuOpen = ref(false);
const leaveOpen = ref(false);

const code = computed(() => {
  const raw = typeof route.params.code === "string" ? route.params.code : "";
  return raw.replace(/\D/g, "").slice(0, 4);
});
const routeMode = computed<RoomMode>(() =>
  route.path.startsWith("/offline") ? "offline" : "online"
);
const phase = computed(() => online.room?.phase ?? "lobby");
const isLobby = computed(() => phase.value === "lobby");
const roomMode = computed<RoomMode>(() => online.room?.mode ?? routeMode.value);
const isOffline = computed(() => roomMode.value === "offline");
const inviteLink = computed(
  () => `${window.location.origin}${import.meta.env.BASE_URL}${roomMode.value}?code=${code.value}`
);
const room = computed(() => online.room);

onMounted(async () => {
  if (!/^\d{4}$/.test(code.value)) {
    await router.replace(`/${routeMode.value}`);
    return;
  }
  const success = await online.attachRoom(code.value);
  booting.value = false;
  if (!success) {
    await router.replace({ path: `/${routeMode.value}`, query: { code: code.value } });
  }
});

onBeforeRouteLeave(async () => {
  if (online.room) {
    await online.leaveRoom(true);
  }
  return true;
});

watch(
  () => online.fatalError,
  async (message) => {
    if (!message || booting.value) return;
    await router.replace({ path: `/${routeMode.value}`, query: { code: code.value } });
  }
);

watch(phase, async (next, previous) => {
  if (next === previous) return;
  await nextTick();
  window.scrollTo({ top: 0, behavior: "smooth" });
});

async function copy(value: string, successMessage: string): Promise<void> {
  const success = await copyText(value);
  ui.toast(success ? successMessage : "复制失败，请手动分享", success ? "lime" : "coral", 2000);
}

async function copyInvite(): Promise<void> {
  menuOpen.value = false;
  await copy(inviteLink.value, "邀请链接已复制");
}

async function copyCode(): Promise<void> {
  menuOpen.value = false;
  await copy(code.value, `房间号 ${code.value} 已复制`);
}

function openRules(): void {
  menuOpen.value = false;
  ui.openRules();
}

function requestLeave(): void {
  menuOpen.value = false;
  leaveOpen.value = true;
}

async function confirmLeave(): Promise<void> {
  leaveOpen.value = false;
  await online.leaveRoom(false);
  await router.replace("/");
}
</script>

<template>
  <main class="room-page">
    <TopBar v-if="online.room" title="房间" @back="leaveOpen = true">
      <template #default>
        <button class="room-code" type="button" aria-label="复制房间号" @click="copyCode">
          <span>房间</span>
          <strong>{{ code }}</strong>
          <Copy :size="12" />
        </button>
      </template>
      <template #actions>
        <button
          v-if="!isOffline"
          class="icon-btn icon-btn--ghost chat-btn"
          type="button"
          aria-label="讨论区"
          @click="online.openChat"
        >
          <MessageCircle :size="19" />
          <span v-if="online.unreadMessages" class="chat-btn__badge">
            {{ online.unreadMessages > 9 ? "9+" : online.unreadMessages }}
          </span>
        </button>
        <button
          class="icon-btn icon-btn--ghost"
          type="button"
          aria-label="更多操作"
          @click="menuOpen = true"
        >
          <MoreHorizontal :size="21" />
        </button>
      </template>
    </TopBar>

    <div v-if="booting" class="boot">
      <span class="boot__logo"><VenetianMask :size="34" :stroke-width="1.5" /></span>
      <p>正在进入 <strong>{{ code }}</strong> 号房间…</p>
      <span class="boot__loader" />
      <small>保持网络畅通，正在为你留座</small>
    </div>

    <template v-else-if="online.room">
      <div class="room-content">
        <div v-if="!online.connected || online.reconnecting" class="reconnect">
          <WifiOff :size="15" />
          <span>{{ online.connected ? "同步中…" : "连接断开，正在重连。你的座位会保留。" }}</span>
        </div>

        <LobbyPanel v-if="isLobby" />
        <OfflinePanel v-else-if="isOffline" />
        <GamePanel v-else />
      </div>
    </template>

    <div v-else class="room-fallback">
      <p>无法进入房间</p>
      <BaseButton
        variant="ink"
        @click="router.replace({ path: `/${routeMode}`, query: { code } })"
      >
        返回加入页
      </BaseButton>
    </div>

    <ChatSheet v-if="!isOffline" />

    <BottomSheet v-model="menuOpen" title="房间操作">
      <div class="room-menu">
        <button type="button" @click="copyInvite">
          <span class="room-menu__icon"><Link2 :size="17" /></span>
          <span><strong>复制邀请链接</strong><small>朋友点开后自动带入房间号</small></span>
          <ChevronRight :size="16" />
        </button>
        <button type="button" @click="copyCode">
          <span class="room-menu__icon"><Hash :size="17" /></span>
          <span><strong>复制房间号</strong><small>{{ code }} · 手动输入也能加入</small></span>
          <ChevronRight :size="16" />
        </button>
        <button type="button" @click="openRules">
          <span class="room-menu__icon"><CircleHelp :size="17" /></span>
          <span><strong>游戏规则</strong><small>看词、描述、投票与胜负</small></span>
          <ChevronRight :size="16" />
        </button>
        <button type="button" class="is-danger" @click="requestLeave">
          <span class="room-menu__icon"><LogOut :size="17" /></span>
          <span><strong>离开房间</strong><small>座位会被移除</small></span>
          <ChevronRight :size="16" />
        </button>
      </div>
      <p class="room-menu__note">
        {{ isOffline ? "线下房" : "线上房" }} {{ code }} · 在线
        {{ room?.players.filter((player) => player.connected).length ?? 0 }} 人
      </p>
    </BottomSheet>

    <ConfirmSheet
      v-model="leaveOpen"
      title="离开房间？"
      :description="
        online.isHost && phase !== 'ended'
          ? '你是房主。离开后，房主会自动移交给下一位在线玩家，本局继续进行。'
          : '离开后你的座位会被移除，想回来需要重新输入房间号加入。'
      "
      confirm-text="确认离开"
      cancel-text="继续游戏"
      tone="danger"
      @confirm="confirmLeave"
    />
  </main>
</template>

<style scoped>
.room-page {
  min-height: 100dvh;
  background:
    radial-gradient(circle at 100% 0%, rgba(22, 163, 74, 0.12), transparent 22%),
    var(--paper);
}

.room-content {
  padding: 0 20px;
}

.room-code {
  display: inline-flex;
  align-items: center;
  gap: 5px;
  min-height: 34px;
  padding: 0 10px;
  color: var(--ink);
  background: var(--paper-warm);
  border: 1px solid var(--line);
  border-radius: 999px;
}

.room-code span {
  font-size: 9px;
  font-weight: 700;
  color: var(--muted);
}

.room-code strong {
  font-family: var(--font-display);
  font-size: 14px;
  font-weight: 900;
  letter-spacing: 0.12em;
}

.room-code svg {
  color: var(--muted-2);
}

.chat-btn {
  position: relative;
}

.chat-btn__badge {
  position: absolute;
  top: -3px;
  right: -3px;
  display: inline-flex;
  align-items: center;
  justify-content: center;
  min-width: 17px;
  height: 17px;
  padding: 0 3px;
  font-family: var(--font-mono);
  font-size: 6px;
  font-weight: 800;
  color: #fff;
  background: linear-gradient(135deg, #ff2b4e, #e01f3f);
  border: 1px solid #fafafb;
  border-radius: 999px;
  box-shadow: 0 0 10px rgba(255, 43, 78, 0.4);
}

.reconnect {
  display: flex;
  align-items: center;
  gap: 6px;
  margin: 10px 0 -3px;
  padding: 7px 10px;
  color: var(--yellow);
  background: rgba(245, 158, 11, 0.08);
  border: 1px solid rgba(245, 158, 11, 0.28);
  border-radius: 9px;
  font-family: var(--font-mono);
  font-size: 8px;
  font-weight: 600;
}

.boot {
  display: grid;
  justify-items: center;
  gap: 8px;
  padding: min(28dvh, 200px) 30px 0;
  text-align: center;
}

.boot__logo {
  display: inline-flex;
  align-items: center;
  justify-content: center;
  width: 78px;
  height: 78px;
  margin-bottom: 5px;
  color: var(--lime);
  background: var(--panel-strong);
  border: 1px solid var(--line-strong);
  border-radius: 50%;
  box-shadow: var(--shadow-sm);
  animation: float-soft 3s ease-in-out infinite;
  --rot: 0deg;
}

.boot p {
  font-size: 13px;
  color: var(--muted);
}

.boot p strong {
  color: var(--ink);
  font-family: var(--font-display);
  letter-spacing: 0.08em;
}

.boot__loader {
  width: 24px;
  height: 24px;
  margin-top: 3px;
  border: 2px solid var(--line);
  border-top-color: var(--coral);
  border-radius: 50%;
  animation: spin 0.8s linear infinite;
}

.boot small {
  font-size: 9px;
  color: var(--muted-2);
}

.room-fallback {
  display: grid;
  justify-items: center;
  gap: 14px;
  padding-top: 28dvh;
}

.room-fallback p {
  font-size: 14px;
  font-weight: 800;
}

.room-menu {
  display: grid;
  gap: 2px;
}

.room-menu button {
  display: flex;
  align-items: center;
  gap: 10px;
  padding: 10px 7px;
  text-align: left;
  border-bottom: 1px solid var(--line-soft);
}

.room-menu button:last-child {
  border-bottom: 0;
}

.room-menu__icon {
  display: inline-flex;
  align-items: center;
  justify-content: center;
  width: 36px;
  height: 36px;
  flex: 0 0 auto;
  background: var(--paper-warm);
  border-radius: 10px;
}

.room-menu button > span:nth-child(2) {
  display: grid;
  flex: 1;
  gap: 1px;
  min-width: 0;
}

.room-menu strong {
  font-size: 12.5px;
  font-weight: 900;
}

.room-menu small {
  overflow: hidden;
  font-size: 9px;
  color: var(--muted);
  white-space: nowrap;
  text-overflow: ellipsis;
}

.room-menu button > svg {
  color: var(--muted-2);
}

.room-menu button.is-danger strong,
.room-menu button.is-danger > svg {
  color: var(--red);
}

.room-menu button.is-danger .room-menu__icon {
  color: var(--red);
  background: rgba(255, 43, 78, 0.08);
}

.room-menu__note {
  margin-top: 12px;
  font-size: 9px;
  color: var(--muted-2);
  text-align: center;
}

@media (max-width: 359px) {
  .room-content {
    padding: 0 16px;
  }

  .room-code span {
    display: none;
  }
}
</style>
