<script setup lang="ts">
import { Send } from "@lucide/vue";
import { computed, nextTick, ref, watch } from "vue";
import BottomSheet from "@/components/BottomSheet.vue";
import PlayerAvatar from "@/components/PlayerAvatar.vue";
import { useOnlineStore } from "@/stores/online";

const online = useOnlineStore();
const draft = ref("");
const sending = ref(false);
const scroller = ref<HTMLElement | null>(null);
const inputRef = ref<HTMLInputElement | null>(null);

const open = computed({
  get: () => online.chatOpen,
  set: (value: boolean) => {
    if (value) online.openChat();
    else online.closeChat();
  }
});

const messages = computed(() => online.room?.messages ?? []);
const playerMap = computed(
  () => new Map(online.room?.players.map((player) => [player.id, player]) ?? [])
);

const timeFormatter = new Intl.DateTimeFormat("zh-CN", {
  hour: "2-digit",
  minute: "2-digit"
});

function formatTime(timestamp: number): string {
  return timeFormatter.format(new Date(timestamp));
}

function scrollToBottom(): void {
  const element = scroller.value;
  if (element) element.scrollTop = element.scrollHeight;
}

watch(
  () => [open.value, messages.value.length] as const,
  async ([isOpen]) => {
    if (!isOpen) return;
    await nextTick();
    scrollToBottom();
  }
);

async function send(): Promise<void> {
  const text = draft.value.trim();
  if (!text || sending.value) return;
  sending.value = true;
  const success = await online.sendChat(text);
  sending.value = false;
  if (success) {
    draft.value = "";
    await nextTick();
    scrollToBottom();
    inputRef.value?.focus();
  }
}
</script>

<template>
  <BottomSheet v-model="open" title="讨论区">
    <div class="chat">
      <p class="chat__meta">
        房内消息仅本局可见 · 别直接报出词语
      </p>

      <div ref="scroller" class="chat__messages">
        <div v-if="!messages.length" class="chat__empty">
          <span>还没有人说话。</span>
          <small>先抛一个不痛不痒的线索。</small>
        </div>

        <template v-for="message in messages" :key="message.id">
          <div v-if="message.kind === 'system'" class="chat-system">
            <span>{{ message.text }}</span>
          </div>
          <div
            v-else
            class="chat-row"
            :class="{ 'is-mine': message.playerId === online.me?.id }"
          >
            <PlayerAvatar
              v-if="message.playerId !== online.me?.id"
              :name="message.name ?? '?'"
              :avatar="playerMap.get(message.playerId ?? '')?.avatar ?? 0"
              :size="29"
            />
            <div class="chat-bubble">
              <div class="chat-bubble__head">
                <strong>{{ message.playerId === online.me?.id ? "你" : message.name }}</strong>
                <span>{{ formatTime(message.at) }}</span>
              </div>
              <p>{{ message.text }}</p>
            </div>
          </div>
        </template>
      </div>

      <form class="chat__form" @submit.prevent="send">
        <input
          ref="inputRef"
          v-model="draft"
          class="chat__input"
          type="text"
          maxlength="80"
          placeholder="说点什么，别直接报词…"
          autocomplete="off"
          enterkeyhint="send"
          :disabled="!online.connected"
          aria-label="输入消息"
        />
        <button
          class="chat__send"
          type="submit"
          :disabled="!draft.trim() || sending || !online.connected"
          aria-label="发送消息"
        >
          <Send :size="18" />
        </button>
      </form>
      <p v-if="!online.connected" class="chat__offline">离线中，重连后才能发送消息</p>
    </div>
  </BottomSheet>
</template>

<style scoped>
.chat {
  display: flex;
  flex-direction: column;
  height: min(58dvh, 480px);
}

.chat__meta {
  flex: 0 0 auto;
  margin-bottom: 8px;
  font-size: 9px;
  color: var(--muted-2);
  text-align: center;
}

.chat__messages {
  display: flex;
  flex: 1;
  flex-direction: column;
  gap: 9px;
  min-height: 0;
  padding: 4px 2px 12px;
  overflow-y: auto;
  overscroll-behavior: contain;
  scrollbar-width: thin;
}

.chat__empty {
  display: grid;
  margin: auto;
  gap: 3px;
  text-align: center;
  color: var(--muted);
}

.chat__empty span {
  font-size: 13px;
  font-weight: 800;
  color: var(--ink-2);
}

.chat__empty small {
  font-size: 10.5px;
}

.chat-system {
  display: flex;
  justify-content: center;
  padding: 2px 10px;
}

.chat-system span {
  max-width: 92%;
  padding: 4px 9px;
  font-size: 9px;
  line-height: 1.5;
  color: var(--muted);
  text-align: center;
  background: var(--paper-warm);
  border-radius: 999px;
}

.chat-row {
  display: flex;
  align-items: flex-end;
  gap: 6px;
  max-width: 88%;
  animation: fade-up 0.2s ease both;
}

.chat-row.is-mine {
  align-self: flex-end;
  justify-content: flex-end;
}

.chat-bubble {
  min-width: 0;
  padding: 7px 10px;
  background: var(--card);
  border: 1px solid var(--line);
  border-radius: 12px 12px 12px 4px;
}

.chat-row.is-mine .chat-bubble {
  background: rgba(22, 163, 74, 0.1);
  border-color: rgba(22, 163, 74, 0.32);
  border-radius: 12px 12px 4px 12px;
}

.chat-bubble__head {
  display: flex;
  align-items: baseline;
  gap: 6px;
  margin-bottom: 1px;
}

.chat-bubble__head strong {
  font-size: 8.5px;
  font-weight: 900;
  color: var(--muted);
}

.chat-row.is-mine .chat-bubble__head strong {
  color: var(--ink-2);
}

.chat-bubble__head span {
  font-size: 7px;
  color: var(--muted-2);
}

.chat-bubble p {
  font-size: 12px;
  line-height: 1.55;
  overflow-wrap: anywhere;
}

.chat__form {
  display: flex;
  flex: 0 0 auto;
  gap: 7px;
  align-items: center;
  padding-top: 10px;
  border-top: 1px solid var(--line-soft);
}

.chat__input {
  min-width: 0;
  flex: 1;
  height: 44px;
  padding: 0 13px;
  font-size: 16px;
  background: var(--card);
  border: 1.5px solid var(--line);
  border-radius: 13px;
  outline: none;
}

.chat__input:focus {
  border-color: var(--line-strong);
}

.chat__send {
  display: inline-flex;
  align-items: center;
  justify-content: center;
  width: 44px;
  height: 44px;
  flex: 0 0 auto;
  color: var(--text-bright);
  background: var(--coral);
  border: 1px solid var(--line-strong);
  border-radius: 13px;
  box-shadow: var(--shadow);
}

.chat__send:disabled {
  opacity: 0.32;
  box-shadow: none;
}

.chat__send:active:not(:disabled) {
  transform: translateY(2px);
  box-shadow: none;
}

.chat__offline {
  flex: 0 0 auto;
  padding-top: 5px;
  font-size: 9px;
  color: var(--coral);
  text-align: center;
}
</style>
