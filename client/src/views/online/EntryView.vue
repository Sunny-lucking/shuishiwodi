<script setup lang="ts">
import { AVATAR_PRESETS, type RoomMode } from "@wodi/shared";
import {
  ArrowRight,
  CircleHelp,
  DoorOpen,
  Hash,
  Smartphone,
  Sparkles,
  Users,
  Wifi
} from "@lucide/vue";
import { computed, onMounted, ref } from "vue";
import { useRoute, useRouter } from "vue-router";
import BaseButton from "@/components/BaseButton.vue";
import PlayerAvatar from "@/components/PlayerAvatar.vue";
import TopBar from "@/components/TopBar.vue";
import { useOnlineStore } from "@/stores/online";
import { useUiStore } from "@/stores/ui";

const props = defineProps<{ mode: RoomMode }>();

const router = useRouter();
const route = useRoute();
const online = useOnlineStore();
const ui = useUiStore();

const isOffline = computed(() => props.mode === "offline");
const mode = ref<"create" | "join">("create");
const name = ref(online.profileName);
const code = ref("");
const error = ref("");
const avatar = ref(online.profileAvatar);

const busy = computed(() =>
  ["create", "join"].includes(online.actionPending ?? "")
);
const canSubmit = computed(() => {
  if (!name.value.trim()) return false;
  if (mode.value === "join" && !/^\d{4}$/.test(code.value)) return false;
  return true;
});

const headline = computed(() => {
  if (isOffline.value) {
    return mode.value === "create"
      ? ["开一间线下房，", "各自看自己的牌。"]
      : ["输入房间号，", "坐进线下牌桌。"];
  }
  return mode.value === "create"
    ? ["开一间房，", "等朋友进来。"]
    : ["输个号码，", "坐进牌桌。"];
});

const description = computed(() =>
  isOffline.value
    ? "每个人用自己的手机加入房间、查看自己的词。房主在裁决台手动淘汰，身份终局揭晓。"
    : "每人一块屏幕，系统自动发牌、计时和计票。异地局也能玩出当面互撕的味道。"
);

onMounted(() => {
  const queryCode = typeof route.query.code === "string" ? route.query.code : "";
  if (/^\d{4}$/.test(queryCode)) {
    mode.value = "join";
    code.value = queryCode;
  }
  if (online.fatalError) {
    error.value = online.fatalError;
  }
});

function switchMode(next: "create" | "join"): void {
  mode.value = next;
  error.value = "";
}

function onCodeInput(event: Event): void {
  const target = event.target as HTMLInputElement;
  code.value = target.value.replace(/\D/g, "").slice(0, 4);
  target.value = code.value;
}

async function submit(): Promise<void> {
  const trimmed = name.value.trim();
  if (!trimmed) {
    error.value = "先给自己起个昵称";
    return;
  }
  if (mode.value === "join" && !/^\d{4}$/.test(code.value)) {
    error.value = "请输入 4 位房间号";
    return;
  }
  error.value = "";
  const roomCode =
    mode.value === "create"
      ? await online.createRoom(trimmed, avatar.value, props.mode)
      : await online.joinRoom(code.value, trimmed, avatar.value);
  if (roomCode) {
    const targetMode = online.room?.mode ?? props.mode;
    void router.push(`/${targetMode}/room/${roomCode}`);
  }
}
</script>

<template>
  <main class="page entry">
    <TopBar :title="isOffline ? '线下开局' : '线上开局'" back-to="/">
      <template #actions>
        <button class="icon-btn icon-btn--ghost" type="button" aria-label="玩法" @click="ui.openRules">
          <CircleHelp :size="20" />
        </button>
      </template>
    </TopBar>

    <header class="entry__head anim-up">
      <div class="entry__signal">
        <span />
        {{ isOffline ? "OFFLINE · 同一空间" : "ONLINE · 实时同步" }}
      </div>
      <h1 class="page-title">
        {{ headline[0] }}<br />
        {{ headline[1] }}
      </h1>
      <p class="page-sub">{{ description }}</p>
      <div class="entry__chips">
        <span class="chip"><Users :size="11" /> 3–16 人</span>
        <span class="chip">
          <Smartphone v-if="isOffline" :size="11" />
          <Wifi v-else :size="11" />
          {{ isOffline ? "各自看词" : "实时同步" }}
        </span>
        <span class="chip"><Sparkles :size="11" /> 无需注册</span>
      </div>
    </header>

    <div class="entry-card anim-up">
      <div class="mode-tabs" role="tablist" aria-label="创建或加入房间">
        <button
          type="button"
          role="tab"
          :aria-selected="mode === 'create'"
          :class="{ 'is-active': mode === 'create' }"
          @click="switchMode('create')"
        >
          <DoorOpen :size="16" />
          创建房间
        </button>
        <button
          type="button"
          role="tab"
          :aria-selected="mode === 'join'"
          :class="{ 'is-active': mode === 'join' }"
          @click="switchMode('join')"
        >
          <Hash :size="16" />
          加入房间
        </button>
      </div>

      <form class="entry-form" @submit.prevent="submit">
        <Transition name="field-swap" mode="out-in">
          <label v-if="mode === 'join'" key="code" class="field code-field">
            <span class="field__label">房间号 / ROOM CODE</span>
            <input
              :value="code"
              class="input input--code"
              type="text"
              inputmode="numeric"
              autocomplete="one-time-code"
              maxlength="4"
              placeholder="0000"
              aria-label="四位房间号"
              @input="onCodeInput"
            />
            <span class="field__hint">向房主索要 4 位数字房间号</span>
          </label>
        </Transition>

        <div class="field">
          <span class="field__label">你的昵称</span>
          <input
            v-model="name"
            class="input"
            type="text"
            maxlength="10"
            placeholder="怎么称呼你？"
            autocomplete="nickname"
            enterkeyhint="done"
            @input="error = ''"
          />
        </div>

        <div class="avatar-field">
          <span class="field__label">选个头像色</span>
          <div class="avatar-row">
            <button
              v-for="(preset, index) in AVATAR_PRESETS"
              :key="preset.label"
              class="avatar-choice"
              :class="{ 'is-active': avatar === index }"
              type="button"
              :aria-label="`选择${preset.label}头像`"
              :aria-pressed="avatar === index"
              @click="avatar = index"
            >
              <PlayerAvatar :name="name || '?'" :avatar="index" :size="38" />
              <span v-if="avatar === index" class="avatar-choice__check">✓</span>
            </button>
          </div>
        </div>

        <div v-if="error" class="entry__error">{{ error }}</div>

        <BaseButton
          type="submit"
          size="lg"
          block
          :variant="mode === 'create' ? (isOffline ? 'lime' : 'coral') : 'ink'"
          :loading="busy"
          :disabled="!canSubmit || busy"
        >
          {{ mode === "create" ? (isOffline ? "创建线下房间" : "创建我的房间") : "加入这间房" }}
          <template #icon><ArrowRight :size="18" /></template>
        </BaseButton>
      </form>

      <div class="entry-card__foot">
        <span class="entry-card__divider" />
        <p>
          {{
            mode === "create"
              ? isOffline
                ? "创建后把房间号发给在场朋友，每个人用自己的手机加入。"
                : "创建后把房间号发给朋友，人齐后由你开局。"
              : isOffline
                ? "加入后等房主发牌，自己的词只会显示在自己手机上。"
                : "加入后等待房主发牌，所有操作都会实时同步。"
          }}
        </p>
      </div>
    </div>

    <section class="entry-notes anim-up">
      <div class="note">
        <span class="note__num">01</span>
        <div><strong>各看各的词</strong><p>每个人用自己的手机查看，卧底身份不会显示。</p></div>
      </div>
      <div class="note">
        <span class="note__num">02</span>
        <div v-if="isOffline">
          <strong>房主裁决</strong>
          <p>房主在裁决台手动淘汰玩家，可撤销、终局揭晓。</p>
        </div>
        <div v-else>
          <strong>轮流发言</strong>
          <p>听完全场描述，再投出最可疑的人。</p>
        </div>
      </div>
      <div class="note">
        <span class="note__num">03</span>
        <div><strong>断线能续上</strong><p>刷新页面也不怕，房间身份会留在本机。</p></div>
      </div>
    </section>

    <p class="entry__foot">
      {{ isOffline ? "线下房间" : "线上房间" }}保存在内存中 · 服务器重启后会清空
    </p>
  </main>
</template>

<style scoped>
.entry {
  background:
    radial-gradient(circle at 100% 4%, rgba(255, 43, 78, 0.15), transparent 24%),
    radial-gradient(circle at 0% 34%, rgba(22, 163, 74, 0.18), transparent 20%),
    var(--paper);
}

.entry__head {
  padding: 16px 2px 0;
}

.entry__signal {
  display: inline-flex;
  align-items: center;
  gap: 6px;
  margin-bottom: 14px;
  font-size: 8.5px;
  font-weight: 900;
  letter-spacing: 0.16em;
  color: var(--ink-2);
}

.entry__signal span {
  width: 7px;
  height: 7px;
  background: var(--green);
  border-radius: 50%;
  animation: pulse-ring 2.2s ease-out infinite;
}

.entry__chips {
  display: flex;
  flex-wrap: wrap;
  gap: 6px;
  margin-top: 15px;
}

.entry-card {
  margin-top: 20px;
  padding: 16px;
  background: var(--card);
  border: 1px solid var(--line-strong);
  border-radius: var(--r-lg);
  box-shadow: var(--shadow);
}

.mode-tabs {
  display: grid;
  grid-template-columns: 1fr 1fr;
  gap: 4px;
  padding: 3px;
  background: var(--paper-deep);
  border-radius: 12px;
}

.mode-tabs button {
  display: inline-flex;
  align-items: center;
  justify-content: center;
  gap: 5px;
  height: 38px;
  font-size: 12px;
  font-weight: 800;
  color: var(--muted);
  border-radius: 9px;
  transition:
    background 0.15s ease,
    color 0.15s ease;
}

.mode-tabs button.is-active {
  color: var(--ink);
  background: var(--card);
  box-shadow: var(--shadow-sm);
}

.entry-form {
  display: grid;
  gap: 16px;
  margin-top: 18px;
}

.entry-form > *,
.entry-card,
.avatar-field {
  min-width: 0;
}

.code-field {
  animation: fade-up 0.25s ease both;
}

.field-swap-enter-active,
.field-swap-leave-active {
  transition:
    opacity 0.18s ease,
    transform 0.18s ease;
}

.field-swap-enter-from {
  opacity: 0;
  transform: translateY(-5px);
}

.field-swap-leave-to {
  opacity: 0;
  transform: translateY(5px);
}

.entry-form .input {
  max-width: 100%;
  background: var(--paper);
}

.entry-form .input--code {
  background: var(--card);
}

.avatar-field {
  display: grid;
  gap: 8px;
}

.avatar-row {
  display: grid;
  grid-template-columns: repeat(4, 42px);
  justify-content: space-between;
  gap: 9px 6px;
}

.avatar-choice {
  position: relative;
  display: inline-flex;
  align-items: center;
  justify-content: center;
  width: 42px;
  height: 42px;
  border: 1.5px solid transparent;
  border-radius: 50%;
  transition:
    transform 0.14s ease,
    border-color 0.14s ease;
}

.avatar-choice.is-active {
  border-color: rgba(22, 163, 74, 0.65);
  box-shadow: 0 0 14px rgba(22, 163, 74, 0.14);
  transform: translateY(-2px);
}

.avatar-choice__check {
  position: absolute;
  right: -2px;
  bottom: -2px;
  display: inline-flex;
  align-items: center;
  justify-content: center;
  width: 15px;
  height: 15px;
  color: var(--text-bright);
  background: var(--panel-strong);
  border: 1.5px solid var(--card);
  border-radius: 50%;
  font-size: 7px;
  font-weight: 900;
}

.entry__error {
  padding: 9px 11px;
  color: var(--red);
  background: rgba(255, 43, 78, 0.08);
  border: 1px solid rgba(255, 43, 78, 0.18);
  border-radius: 10px;
  font-size: 11px;
  font-weight: 700;
}

.entry-card__foot {
  display: grid;
  justify-items: center;
  gap: 10px;
  margin-top: 16px;
  padding-top: 13px;
  border-top: 1px dashed var(--line);
}

.entry-card__divider {
  display: none;
}

.entry-card__foot p {
  max-width: 280px;
  font-size: 10px;
  line-height: 1.65;
  color: var(--muted);
  text-align: center;
}

.entry-notes {
  display: grid;
  gap: 0;
  margin-top: 18px;
  padding: 3px 14px;
  background: var(--paper-warm);
  border: 1px solid var(--line);
  border-radius: var(--r-md);
}

.note {
  display: flex;
  align-items: flex-start;
  gap: 11px;
  padding: 11px 0;
}

.note + .note {
  border-top: 1px dashed var(--line);
}

.note__num {
  font-family: var(--font-display);
  font-size: 17px;
  font-weight: 900;
  line-height: 1.1;
  color: var(--coral);
}

.note strong {
  font-size: 12px;
  font-weight: 900;
}

.note p {
  margin-top: 1px;
  font-size: 10.5px;
  line-height: 1.6;
  color: var(--muted);
}

.entry__foot {
  margin-top: 20px;
  font-size: 9px;
  color: var(--muted-2);
  text-align: center;
}

@media (max-width: 359px) {
  .avatar-row {
    gap: 1px;
  }

  .avatar-choice {
    width: 38px;
    height: 38px;
  }

  .avatar-choice :deep(.avatar) {
    width: 34px !important;
    height: 34px !important;
  }
}
</style>
