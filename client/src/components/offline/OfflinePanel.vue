<script setup lang="ts">
import type { PlayerView } from "@wodi/shared";
import {
  Eye,
  EyeOff,
  LockKeyhole,
  RotateCcw,
  ShieldCheck,
  Skull,
  Trophy,
  Undo2,
  UserX,
  Users
} from "@lucide/vue";
import { computed, ref } from "vue";
import BaseButton from "@/components/BaseButton.vue";
import ConfettiBurst from "@/components/ConfettiBurst.vue";
import ConfirmSheet from "@/components/ConfirmSheet.vue";
import PlayerAvatar from "@/components/PlayerAvatar.vue";
import { useOnlineStore } from "@/stores/online";
import { useUiStore } from "@/stores/ui";

const online = useOnlineStore();
const ui = useUiStore();

const wordVisible = ref(false);
const target = ref<PlayerView | null>(null);
const confirmOpen = ref(false);

const room = computed(() => online.room);
const phase = computed(() => room.value?.phase ?? "lobby");
const isHost = computed(() => online.isHost);
const me = computed(() => online.me);
const word = computed(() => online.word);
const hasSeenWord = computed(() => online.hasSeenWord);
const winner = computed(() => room.value?.winner ?? null);
const reveal = computed(() => room.value?.reveal ?? null);
const isEnded = computed(() => phase.value === "ended");
const isWinner = computed(() => Boolean(winner.value) && !isEnded.value);
const alivePlayers = computed(() => online.alivePlayers);
const seenCount = computed(() => room.value?.seenCount ?? 0);
const aliveCount = computed(() => room.value?.aliveCount ?? 0);
const undercoverCount = computed(
  () => reveal.value?.undercoverIds.length ?? room.value?.settings.undercoverCount ?? 0
);
const civilianCount = computed(() => (room.value?.players.length ?? 0) - undercoverCount.value);
const winnerLabel = computed(() => (winner.value === "civilian" ? "平民" : "卧底"));
const busy = computed(() => online.actionPending !== null);
const eliminationLog = computed(() => {
  if (!room.value) return [];
  return room.value.eliminations
    .map((record, index) => {
      const player = room.value?.players.find((item) => item.id === record.playerId);
      return player ? { index: index + 1, player } : null;
    })
    .filter((item): item is { index: number; player: PlayerView } => item !== null);
});

function toggleWord(): void {
  if (!word.value || isEnded.value) return;
  wordVisible.value = !wordVisible.value;
  if (wordVisible.value && !hasSeenWord.value) {
    void online.markSeen();
  }
}

function askEliminate(player: PlayerView): void {
  if (!isHost.value || isEnded.value || isWinner.value || !player.alive) return;
  target.value = player;
  confirmOpen.value = true;
}

async function confirmEliminate(): Promise<void> {
  const player = target.value;
  if (!player) return;
  const success = await online.eliminate(player.id);
  if (success) {
    confirmOpen.value = false;
    target.value = null;
    ui.toast(`已淘汰 ${player.name}`, "dark", 1800);
  }
}

async function undo(): Promise<void> {
  if (busy.value) return;
  if (await online.undoElimination()) {
    ui.toast("已撤销上一步淘汰", "dark", 1600);
  }
}

async function revealRoles(): Promise<void> {
  if (busy.value) return;
  if (await online.reveal()) {
    window.scrollTo({ top: 0, behavior: "smooth" });
  }
}

async function restart(): Promise<void> {
  if (busy.value) return;
  await online.restart();
}

function statusText(player: PlayerView): string {
  if (player.alive) return player.hasSeenWord ? "已看词" : "未看词";
  return `第 ${player.eliminatedRound ?? "?"} 位出局`;
}
</script>

<template>
  <section v-if="room" class="offline-panel">
    <ConfettiBurst :active="isEnded" :count="42" />

    <template v-if="!isEnded">
      <header class="off-head anim-up">
        <div class="off-head__line">
          <span class="off-mode">OFFLINE / {{ isHost ? "HOST" : "PLAYER" }}</span>
          <span class="off-live"><i /> {{ isWinner ? "胜负已定" : "进行中" }}</span>
          <span class="off-alive"><Users :size="11" /> {{ aliveCount }} 人</span>
        </div>
        <h1 class="off-title">{{ isHost ? "房主裁决台" : "你的身份牌" }}</h1>
        <p class="off-sub">
          {{
            isHost
              ? "每位玩家都在自己的手机上查看词语。点选玩家即可手动淘汰。"
              : "看住自己的词。房主会在裁决台手动淘汰玩家，被淘汰后继续围观。"
          }}
        </p>
      </header>

      <button
        class="off-word"
        :class="{ 'is-open': wordVisible }"
        type="button"
        :aria-expanded="wordVisible"
        @click="toggleWord"
      >
        <span class="off-word__glow" aria-hidden="true" />
        <div class="off-word__top">
          <span class="off-word__label"><LockKeyhole :size="11" /> 你的秘密词</span>
          <span class="off-word__toggle">
            {{ wordVisible ? "点击遮住" : "点击查看" }}
            <EyeOff v-if="wordVisible" :size="14" />
            <Eye v-else :size="14" />
          </span>
        </div>
        <div class="off-word__body">
          <span v-if="!wordVisible" class="off-word__mask">
            <ShieldCheck :size="21" />
            <span>只有你能看到</span>
          </span>
          <strong v-else :class="{ 'is-long': Array.from(word ?? '').length > 6 }">
            {{ word }}
          </strong>
        </div>
        <div class="off-word__foot">
          <span>已看词 {{ seenCount }} / {{ aliveCount }}</span>
          <span class="off-word__stamp">LOCAL SESSION</span>
        </div>
      </button>

      <div v-if="isWinner" class="off-win" :class="`off-win--${winner}`">
        <div class="off-win__icon"><Trophy :size="21" /></div>
        <div>
          <span>GAME OVER</span>
          <h2>{{ winner === "civilian" ? "平民阵营" : "卧底阵营" }}胜出</h2>
          <p>{{ isHost ? "点击揭晓身份，公开所有人的词。" : "等待房主揭晓身份。" }}</p>
        </div>
        <BaseButton v-if="isHost" variant="lime" size="sm" @click="revealRoles">
          揭晓
        </BaseButton>
      </div>

      <section class="off-roster">
        <div class="off-section-head">
          <h2>场上玩家</h2>
          <span>{{ seenCount }} / {{ aliveCount }} 已看词</span>
        </div>

        <div v-if="isHost" class="off-tiles">
          <button
            v-for="player in room.players"
            :key="player.id"
            class="off-tile"
            :class="{ 'is-out': !player.alive, 'is-me': player.id === me?.id }"
            type="button"
            :disabled="!player.alive || isEnded || isWinner"
            :aria-label="player.alive ? `淘汰 ${player.name}` : `${player.name} 已出局`"
            @click="askEliminate(player)"
          >
            <span v-if="!player.alive" class="off-tile__out">OUT</span>
            <PlayerAvatar
              :name="player.name"
              :avatar="player.avatar"
              :size="46"
              :muted="!player.alive"
            />
            <span class="off-tile__name">{{ player.name }}</span>
            <span class="off-tile__status" :class="{ 'is-out': !player.alive }">
              {{ statusText(player) }}
            </span>
            <span v-if="player.alive && !isWinner" class="off-tile__action">
              <UserX :size="13" /> 淘汰
            </span>
          </button>
        </div>

        <div v-else class="off-list">
          <div
            v-for="player in room.players"
            :key="player.id"
            class="off-row"
            :class="{ 'is-out': !player.alive, 'is-me': player.id === me?.id }"
          >
            <PlayerAvatar
              :name="player.name"
              :avatar="player.avatar"
              :size="38"
              :muted="!player.alive"
            />
            <div class="off-row__info">
              <strong>{{ player.name }}<i v-if="player.id === me?.id">你</i></strong>
              <span>{{ statusText(player) }}</span>
            </div>
            <span class="off-row__tag" :class="{ 'is-out': !player.alive }">
              {{ player.alive ? "在场" : "OUT" }}
            </span>
          </div>
        </div>

        <div v-if="isHost" class="off-controls">
          <button
            v-if="room.eliminations.length"
            class="off-undo"
            type="button"
            :disabled="busy"
            @click="undo"
          >
            <Undo2 :size="14" /> 撤销上一步淘汰
          </button>
          <p class="off-hint">
            <Skull :size="13" />
            淘汰不会公开身份；房主也可以淘汰自己。胜负确定后即可揭晓。
          </p>
        </div>
        <div v-else class="off-wait">
          <span class="off-wait__dots"><i /><i /><i /></span>
          等待房主裁决 · 不要给其他人看你的屏幕
        </div>
      </section>

      <div v-if="eliminationLog.length" class="off-log">
        <div class="off-log__head">
          <span>OUT LOG / 淘汰记录</span>
          <button v-if="isHost" type="button" :disabled="busy" @click="undo">
            <Undo2 :size="12" /> 撤销
          </button>
        </div>
        <div class="off-log__items">
          <span v-for="item in eliminationLog" :key="item.player.id">
            <i>{{ String(item.index).padStart(2, "0") }}</i>{{ item.player.name }}
          </span>
        </div>
      </div>
    </template>

    <template v-else>
      <header class="off-result__head anim-up">
        <div class="off-result__topline">
          <span class="off-mode">CASE CLOSED / 身份揭晓</span>
          <span class="off-result__serial">FINAL · {{ room.players.length }}P</span>
        </div>
        <span class="off-result__pre">这一局，</span>
        <h1 class="off-result__title">
          {{ winnerLabel }}<br /><em>胜利</em>
        </h1>
        <p class="off-result__desc">
          {{
            winner === "civilian"
              ? "所有卧底都被房主裁决出局。平民守住了自己的词。"
              : "卧底人数已不少于平民。演技，也是一种实力。"
          }}
        </p>
      </header>

      <section class="off-result__words anim-up">
        <div class="off-result__word off-result__word--civilian">
          <span>平民词 / CIVILIAN</span>
          <strong>{{ reveal?.civilianWord }}</strong>
          <i>{{ civilianCount }} 人拿到</i>
        </div>
        <div class="off-result__vs">VS</div>
        <div class="off-result__word off-result__word--undercover">
          <span>卧底词 / UNDERCOVER</span>
          <strong>{{ reveal?.undercoverWord }}</strong>
          <i>{{ undercoverCount }} 人拿到</i>
        </div>
      </section>

      <section class="off-result__roster anim-up">
        <div class="off-section-head">
          <h2>身份名单</h2>
          <span>THE REVEAL</span>
        </div>
        <div class="off-result__list">
          <div
            v-for="player in room.players"
            :key="player.id"
            class="off-result__player"
            :class="{ 'is-spy': reveal?.undercoverIds.includes(player.id), 'is-out': !player.alive }"
          >
            <PlayerAvatar
              :name="player.name"
              :avatar="player.avatar"
              :size="38"
              :muted="!player.alive"
            />
            <div class="off-result__info">
              <strong>{{ player.name }}</strong>
              <span>{{ reveal?.words[player.id] ?? "—" }}</span>
            </div>
            <span
              class="off-role"
              :class="reveal?.undercoverIds.includes(player.id) ? 'off-role--spy' : 'off-role--civilian'"
            >
              {{ reveal?.undercoverIds.includes(player.id) ? "卧底" : "平民" }}
            </span>
          </div>
        </div>
      </section>

      <p class="off-result__foot">本局由房主手动裁决 · 词语已公开，下一局重新洗牌。</p>

      <div v-if="isHost" class="off-result__actions">
        <BaseButton variant="lime" size="lg" block :loading="busy" @click="restart">
          <template #icon><RotateCcw :size="17" /></template>
          原班人马，再来一局
        </BaseButton>
        <p>回到大厅，保留当前玩家，重新发牌</p>
      </div>
      <div v-else class="off-wait">
        <span class="off-wait__dots"><i /><i /><i /></span>
        等待房主开启新一局
      </div>
    </template>

    <ConfirmSheet
      v-model="confirmOpen"
      title="确认淘汰？"
      :description="
        target
          ? `将 ${target.name} 淘汰出局。身份不会公开，胜负确定后可揭晓；误操作可以撤销。`
          : ''
      "
      confirm-text="确认淘汰"
      cancel-text="再想想"
      tone="coral"
      :loading="online.actionPending === 'eliminate'"
      @confirm="confirmEliminate"
    >
      <div v-if="target" class="off-confirm">
        <PlayerAvatar :name="target.name" :avatar="target.avatar" :size="52" />
        <div>
          <strong>{{ target.name }}</strong>
          <span>即将离开牌桌</span>
        </div>
        <Skull :size="23" />
      </div>
    </ConfirmSheet>
  </section>
</template>

<style scoped>
.offline-panel {
  padding-bottom: calc(38px + var(--safe-bottom));
}

.off-head {
  padding: 16px 2px 8px;
}

.off-head__line {
  display: flex;
  align-items: center;
  gap: 8px;
}

.off-mode {
  font-family: var(--font-mono);
  font-size: 8px;
  font-weight: 800;
  letter-spacing: 0.14em;
  color: var(--lime);
}

.off-live {
  display: inline-flex;
  align-items: center;
  gap: 4px;
  padding: 3px 7px;
  font-size: 8px;
  font-weight: 800;
  color: var(--ink-2);
  background: rgba(22, 163, 74, 0.08);
  border: 1px solid rgba(22, 163, 74, 0.24);
  border-radius: 999px;
}

.off-live i {
  width: 4px;
  height: 4px;
  background: var(--green);
  border-radius: 50%;
  box-shadow: 0 0 8px var(--green);
}

.off-alive {
  display: inline-flex;
  align-items: center;
  gap: 3px;
  margin-left: auto;
  font-size: 8.5px;
  font-weight: 700;
  color: var(--muted);
}

.off-title {
  margin-top: 12px;
  font-family: var(--font-display);
  font-size: clamp(34px, 10vw, 44px);
  font-weight: 900;
  letter-spacing: -0.06em;
  line-height: 1.05;
}

.off-sub {
  max-width: 330px;
  margin-top: 8px;
  font-size: 11.5px;
  line-height: 1.65;
  color: var(--muted);
}

.off-word {
  position: relative;
  width: 100%;
  margin-top: 8px;
  padding: 12px 14px 10px;
  overflow: hidden;
  color: var(--ink);
  text-align: left;
  background:
    radial-gradient(circle at 100% 0%, rgba(22, 163, 74, 0.12), transparent 44%),
    var(--panel-strong);
  border: 1px solid var(--line-strong);
  border-radius: 16px;
  box-shadow: var(--shadow);
}

.off-word__glow {
  position: absolute;
  right: -40px;
  bottom: -70px;
  width: 140px;
  height: 140px;
  background: rgba(22, 163, 74, 0.08);
  border-radius: 50%;
  filter: blur(8px);
}

.off-word__top,
.off-word__foot {
  position: relative;
  z-index: 1;
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 8px;
}

.off-word__label {
  display: inline-flex;
  align-items: center;
  gap: 4px;
  font-size: 8px;
  font-weight: 800;
  letter-spacing: 0.1em;
  color: var(--lime);
}

.off-word__toggle {
  display: inline-flex;
  align-items: center;
  gap: 4px;
  font-size: 8px;
  font-weight: 700;
  color: var(--muted);
}

.off-word__body {
  position: relative;
  z-index: 1;
  display: grid;
  min-height: 58px;
  place-items: center;
  padding: 5px 0;
}

.off-word__mask {
  display: flex;
  align-items: center;
  gap: 6px;
  font-size: 9px;
  font-weight: 700;
  color: var(--muted);
}

.off-word__body strong {
  font-family: var(--font-display);
  font-size: clamp(32px, 9.5vw, 42px);
  font-weight: 900;
  letter-spacing: -0.04em;
  line-height: 1.15;
  text-align: center;
  overflow-wrap: anywhere;
}

.off-word__body strong.is-long {
  font-size: clamp(23px, 7vw, 30px);
}

.off-word__foot {
  font-family: var(--font-mono);
  font-size: 7px;
  letter-spacing: 0.06em;
  color: var(--muted-2);
}

.off-word__stamp {
  font-size: 6px;
  letter-spacing: 0.12em;
  opacity: 0.6;
}

.off-win {
  display: flex;
  align-items: center;
  gap: 10px;
  margin-top: 12px;
  padding: 12px;
  border: 1px solid var(--line-strong);
  border-radius: 14px;
  background: var(--panel);
  box-shadow: var(--shadow);
}

.off-win--civilian {
  background: rgba(22, 163, 74, 0.06);
  border-color: rgba(22, 163, 74, 0.3);
}

.off-win--undercover {
  background: rgba(255, 43, 78, 0.06);
  border-color: rgba(255, 43, 78, 0.3);
}

.off-win--undercover .off-win__icon {
  color: var(--coral);
  background: rgba(255, 43, 78, 0.1);
  border-color: rgba(255, 43, 78, 0.32);
}

.off-win__icon {
  display: inline-flex;
  align-items: center;
  justify-content: center;
  width: 38px;
  height: 38px;
  flex: 0 0 auto;
  color: var(--lime);
  background: rgba(22, 163, 74, 0.1);
  border: 1px solid rgba(22, 163, 74, 0.3);
  border-radius: 50%;
}

.off-win > div:nth-child(2) {
  display: grid;
  flex: 1;
  gap: 1px;
}

.off-win span {
  font-family: var(--font-mono);
  font-size: 7px;
  font-weight: 800;
  letter-spacing: 0.12em;
  color: var(--muted);
}

.off-win h2 {
  font-size: 16px;
  font-weight: 900;
}

.off-win p {
  font-size: 9px;
  color: var(--muted);
}

.off-roster {
  margin-top: 18px;
}

.off-section-head {
  display: flex;
  align-items: flex-end;
  justify-content: space-between;
  gap: 10px;
  margin-bottom: 10px;
}

.off-section-head h2 {
  font-size: 17px;
  font-weight: 900;
  letter-spacing: -0.03em;
}

.off-section-head span {
  font-family: var(--font-mono);
  font-size: 7.5px;
  letter-spacing: 0.06em;
  color: var(--muted);
}

.off-tiles {
  display: grid;
  grid-template-columns: repeat(2, minmax(0, 1fr));
  gap: 8px;
}

.off-tile {
  position: relative;
  display: grid;
  justify-items: center;
  gap: 4px;
  min-height: 126px;
  padding: 12px 8px 9px;
  overflow: hidden;
  text-align: center;
  background: var(--panel);
  border: 1px solid var(--line-strong);
  border-radius: 14px;
  box-shadow: var(--shadow-sm);
  transition:
    border-color 0.15s ease,
    background 0.15s ease,
    transform 0.15s ease;
}

.off-tile:active:not(:disabled) {
  transform: translateY(1px);
  border-color: var(--coral);
}

.off-tile.is-me {
  background: rgba(22, 163, 74, 0.06);
  border-color: rgba(22, 163, 74, 0.28);
}

.off-tile.is-out {
  opacity: 0.52;
  border-style: dashed;
  box-shadow: none;
}

.off-tile__name {
  max-width: 100%;
  overflow: hidden;
  font-size: 12.5px;
  font-weight: 800;
  white-space: nowrap;
  text-overflow: ellipsis;
}

.off-tile__status {
  font-family: var(--font-mono);
  font-size: 7.5px;
  color: var(--green);
}

.off-tile__status.is-out {
  color: var(--muted-2);
}

.off-tile__action {
  display: inline-flex;
  align-items: center;
  gap: 3px;
  margin-top: 2px;
  padding: 2px 7px;
  font-size: 8px;
  font-weight: 800;
  color: var(--coral);
  background: rgba(255, 43, 78, 0.08);
  border: 1px solid rgba(255, 43, 78, 0.25);
  border-radius: 999px;
}

.off-tile__out {
  position: absolute;
  top: 7px;
  right: 7px;
  padding: 2px 5px;
  font-family: var(--font-mono);
  font-size: 6.5px;
  font-weight: 800;
  letter-spacing: 0.1em;
  color: var(--muted);
  border: 1px solid var(--line);
  border-radius: 4px;
}

.off-list {
  display: grid;
  gap: 6px;
}

.off-row {
  display: flex;
  align-items: center;
  gap: 9px;
  padding: 8px 10px;
  background: var(--panel);
  border: 1px solid var(--line);
  border-radius: 12px;
}

.off-row.is-me {
  border-color: rgba(22, 163, 74, 0.3);
}

.off-row.is-out {
  opacity: 0.55;
}

.off-row__info {
  display: grid;
  flex: 1;
  min-width: 0;
  gap: 1px;
}

.off-row__info strong {
  display: flex;
  align-items: center;
  gap: 5px;
  overflow: hidden;
  font-size: 12px;
  font-weight: 800;
  white-space: nowrap;
  text-overflow: ellipsis;
}

.off-row__info i {
  padding: 1px 5px;
  font-size: 7px;
  font-style: normal;
  color: var(--lime);
  border: 1px solid rgba(22, 163, 74, 0.3);
  border-radius: 999px;
}

.off-row__info span {
  font-family: var(--font-mono);
  font-size: 7.5px;
  color: var(--muted);
}

.off-row__tag {
  font-family: var(--font-mono);
  font-size: 7px;
  font-weight: 800;
  letter-spacing: 0.08em;
  color: var(--green);
}

.off-row__tag.is-out {
  color: var(--muted-2);
}

.off-controls {
  display: grid;
  gap: 8px;
  margin-top: 12px;
}

.off-undo {
  display: inline-flex;
  align-items: center;
  justify-content: center;
  gap: 5px;
  min-height: 36px;
  font-size: 10px;
  font-weight: 700;
  color: var(--muted);
  background: transparent;
  border: 1px dashed var(--line);
  border-radius: 10px;
}

.off-hint {
  display: flex;
  align-items: flex-start;
  gap: 5px;
  font-size: 9px;
  line-height: 1.55;
  color: var(--muted-2);
}

.off-wait {
  display: flex;
  align-items: center;
  justify-content: center;
  gap: 7px;
  margin-top: 12px;
  padding: 11px;
  font-size: 9.5px;
  font-weight: 700;
  color: var(--muted);
  text-align: center;
  border: 1px dashed var(--line);
  border-radius: 10px;
}

.off-wait__dots {
  display: inline-flex;
  gap: 3px;
}

.off-wait__dots i {
  width: 4px;
  height: 4px;
  background: var(--lime);
  border-radius: 50%;
  animation: typing 1.2s infinite;
}

.off-wait__dots i:nth-child(2) {
  animation-delay: 0.15s;
}

.off-wait__dots i:nth-child(3) {
  animation-delay: 0.3s;
}

.off-log {
  margin-top: 16px;
  padding: 11px 12px;
  background: rgba(255, 43, 78, 0.04);
  border: 1px solid rgba(255, 43, 78, 0.16);
  border-radius: 12px;
}

.off-log__head {
  display: flex;
  align-items: center;
  justify-content: space-between;
  font-family: var(--font-mono);
  font-size: 7px;
  letter-spacing: 0.08em;
  color: var(--coral);
}

.off-log__head button {
  display: inline-flex;
  align-items: center;
  gap: 3px;
  font-size: 8px;
  color: var(--muted);
}

.off-log__items {
  display: flex;
  flex-wrap: wrap;
  gap: 5px;
  margin-top: 7px;
}

.off-log__items span {
  display: inline-flex;
  align-items: center;
  gap: 4px;
  padding: 3px 7px;
  font-size: 8.5px;
  color: var(--ink-2);
  background: rgba(20, 20, 30, 0.03);
  border: 1px solid var(--line);
  border-radius: 999px;
}

.off-log__items i {
  font-family: var(--font-mono);
  font-size: 6.5px;
  font-style: normal;
  color: var(--coral);
}

.off-confirm {
  display: flex;
  align-items: center;
  gap: 10px;
  margin-bottom: 12px;
  padding: 12px;
  background: var(--panel);
  border: 1px solid var(--line);
  border-radius: 13px;
}

.off-confirm div {
  display: grid;
  flex: 1;
  gap: 1px;
}

.off-confirm strong {
  font-size: 16px;
  font-weight: 900;
}

.off-confirm span {
  font-size: 10px;
  color: var(--muted);
}

.off-confirm > svg {
  color: var(--coral);
}

/* 结算 */

.off-result__head {
  padding: 22px 0 0;
}

.off-result__topline {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 10px;
}

.off-result__serial {
  font-family: var(--font-mono);
  font-size: 7.5px;
  letter-spacing: 0.1em;
  color: var(--muted-2);
}

.off-result__pre {
  display: block;
  margin-top: 18px;
  font-size: 11px;
  font-weight: 700;
  color: var(--muted);
}

.off-result__title {
  margin-top: 4px;
  font-family: var(--font-display);
  font-size: clamp(62px, 19vw, 84px);
  font-weight: 900;
  letter-spacing: -0.07em;
  line-height: 0.94;
}

.off-result__title em {
  font-style: normal;
  color: var(--lime);
}

.off-result__desc {
  max-width: 310px;
  margin-top: 14px;
  font-size: 12px;
  line-height: 1.65;
  color: var(--ink-2);
}

.off-result__words {
  display: grid;
  grid-template-columns: 1fr 25px 1fr;
  align-items: center;
  gap: 4px;
  margin-top: 20px;
}

.off-result__word {
  display: grid;
  gap: 2px;
  min-height: 108px;
  padding: 12px;
  background: var(--panel);
  border: 1px solid var(--line-strong);
  border-radius: 14px;
  box-shadow: var(--shadow-sm);
}

.off-result__word span {
  font-family: var(--font-mono);
  font-size: 6.5px;
  letter-spacing: 0.06em;
  color: var(--muted);
}

.off-result__word strong {
  align-self: center;
  font-family: var(--font-display);
  font-size: clamp(23px, 7vw, 31px);
  font-weight: 900;
  letter-spacing: -0.04em;
  line-height: 1.1;
  overflow-wrap: anywhere;
}

.off-result__word i {
  font-size: 8px;
  font-style: normal;
  color: var(--muted);
}

.off-result__word--civilian {
  border-color: rgba(22, 163, 74, 0.35);
  background: rgba(22, 163, 74, 0.06);
}

.off-result__word--undercover {
  border-color: rgba(255, 43, 78, 0.35);
  background: rgba(255, 43, 78, 0.06);
}

.off-result__vs {
  font-family: var(--font-mono);
  font-size: 8px;
  color: var(--muted-2);
  text-align: center;
}

.off-result__roster {
  margin-top: 18px;
}

.off-result__list {
  display: grid;
  gap: 5px;
}

.off-result__player {
  display: flex;
  align-items: center;
  gap: 9px;
  padding: 8px 10px;
  background: var(--panel);
  border: 1px solid var(--line);
  border-radius: 11px;
}

.off-result__player.is-spy {
  background: rgba(255, 43, 78, 0.06);
  border-color: rgba(255, 43, 78, 0.3);
}

.off-result__player.is-out {
  opacity: 0.66;
}

.off-result__info {
  display: grid;
  flex: 1;
  min-width: 0;
  gap: 0;
}

.off-result__info strong {
  overflow: hidden;
  font-size: 11.5px;
  font-weight: 800;
  white-space: nowrap;
  text-overflow: ellipsis;
}

.off-result__info span {
  font-size: 8px;
  color: var(--muted);
}

.off-role {
  padding: 2px 7px;
  font-family: var(--font-mono);
  font-size: 7px;
  font-weight: 800;
  letter-spacing: 0.04em;
  border: 1px solid;
  border-radius: 999px;
}

.off-role--civilian {
  color: var(--lime);
  background: rgba(22, 163, 74, 0.08);
  border-color: rgba(22, 163, 74, 0.3);
}

.off-role--spy {
  color: var(--coral);
  background: rgba(255, 43, 78, 0.08);
  border-color: rgba(255, 43, 78, 0.3);
}

.off-result__foot {
  margin-top: 16px;
  font-size: 9px;
  color: var(--muted-2);
  text-align: center;
}

.off-result__actions {
  display: grid;
  gap: 7px;
  margin-top: 18px;
  padding-top: 14px;
  border-top: 1px solid var(--line);
}

.off-result__actions p {
  font-size: 8.5px;
  color: var(--muted-2);
  text-align: center;
}
</style>
