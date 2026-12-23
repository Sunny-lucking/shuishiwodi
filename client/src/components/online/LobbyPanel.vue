<script setup lang="ts">
import { MAX_PLAYERS, undercoverRange } from "@wodi/shared";
import {
  Copy,
  Crown,
  Link2,
  Minus,
  Play,
  Plus,
  Settings2,
  Users
} from "@lucide/vue";
import { computed } from "vue";
import BaseButton from "@/components/BaseButton.vue";
import PlayerAvatar from "@/components/PlayerAvatar.vue";
import { copyText } from "@/lib/clipboard";
import { useOnlineStore } from "@/stores/online";
import { useUiStore } from "@/stores/ui";

const online = useOnlineStore();
const ui = useUiStore();

const room = computed(() => online.room);
const isOffline = computed(() => room.value?.mode === "offline");
const playerCount = computed(() => room.value?.players.length ?? 0);
const connectedCount = computed(
  () => room.value?.players.filter((player) => player.connected).length ?? 0
);
const range = computed(() => undercoverRange(playerCount.value));
const canStart = computed(() => Boolean(online.isHost) && connectedCount.value >= 3);
const busy = computed(() => online.actionPending !== null);
const inviteLink = computed(() => {
  if (!room.value) return "";
  return `${window.location.origin}${import.meta.env.BASE_URL}${room.value.mode}?code=${room.value.code}`;
});
const startHint = computed(() => {
  if (connectedCount.value < 3) {
    return `还差 ${3 - connectedCount.value} 位在线玩家`;
  }
  if (!online.isHost) {
    return isOffline.value
      ? "房主发牌后，每个人用自己的手机看词"
      : "房主按下开始后，系统会统一发牌";
  }
  return isOffline.value
    ? "发牌后每位玩家在自己的手机上查看词语"
    : "开始后将无法再修改卧底人数";
});

async function copyInvite(): Promise<void> {
  const success = await copyText(inviteLink.value);
  ui.toast(
    success ? "邀请链接已复制，发给朋友吧" : "复制失败，请手动分享房间号",
    success ? "lime" : "coral",
    2200
  );
}

async function changeUndercover(delta: number): Promise<void> {
  if (!online.isHost || busy.value || !room.value) return;
  const next = Math.min(
    range.value.max,
    Math.max(range.value.min, room.value.settings.undercoverCount + delta)
  );
  if (next === room.value.settings.undercoverCount) return;
  await online.updateSettings(next);
}

async function startGame(): Promise<void> {
  if (!canStart.value) return;
  await online.startGame();
}
</script>

<template>
  <section v-if="room" class="lobby">
    <header class="lobby__hero anim-up">
      <div class="lobby__topline">
        <span class="kicker">
          <i class="live-dot" /> {{ isOffline ? "OFFLINE ROOM" : "WAITING ROOM" }}
        </span>
        <span class="lobby__count"><Users :size="12" /> {{ playerCount }} / {{ MAX_PLAYERS }}</span>
      </div>
      <h1 class="display">
        <template v-if="isOffline">人齐了，<br /><em>就发牌。</em></template>
        <template v-else>人齐了，<br /><em>就开演。</em></template>
      </h1>
      <p class="lobby__desc">
        {{
          isOffline
            ? "每个人用自己的手机加入房间。房主发牌后各自看词，并手动淘汰玩家。"
            : "把房间号发给朋友。等所有人坐定，由房主按下开始。"
        }}
      </p>

      <div class="invite-card">
        <div class="invite-card__left">
          <span class="invite-card__label">房间号 / ROOM CODE</span>
          <strong class="tabular">{{ room.code }}</strong>
          <span class="invite-card__sub">4 位数字，输入即可入座</span>
        </div>
        <button class="invite-card__copy" type="button" @click="copyInvite">
          <Copy :size="17" />
          <span>复制<br />邀请</span>
        </button>
        <span class="invite-card__notch invite-card__notch--top" />
        <span class="invite-card__notch invite-card__notch--bottom" />
      </div>
    </header>

    <section class="lobby-card anim-up">
      <div class="lobby-card__head">
        <div>
          <span class="lobby-card__num">01</span>
          <h2>已经入座</h2>
        </div>
        <span class="chip">{{ connectedCount }} 在线</span>
      </div>

      <div class="seats">
        <div
          v-for="player in room.players"
          :key="player.id"
          class="seat"
          :class="{ 'is-offline': !player.connected, 'is-me': player.id === online.me?.id }"
        >
          <div class="seat__avatar">
            <PlayerAvatar
              :name="player.name"
              :avatar="player.avatar"
              :size="42"
              :ring="player.isHost"
            />
            <span v-if="player.isHost" class="seat__crown">
              <Crown :size="10" fill="currentColor" />
            </span>
          </div>
          <div class="seat__info">
            <strong>{{ player.name }}</strong>
            <span>
              <template v-if="!player.connected">离线</template>
              <template v-else-if="player.isHost">房主</template>
              <template v-else>玩家</template>
              <i v-if="player.id === online.me?.id">· 你</i>
            </span>
          </div>
          <span class="seat__dot" :class="{ 'is-off': !player.connected }" />
        </div>

        <button
          v-if="playerCount < MAX_PLAYERS"
          class="seat seat--invite"
          type="button"
          @click="copyInvite"
        >
          <span class="seat__plus"><Plus :size="19" /></span>
          <span class="seat__invite-text">邀请朋友<small>复制链接</small></span>
        </button>
      </div>

      <p v-if="playerCount < 3" class="lobby-card__hint">
        再叫 {{ 3 - playerCount }} 位朋友就能开局，人越多越热闹。
      </p>
    </section>

    <section class="settings-card anim-up">
      <div class="settings-card__head">
        <span class="settings-card__icon"><Settings2 :size="16" /></span>
        <div>
          <h2>本局配方</h2>
          <span>{{ online.isHost ? "只有房主能调整" : "由房主设置" }}</span>
        </div>
      </div>

      <div class="setting-row">
        <div class="setting-row__label">
          <strong>卧底人数</strong>
          <span>最多 {{ range.max }} 人，始终是少数派</span>
        </div>
        <div v-if="online.isHost" class="mini-stepper">
          <button
            type="button"
            :disabled="busy || room.settings.undercoverCount <= range.min"
            aria-label="减少卧底"
            @click="changeUndercover(-1)"
          >
            <Minus :size="16" :stroke-width="2.6" />
          </button>
          <strong class="tabular">{{ room.settings.undercoverCount }}</strong>
          <button
            type="button"
            :disabled="busy || room.settings.undercoverCount >= range.max"
            aria-label="增加卧底"
            @click="changeUndercover(1)"
          >
            <Plus :size="16" :stroke-width="2.6" />
          </button>
        </div>
        <strong v-else class="setting-value">{{ room.settings.undercoverCount }} 人</strong>
      </div>

      <div class="composition" aria-hidden="true">
        <span
          v-for="index in playerCount"
          :key="index"
          :class="{ 'is-spy': index > playerCount - room.settings.undercoverCount }"
        />
      </div>

      <div class="composition-legend">
        <span><i class="legend-civilian" /> 平民 {{ playerCount - room.settings.undercoverCount }}</span>
        <span><i class="legend-spy" /> 卧底 {{ room.settings.undercoverCount }}</span>
      </div>
    </section>

    <button class="share-note anim-up" type="button" @click="copyInvite">
      <Link2 :size="15" />
      <span>朋友不在身边？复制邀请链接，点开就能入座。</span>
      <Copy :size="14" />
    </button>

    <div class="lobby-actions">
      <BaseButton
        v-if="online.isHost"
        :variant="isOffline ? 'lime' : 'coral'"
        size="lg"
        block
        :disabled="!canStart || busy"
        :loading="online.actionPending === 'start'"
        @click="startGame"
      >
        <template #icon><Play :size="17" fill="currentColor" /></template>
        {{ isOffline ? "开始发牌" : "开始游戏" }} · {{ connectedCount }} 人
      </BaseButton>
      <div v-else class="waiting">
        <span class="waiting__dots"><i /><i /><i /></span>
        <div>
          <strong>{{ isOffline ? "等待房主发牌" : "等待房主开始" }}</strong>
          <span>发牌后，你的词只会显示在自己手机上</span>
        </div>
      </div>
      <p class="lobby-actions__hint">{{ startHint }}</p>
    </div>
  </section>
</template>

<style scoped>
.lobby {
  padding-bottom: calc(28px + var(--safe-bottom));
}

.lobby__hero {
  padding: 18px 2px 0;
}

.lobby__topline {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 10px;
}

.live-dot {
  width: 7px;
  height: 7px;
  background: var(--green);
  border-radius: 50%;
  box-shadow: 0 0 0 3px rgba(22, 163, 74, 0.14);
}

.lobby__count {
  display: inline-flex;
  align-items: center;
  gap: 4px;
  font-size: 9.5px;
  font-weight: 800;
  color: var(--muted);
}

.lobby__hero h1 {
  margin-top: 14px;
  font-size: clamp(48px, 14.5vw, 64px);
  line-height: 0.95;
}

.lobby__hero h1 em {
  font-style: normal;
  color: var(--coral);
}

.lobby__desc {
  max-width: 300px;
  margin-top: 14px;
  font-size: 12.5px;
  line-height: 1.7;
  color: var(--muted);
}

.invite-card {
  position: relative;
  display: flex;
  align-items: center;
  gap: 12px;
  margin-top: 20px;
  padding: 16px 17px;
  overflow: hidden;
  color: var(--text-bright);
  background:
    radial-gradient(circle at 100% 0%, rgba(22, 163, 74, 0.12), transparent 42%),
    var(--panel-strong);
  border: 1px solid var(--line-strong);
  border-radius: 16px;
  box-shadow: var(--shadow);
}

.invite-card__left {
  display: grid;
  flex: 1;
  gap: 1px;
  min-width: 0;
}

.invite-card__label {
  font-size: 7.5px;
  font-weight: 800;
  letter-spacing: 0.15em;
  color: rgba(27, 27, 31, 0.42);
}

.invite-card strong {
  font-family: var(--font-mono);
  font-size: 38px;
  font-weight: 800;
  letter-spacing: 0.12em;
  line-height: 1.15;
  text-indent: 0.12em;
  color: var(--text-bright);
}

.invite-card__sub {
  font-size: 8.5px;
  color: rgba(27, 27, 31, 0.42);
}

.invite-card__copy {
  display: grid;
  justify-items: center;
  gap: 4px;
  width: 68px;
  height: 68px;
  flex: 0 0 auto;
  place-content: center;
  color: var(--lime);
  background: rgba(22, 163, 74, 0.08);
  border: 1px solid rgba(22, 163, 74, 0.32);
  border-radius: 13px;
  box-shadow: 0 0 18px rgba(22, 163, 74, 0.08);
  font-family: var(--font-mono);
  font-size: 7px;
  font-weight: 700;
  line-height: 1.35;
  text-align: center;
}

.invite-card__copy:active {
  transform: translateY(2px);
  box-shadow: none;
}

.invite-card__notch {
  position: absolute;
  right: 84px;
  width: 12px;
  height: 12px;
  background: var(--paper);
  border: 1px solid var(--line-strong);
  border-radius: 50%;
}

.invite-card__notch--top {
  top: -7px;
}

.invite-card__notch--bottom {
  bottom: -7px;
}

.lobby-card,
.settings-card {
  margin-top: 17px;
  padding: 15px;
  background: var(--card);
  border: 1px solid var(--line-strong);
  border-radius: var(--r-lg);
  box-shadow: var(--shadow);
}

.lobby-card__head {
  display: flex;
  align-items: flex-start;
  justify-content: space-between;
  gap: 10px;
  margin-bottom: 12px;
}

.lobby-card__num {
  display: block;
  font-family: var(--font-display);
  font-size: 9px;
  font-weight: 900;
  letter-spacing: 0.1em;
  color: var(--coral);
}

.lobby-card__head h2 {
  font-size: 16px;
  font-weight: 900;
  letter-spacing: -0.03em;
}

.seats {
  display: grid;
  grid-template-columns: repeat(2, minmax(0, 1fr));
  gap: 7px;
}

.seat {
  display: flex;
  align-items: center;
  gap: 8px;
  min-width: 0;
  padding: 8px;
  background: var(--paper-warm);
  border: 1px solid var(--line-soft);
  border-radius: 13px;
}

.seat.is-me {
  background: color-mix(in srgb, var(--lime) 28%, var(--card));
  border-color: color-mix(in srgb, var(--lime-deep) 46%, var(--line));
}

.seat.is-offline {
  opacity: 0.55;
}

.seat__avatar {
  position: relative;
  flex: 0 0 auto;
}

.seat__crown {
  position: absolute;
  top: -3px;
  right: -3px;
  display: inline-flex;
  align-items: center;
  justify-content: center;
  width: 16px;
  height: 16px;
  color: var(--yellow);
  background: rgba(245, 158, 11, 0.12);
  border: 1px solid rgba(245, 158, 11, 0.35);
  border-radius: 50%;
}

.seat__info {
  display: grid;
  min-width: 0;
  flex: 1;
}

.seat__info strong {
  overflow: hidden;
  font-size: 11.5px;
  font-weight: 900;
  white-space: nowrap;
  text-overflow: ellipsis;
}

.seat__info span {
  overflow: hidden;
  font-size: 8px;
  color: var(--muted);
  white-space: nowrap;
  text-overflow: ellipsis;
}

.seat__info i {
  font-style: normal;
  color: var(--coral);
  font-weight: 800;
}

.seat__dot {
  width: 5px;
  height: 5px;
  flex: 0 0 auto;
  background: var(--green);
  border-radius: 50%;
}

.seat__dot.is-off {
  background: var(--muted-2);
}

.seat--invite {
  justify-content: center;
  background: transparent;
  border-style: dashed;
  border-color: var(--line);
  color: var(--muted);
}

.seat__plus {
  display: inline-flex;
  align-items: center;
  justify-content: center;
  width: 30px;
  height: 30px;
  flex: 0 0 auto;
  background: var(--paper);
  border: 1px solid var(--line);
  border-radius: 50%;
}

.seat__invite-text {
  display: grid;
  gap: 1px;
  font-size: 10px;
  font-weight: 800;
  color: var(--ink-2);
  text-align: left;
}

.seat__invite-text small {
  font-size: 8px;
  font-weight: 600;
  color: var(--muted-2);
}

.lobby-card__hint {
  margin-top: 10px;
  font-size: 9.5px;
  line-height: 1.5;
  color: var(--muted);
}

.settings-card__head {
  display: flex;
  align-items: center;
  gap: 9px;
  padding-bottom: 12px;
  border-bottom: 1px dashed var(--line);
}

.settings-card__icon {
  display: inline-flex;
  align-items: center;
  justify-content: center;
  width: 32px;
  height: 32px;
  background: var(--paper-warm);
  border-radius: 9px;
}

.settings-card__head h2 {
  font-size: 13.5px;
  font-weight: 900;
}

.settings-card__head span {
  font-size: 8.5px;
  color: var(--muted);
}

.setting-row {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 10px;
  padding: 13px 0 10px;
}

.setting-row__label {
  display: grid;
  gap: 2px;
}

.setting-row__label strong {
  font-size: 13px;
  font-weight: 900;
}

.setting-row__label span {
  font-size: 8.5px;
  color: var(--muted);
}

.mini-stepper {
  display: flex;
  align-items: center;
  gap: 1px;
  padding: 2px;
  background: var(--paper-warm);
  border: 1px solid var(--line);
  border-radius: 11px;
}

.mini-stepper button {
  display: inline-flex;
  align-items: center;
  justify-content: center;
  width: 31px;
  height: 31px;
  border-radius: 8px;
}

.mini-stepper button:active:not(:disabled) {
  background: var(--card);
}

.mini-stepper button:disabled {
  opacity: 0.28;
}

.mini-stepper strong {
  min-width: 24px;
  font-family: var(--font-display);
  font-size: 17px;
  font-weight: 900;
  text-align: center;
}

.setting-value {
  font-family: var(--font-display);
  font-size: 22px;
  font-weight: 900;
}

.composition {
  display: flex;
  gap: 3px;
}

.composition span {
  height: 6px;
  flex: 1;
  background: var(--lime);
  border-radius: 999px;
}

.composition span.is-spy {
  background: var(--coral);
}

.composition-legend {
  display: flex;
  gap: 12px;
  margin-top: 7px;
  font-size: 8.5px;
  color: var(--muted);
}

.composition-legend span {
  display: inline-flex;
  align-items: center;
  gap: 4px;
}

.composition-legend i {
  width: 5px;
  height: 5px;
  border-radius: 50%;
}

.legend-civilian {
  background: var(--lime-deep);
}

.legend-spy {
  background: var(--coral);
}

.share-note {
  display: flex;
  align-items: center;
  gap: 8px;
  width: 100%;
  margin-top: 14px;
  padding: 10px 2px;
  color: var(--muted);
  text-align: left;
  font-size: 9.5px;
  line-height: 1.5;
}

.share-note span {
  flex: 1;
}

.share-note svg:last-child {
  color: var(--muted-2);
}

.lobby-actions {
  display: grid;
  gap: 8px;
  margin-top: 18px;
}

.lobby-actions__hint {
  font-size: 10px;
  color: var(--muted);
  text-align: center;
}

.waiting {
  display: flex;
  align-items: center;
  justify-content: center;
  gap: 10px;
  min-height: 56px;
  padding: 9px 14px;
  background: var(--card);
  border: 1px solid var(--line-strong);
  border-radius: 16px;
  box-shadow: var(--shadow);
}

.waiting__dots {
  display: inline-flex;
  gap: 3px;
}

.waiting__dots i {
  width: 5px;
  height: 5px;
  background: var(--coral);
  border-radius: 50%;
  animation: typing 1.2s infinite;
}

.waiting__dots i:nth-child(2) {
  animation-delay: 0.15s;
}

.waiting__dots i:nth-child(3) {
  animation-delay: 0.3s;
}

.waiting div {
  display: grid;
  gap: 1px;
}

.waiting strong {
  font-size: 12px;
  font-weight: 900;
}

.waiting span {
  font-size: 8.5px;
  color: var(--muted);
}

@media (max-width: 359px) {
  .seats {
    grid-template-columns: 1fr;
  }

  .invite-card strong {
    font-size: 36px;
  }
}
</style>
