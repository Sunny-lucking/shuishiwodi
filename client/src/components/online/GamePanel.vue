<script setup lang="ts">
import type { PlayerView } from "@wodi/shared";
import {
  AlertTriangle,
  ArrowRight,
  Check,
  ChevronRight,
  Clock3,
  Eye,
  EyeOff,
  LockKeyhole,
  MessageCircle,
  Mic,
  RotateCcw,
  ShieldQuestion,
  Skull,
  Trophy,
  Users
} from "@lucide/vue";
import { computed, onMounted, onUnmounted, ref, watch } from "vue";
import BaseButton from "@/components/BaseButton.vue";
import ConfettiBurst from "@/components/ConfettiBurst.vue";
import ConfirmSheet from "@/components/ConfirmSheet.vue";
import PlayerAvatar from "@/components/PlayerAvatar.vue";
import PlayerStrip from "@/components/online/PlayerStrip.vue";
import { useOnlineStore } from "@/stores/online";

const online = useOnlineStore();

const wordVisible = ref(false);
const nowTick = ref(Date.now());
const startConfirmOpen = ref(false);
const voteConfirmOpen = ref(false);
const voteTarget = ref<PlayerView | null>(null);
let ticker: number | undefined;

const room = computed(() => online.room);
const phase = computed(() => room.value?.phase ?? "lobby");
const isHost = computed(() => online.isHost);
const me = computed(() => online.me);
const alivePlayers = computed(() => online.alivePlayers);
const currentSpeaker = computed(() => online.currentSpeaker);
const word = computed(() => online.word);
const hasSeenWord = computed(() => online.hasSeenWord);
const isMyTurn = computed(() => Boolean(me.value && currentSpeaker.value?.id === me.value.id));
const isSpectator = computed(
  () => Boolean(me.value && !me.value.alive) && phase.value !== "ended"
);
const busy = computed(() => online.actionPending !== null);
const unseenCount = computed(() =>
  room.value ? Math.max(0, room.value.aliveCount - room.value.seenCount) : 0
);
const votedCount = computed(() => room.value?.votedIds.length ?? 0);
const myVoteTarget = computed(() => {
  if (!room.value?.myVoteTargetId) return null;
  return room.value.players.find((player) => player.id === room.value?.myVoteTargetId) ?? null;
});
const hasVoted = computed(() => Boolean(room.value?.myVoteTargetId));
const remainingSeconds = computed(() => {
  const endsAt = room.value?.discussionEndsAt;
  if (!endsAt) return 0;
  return Math.max(0, Math.ceil((endsAt - nowTick.value) / 1000));
});
const timerText = computed(() => {
  const seconds = remainingSeconds.value;
  const minutes = Math.floor(seconds / 60);
  return `${String(minutes).padStart(2, "0")}:${String(seconds % 60).padStart(2, "0")}`;
});
const timerUrgent = computed(() => remainingSeconds.value > 0 && remainingSeconds.value <= 30);
const phaseLabel = computed(() => {
  const labels: Record<string, string> = {
    reveal: "看词中",
    discussion: "发言中",
    voting: "投票中",
    result: "本轮结算",
    ended: "已结束"
  };
  return labels[phase.value] ?? phase.value;
});
const phaseTitle = computed(() => {
  switch (phase.value) {
    case "reveal":
      return "先记住你的词。";
    case "discussion":
      return "听，谁在露馅。";
    case "voting":
      return "投出最可疑的人。";
    case "result":
      return "这一轮，谁出局？";
    case "ended":
      return "真相，大白。";
    default:
      return "";
  }
});
const phaseSub = computed(() => {
  switch (phase.value) {
    case "reveal":
      return "看完别出声。所有人都看完后，由房主开始发言。";
    case "discussion":
      return `第 ${room.value?.round ?? 1} 轮描述：说自己的词，但不能直接报出它。`;
    case "voting":
      return "投票不可更改。平票时本轮无人淘汰。";
    case "result":
      return room.value?.result?.tie ? "意见太分散，这一轮没人出局。" : "身份仍然保密，下一轮继续。";
    case "ended":
      return "所有身份与词语已公开，这一局结束。";
    default:
      return "";
  }
});
const seenAlivePlayers = computed(() => room.value?.players.filter((player) => player.alive) ?? []);
const latestChat = computed(() => {
  const messages = room.value?.messages ?? [];
  for (let index = messages.length - 1; index >= 0; index -= 1) {
    const message = messages[index];
    if (message?.kind === "chat") return message;
  }
  return null;
});
const winner = computed(() => room.value?.winner ?? null);
const reveal = computed(() => room.value?.reveal ?? null);
const winnerLabel = computed(() => (winner.value === "civilian" ? "平民" : "卧底"));
const result = computed(() => room.value?.result ?? null);
const eliminatedPlayer = computed(() => {
  if (!result.value?.eliminatedId || !room.value) return null;
  return room.value.players.find((player) => player.id === result.value?.eliminatedId) ?? null;
});
const voteBreakdown = computed(() => {
  if (!room.value || !result.value) return [];
  return Object.entries(result.value.counts)
    .map(([playerId, count]) => ({
      player: room.value?.players.find((item) => item.id === playerId) ?? null,
      count
    }))
    .filter(
      (item): item is { player: PlayerView; count: number } => item.player !== null
    )
    .sort((a, b) => b.count - a.count || a.player.name.localeCompare(b.player.name));
});
const maxVoteCount = computed(() =>
  voteBreakdown.value.reduce((max, item) => Math.max(max, item.count), 1)
);
const showDock = computed(
  () => isHost.value && ["reveal", "discussion", "voting"].includes(phase.value)
);
const startHint = computed(() => {
  if (unseenCount.value > 0) return `还有 ${unseenCount.value} 人没看词`;
  return "所有人已看词，可以开始发言";
});

onMounted(() => {
  ticker = window.setInterval(() => {
    nowTick.value = Date.now();
  }, 500);
});

onUnmounted(() => {
  if (ticker) window.clearInterval(ticker);
});

watch(
  () => room.value?.phase,
  () => {
    wordVisible.value = false;
  }
);

function toggleWord(): void {
  if (!word.value || phase.value === "ended") return;
  wordVisible.value = !wordVisible.value;
  if (wordVisible.value && phase.value === "reveal" && !hasSeenWord.value) {
    void online.markSeen();
  }
}

function requestStartDiscussion(): void {
  if (busy.value || !isHost.value) return;
  if (unseenCount.value > 0) {
    startConfirmOpen.value = true;
    return;
  }
  void startDiscussion();
}

async function startDiscussion(): Promise<void> {
  startConfirmOpen.value = false;
  await online.startDiscussion();
}

async function nextSpeaker(): Promise<void> {
  if (busy.value) return;
  await online.nextSpeaker();
}

async function openVote(): Promise<void> {
  if (busy.value) return;
  await online.openVote();
}

async function finishVote(): Promise<void> {
  if (busy.value) return;
  await online.finishVote();
}

async function nextRound(): Promise<void> {
  if (busy.value) return;
  await online.nextRound();
}

async function restart(): Promise<void> {
  if (busy.value) return;
  await online.restart();
}

function askVote(player: PlayerView): void {
  if (phase.value !== "voting" || hasVoted.value || !me.value?.alive) return;
  if (player.id === me.value.id || !player.alive) return;
  voteTarget.value = player;
  voteConfirmOpen.value = true;
}

async function confirmVote(): Promise<void> {
  const target = voteTarget.value;
  if (!target) return;
  const success = await online.vote(target.id);
  if (success) {
    voteConfirmOpen.value = false;
    voteTarget.value = null;
  }
}

function isSelected(player: PlayerView): boolean {
  return room.value?.myVoteTargetId === player.id;
}
</script>

<template>
  <section v-if="room" class="online-game" :class="{ 'has-dock': showDock }">
    <ConfettiBurst :active="phase === 'ended'" :count="42" />

    <header class="og-head anim-up">
      <div class="og-head__line">
        <span class="og-round">ROUND {{ String(room.round || 1).padStart(2, "0") }}</span>
        <span class="og-phase" :class="`og-phase--${phase}`">
          <i /> {{ phaseLabel }}
        </span>
        <span class="og-alive"><Users :size="11" /> {{ room.aliveCount }} 人</span>
      </div>
      <h1 class="og-title">{{ phaseTitle }}</h1>
      <p class="og-sub">{{ phaseSub }}</p>
    </header>

    <PlayerStrip />

    <div v-if="phase !== 'ended'" class="word-wrap">
      <button
        class="secret-word"
        :class="{ 'is-open': wordVisible, 'is-urgent': !hasSeenWord && phase === 'reveal' }"
        type="button"
        :aria-expanded="wordVisible"
        @click="toggleWord"
      >
        <span class="secret-word__glow" aria-hidden="true" />
        <div class="secret-word__top">
          <span class="secret-word__label">
            <LockKeyhole :size="11" /> 你的秘密词
          </span>
          <span class="secret-word__toggle">
            {{ wordVisible ? "点一下遮住" : "点一下查看" }}
            <EyeOff v-if="wordVisible" :size="14" />
            <Eye v-else :size="14" />
          </span>
        </div>
        <div class="secret-word__body" :class="{ 'is-blurred': !wordVisible }">
          <span v-if="!wordVisible" class="secret-word__mask">
            <ShieldQuestion :size="21" />
            <span>只有你能看到</span>
          </span>
          <strong v-else :class="{ 'is-long': Array.from(word ?? '').length > 6 }">
            {{ word }}
          </strong>
        </div>
        <div class="secret-word__foot">
          <span v-if="phase === 'reveal'">已看词 {{ room.seenCount }} / {{ room.aliveCount }}</span>
          <span v-else>记住它，别说漏嘴</span>
          <span class="secret-word__stamp">CONFIDENTIAL</span>
        </div>
      </button>
    </div>

    <div v-if="isSpectator" class="spectator-banner">
      <Skull :size="16" />
      <span><strong>你已出局。</strong> 可以继续围观，但别给队友递暗号。</span>
    </div>

    <section class="phase-panel anim-up" :class="{ 'phase-panel--ended': phase === 'ended' }">
      <template v-if="phase === 'reveal'">
        <div class="phase-lead">
          <div class="phase-lead__mark"><Eye :size="22" /></div>
          <div class="phase-lead__copy">
            <span class="eyebrow">ALL CARDS DEALT</span>
            <h2>{{ unseenCount === 0 ? "所有人都看完词了。" : `还有 ${unseenCount} 人没看词。` }}</h2>
            <p>看词进度 {{ room.seenCount }} / {{ room.aliveCount }}。先别急着说话，等房主发令。</p>
          </div>
        </div>
        <div class="seen-meter" aria-hidden="true">
          <span
            v-for="player in seenAlivePlayers"
            :key="player.id"
            :class="{ 'is-seen': player.hasSeenWord }"
          />
        </div>
        <div v-if="isHost" class="phase-tip">
          <AlertTriangle v-if="unseenCount > 0" :size="14" />
          <Eye v-else :size="14" />
          <span v-if="unseenCount > 0">
            还有 {{ unseenCount }} 人没看词。你可以等所有人看完，也可以直接开始。
          </span>
          <span v-else>所有人已看词，可以开始发言。</span>
        </div>
        <div v-else class="wait-state">
          <span class="wait-state__dots"><i /><i /><i /></span>
          <span>等待房主开始发言…</span>
        </div>
      </template>

      <template v-else-if="phase === 'discussion'">
        <div class="speaker-card" :class="{ 'is-me': isMyTurn }">
          <div class="speaker-card__top">
            <span class="speaker-card__label"><Mic :size="12" /> 现在发言</span>
            <span
              class="countdown"
              :class="{ 'is-urgent': timerUrgent }"
              aria-label="发言倒计时"
            >
              <Clock3 :size="13" /> {{ timerText }}
            </span>
          </div>
          <div class="speaker-card__body">
            <div class="speaker-card__avatar">
              <PlayerAvatar
                v-if="currentSpeaker"
                :name="currentSpeaker.name"
                :avatar="currentSpeaker.avatar"
                :size="55"
              />
              <span v-else class="speaker-card__placeholder"><Mic :size="22" /></span>
              <span v-if="isMyTurn" class="speaker-card__me">YOU</span>
            </div>
            <div class="speaker-card__copy">
              <span class="eyebrow">{{ isMyTurn ? "YOUR TURN" : "SPEAKING" }}</span>
              <h2>{{ currentSpeaker?.name ?? "等待下一位" }}</h2>
              <p>
                {{
                  !currentSpeaker
                    ? "房主正在切换发言顺序。"
                    : isMyTurn
                      ? "轮到你了。描述得模糊一点，但别太模糊。"
                      : currentSpeaker.connected
                        ? "听完这句描述，再决定你信不信。"
                        : "TA 暂时离线，房主可以切到下一位。"
                }}
              </p>
            </div>
          </div>
          <div class="speaker-card__foot">
            <span>不能直接说出词语本身</span>
            <span>倒计时结束自动投票</span>
          </div>
        </div>

        <div v-if="!isHost" class="wait-state wait-state--compact">
          <span>房主控制发言节奏，别抢麦。</span>
        </div>
      </template>

      <template v-else-if="phase === 'voting'">
        <div class="vote-head">
          <div>
            <span class="eyebrow">CAST YOUR VOTE</span>
            <h2>{{ isSpectator ? "围观这一轮投票。" : "谁最像卧底？" }}</h2>
          </div>
          <div class="vote-progress">
            <strong class="tabular">{{ votedCount }}</strong>
            <span>/ {{ room.aliveCount }} 已投</span>
          </div>
        </div>

        <div class="vote-grid">
          <button
            v-for="player in alivePlayers"
            :key="player.id"
            class="vote-target"
            :class="{
              'is-me': player.id === me?.id,
              'is-selected': isSelected(player),
              'is-locked': hasVoted || !me?.alive
            }"
            type="button"
            :disabled="hasVoted || !me?.alive || player.id === me?.id"
            @click="askVote(player)"
          >
            <PlayerAvatar :name="player.name" :avatar="player.avatar" :size="45" />
            <span class="vote-target__name">{{ player.name }}</span>
            <span class="vote-target__meta">
              <template v-if="player.id === me?.id">这是你</template>
              <template v-else-if="isSelected(player)">已投给 TA</template>
              <template v-else-if="!player.connected">离线</template>
              <template v-else>投给 TA</template>
            </span>
            <span v-if="isSelected(player)" class="vote-target__check"><Check :size="12" /></span>
          </button>
        </div>

        <div v-if="myVoteTarget" class="voted-note">
          <Check :size="15" />
          <span>已投给 <strong>{{ myVoteTarget.name }}</strong>，投票不可更改。等待其他人…</span>
        </div>
        <div v-else-if="!me?.alive" class="voted-note voted-note--muted">
          <Skull :size="15" />
          <span>你已出局，本轮没有投票权。</span>
        </div>
        <p v-else class="vote-hint">投票提交后不可修改。都投完后自动结算，房主也可以提前结束。</p>
      </template>

      <template v-else-if="phase === 'result'">
        <div class="round-result">
          <div class="round-result__mark" :class="{ 'is-tie': result?.tie }">
            <template v-if="result?.tie">
              <span class="result-symbol">=</span>
            </template>
            <template v-else-if="eliminatedPlayer">
              <PlayerAvatar
                :name="eliminatedPlayer.name"
                :avatar="eliminatedPlayer.avatar"
                :size="56"
                :muted="true"
              />
            </template>
          </div>
          <span class="eyebrow">{{ result?.tie ? "DRAW / 平票" : "ELIMINATED / 出局" }}</span>
          <h2>
            {{
              result?.tie
                ? "本轮无人淘汰。"
                : `${eliminatedPlayer?.name ?? result?.eliminatedName ?? "一位玩家"} 被投出局。`
            }}
          </h2>
          <p>
            {{
              result?.tie
                ? "票数打平，身份继续保密。进入下一轮，再听一轮描述。"
                : "身份仍未公开。下一轮描述继续，卧底还在场上。"
            }}
          </p>
          <div v-if="eliminatedPlayer?.id === me?.id" class="eliminated-self">
            <Skull :size="15" /> 你出局了，但可以继续留在房间围观。
          </div>
        </div>

        <div v-if="voteBreakdown.length" class="vote-board">
          <div class="vote-board__head">
            <span class="eyebrow">VOTE BREAKDOWN</span>
            <span>{{ result?.votes.length ?? 0 }} 票有效</span>
          </div>
          <div class="vote-board__list">
            <div v-for="row in voteBreakdown" :key="row.player.id" class="vote-row">
              <PlayerAvatar
                :name="row.player.name"
                :avatar="row.player.avatar"
                :size="27"
                :muted="!row.player.alive"
              />
              <span class="vote-row__name">{{ row.player.name }}</span>
              <span class="vote-row__bar">
                <i :style="{ width: `${(row.count / maxVoteCount) * 100}%` }" />
              </span>
              <strong class="tabular">{{ row.count }}</strong>
            </div>
          </div>
          <div v-if="result?.votes.length" class="vote-detail">
            <span v-for="vote in result.votes" :key="`${vote.voterId}-${vote.targetId}`">
              {{ vote.voterName }} → {{ vote.targetName }}
            </span>
          </div>
        </div>

        <div v-if="!isHost" class="wait-state wait-state--compact">
          <span>等待房主开启第 {{ (room.round || 1) + 1 }} 轮。</span>
        </div>
        <div v-else class="inline-actions">
          <BaseButton
            variant="ink"
            size="lg"
            block
            :loading="online.actionPending === 'next-round'"
            :disabled="busy"
            @click="nextRound"
          >
            开始第 {{ (room.round || 1) + 1 }} 轮
            <template #icon><ArrowRight :size="18" /></template>
          </BaseButton>
          <p class="inline-actions__hint">下一轮直接进入描述，不再重新发牌</p>
        </div>
      </template>

      <template v-else-if="phase === 'ended'">
        <div class="end-card" :class="`end-card--${winner}`">
          <div class="end-card__stamp"><Trophy :size="24" /></div>
          <span class="eyebrow">CASE CLOSED / 身份公开</span>
          <h2 class="display">
            {{ winnerLabel }}<br /><em>胜利</em>
          </h2>
          <p>
            {{
              winner === "civilian"
                ? "所有卧底都已出局。平民守住了自己的词。"
                : "卧底人数已不少于平民。演技赢了。"
            }}
          </p>
          <div class="end-words">
            <div>
              <span>平民词</span>
              <strong>{{ reveal?.civilianWord }}</strong>
            </div>
            <div>
              <span>卧底词</span>
              <strong>{{ reveal?.undercoverWord }}</strong>
            </div>
          </div>
        </div>

        <div class="end-roster">
          <div class="section-head">
            <h2>身份名单</h2>
            <em>THE REVEAL</em>
          </div>
          <div class="end-roster__list">
            <div
              v-for="player in room.players"
              :key="player.id"
              class="end-player"
              :class="{ 'is-spy': reveal?.undercoverIds.includes(player.id) }"
            >
              <PlayerAvatar
                :name="player.name"
                :avatar="player.avatar"
                :size="36"
                :muted="!player.alive"
              />
              <div class="end-player__info">
                <strong>{{ player.name }}</strong>
                <span>{{ reveal?.words[player.id] ?? "—" }}</span>
              </div>
              <span
                class="end-role"
                :class="
                  reveal?.undercoverIds.includes(player.id)
                    ? 'end-role--spy'
                    : 'end-role--civilian'
                "
              >
                {{ reveal?.undercoverIds.includes(player.id) ? "卧底" : "平民" }}
              </span>
            </div>
          </div>
        </div>

        <div v-if="!isHost" class="wait-state wait-state--compact">
          <span>等待房主开启新一局。</span>
        </div>
        <div v-else class="inline-actions">
          <BaseButton
            variant="ink"
            size="lg"
            block
            :loading="online.actionPending === 'restart'"
            :disabled="busy"
            @click="restart"
          >
            <template #icon><RotateCcw :size="17" /></template>
            再来一局
          </BaseButton>
          <p class="inline-actions__hint">回到大厅，保留当前玩家，重新发牌</p>
        </div>
      </template>
    </section>

    <button class="chat-preview" type="button" @click="online.openChat">
      <span class="chat-preview__icon">
        <MessageCircle :size="17" />
        <i v-if="online.unreadMessages">{{ online.unreadMessages > 9 ? "9+" : online.unreadMessages }}</i>
      </span>
      <span class="chat-preview__copy">
        <strong v-if="latestChat">{{ latestChat.name }}：{{ latestChat.text }}</strong>
        <strong v-else>讨论区</strong>
        <small>{{ latestChat ? "点开继续聊" : "有疑问？说给全场听" }}</small>
      </span>
      <ChevronRight :size="16" />
    </button>

    <div v-if="showDock" class="dock game-dock">
      <template v-if="phase === 'reveal'">
        <BaseButton
          variant="coral"
          size="lg"
          block
          :loading="online.actionPending === 'discussion'"
          :disabled="busy"
          @click="requestStartDiscussion"
        >
          开始发言
          <template #icon><ArrowRight :size="18" /></template>
        </BaseButton>
        <p class="dock__hint">{{ startHint }}</p>
      </template>

      <template v-else-if="phase === 'discussion'">
        <div class="dock-split">
          <BaseButton
            variant="ink"
            size="lg"
            block
            :loading="online.actionPending === 'next'"
            :disabled="busy"
            @click="nextSpeaker"
          >
            下一位
            <template #icon><ArrowRight :size="17" /></template>
          </BaseButton>
          <BaseButton
            variant="cream"
            size="lg"
            block
            :loading="online.actionPending === 'open-vote'"
            :disabled="busy"
            @click="openVote"
          >
            发起投票
          </BaseButton>
        </div>
        <p class="dock__hint">最后一位结束后，也可以直接发起投票</p>
      </template>

      <template v-else-if="phase === 'voting'">
        <BaseButton
          variant="coral"
          size="lg"
          block
          :loading="online.actionPending === 'finish-vote'"
          :disabled="busy || votedCount === 0"
          @click="finishVote"
        >
          提前结束投票
          <template #icon><Check :size="18" /></template>
        </BaseButton>
        <p class="dock__hint">
          {{ votedCount === 0 ? "至少需要一张有效票" : `已投 ${votedCount} / ${room.aliveCount}，所有人投完会自动结算` }}
        </p>
      </template>
    </div>

    <ConfirmSheet
      v-model="startConfirmOpen"
      title="还有人没看词"
      :description="`还有 ${unseenCount} 位玩家没有点开自己的词。现在开始发言，他们可能会错过自己的牌。`"
      confirm-text="仍然开始"
      cancel-text="再等等"
      tone="coral"
      :loading="online.actionPending === 'discussion'"
      @confirm="startDiscussion"
    />

    <ConfirmSheet
      v-model="voteConfirmOpen"
      title="投给 TA？"
      :description="voteTarget ? `你确定要把票投给 ${voteTarget.name} 吗？投票提交后不可更改。` : ''"
      confirm-text="确认投票"
      cancel-text="再看看"
      tone="coral"
      :loading="online.actionPending === 'vote'"
      @confirm="confirmVote"
    >
      <div v-if="voteTarget" class="vote-preview">
        <PlayerAvatar :name="voteTarget.name" :avatar="voteTarget.avatar" :size="50" />
        <strong>{{ voteTarget.name }}</strong>
        <span>TA 最像卧底</span>
      </div>
    </ConfirmSheet>
  </section>
</template>

<style scoped>
.online-game {
  padding-bottom: calc(52px + var(--safe-bottom));
}

.online-game.has-dock {
  padding-bottom: calc(154px + var(--safe-bottom));
}

.og-head {
  padding: 16px 2px 8px;
}

.og-head__line {
  display: flex;
  align-items: center;
  gap: 7px;
}

.og-round {
  font-size: 8px;
  font-weight: 900;
  letter-spacing: 0.12em;
  color: var(--muted);
}

.og-phase {
  display: inline-flex;
  align-items: center;
  gap: 4px;
  padding: 3px 7px;
  font-size: 8px;
  font-weight: 900;
  background: var(--paper-warm);
  border: 1px solid var(--line);
  border-radius: 999px;
}

.og-phase i {
  width: 4px;
  height: 4px;
  background: var(--green);
  border-radius: 50%;
}

.og-phase--discussion {
  color: var(--lime);
  background: rgba(22, 163, 74, 0.08);
  border-color: rgba(22, 163, 74, 0.3);
}

.og-phase--voting {
  color: var(--coral);
  background: rgba(255, 43, 78, 0.08);
  border-color: rgba(255, 43, 78, 0.3);
}

.og-phase--ended {
  background: var(--panel-strong);
  color: var(--text-bright);
  border-color: var(--line-strong);
}

.og-alive {
  display: inline-flex;
  align-items: center;
  gap: 3px;
  margin-left: auto;
  font-size: 8.5px;
  font-weight: 800;
  color: var(--muted);
}

.og-title {
  margin-top: 12px;
  font-family: var(--font-display);
  font-size: clamp(32px, 9.5vw, 42px);
  font-weight: 900;
  letter-spacing: -0.06em;
  line-height: 1.05;
}

.og-sub {
  max-width: 330px;
  margin-top: 8px;
  font-size: 11.5px;
  line-height: 1.65;
  color: var(--muted);
}

/* 秘密词 */

.word-wrap {
  margin-top: 6px;
}

.secret-word {
  position: relative;
  width: 100%;
  padding: 11px 13px 9px;
  overflow: hidden;
  color: var(--text-bright);
  text-align: left;
  background:
    radial-gradient(circle at 100% 0%, rgba(22, 163, 74, 0.12), transparent 40%),
    var(--panel-strong);
  border: 1px solid var(--line-strong);
  border-radius: 14px;
  box-shadow: var(--shadow);
}

.secret-word.is-open {
  background:
    radial-gradient(circle at 100% 0%, rgba(22, 163, 74, 0.18), transparent 48%),
    var(--panel-strong);
}

.secret-word.is-urgent {
  border-color: var(--lime);
}

.secret-word__glow {
  position: absolute;
  right: -40px;
  bottom: -60px;
  width: 130px;
  height: 130px;
  background: rgba(22, 163, 74, 0.1);
  border-radius: 50%;
  filter: blur(5px);
}

.secret-word__top,
.secret-word__foot {
  position: relative;
  z-index: 1;
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 8px;
}

.secret-word__label {
  display: inline-flex;
  align-items: center;
  gap: 4px;
  font-size: 8px;
  font-weight: 900;
  letter-spacing: 0.1em;
  color: var(--lime);
}

.secret-word__toggle {
  display: inline-flex;
  align-items: center;
  gap: 4px;
  font-size: 8px;
  font-weight: 700;
  color: rgba(27, 27, 31, 0.52);
}

.secret-word__body {
  position: relative;
  z-index: 1;
  display: grid;
  min-height: 52px;
  place-items: center;
  padding: 4px 0;
  transition: filter 0.2s ease;
}

.secret-word__body.is-blurred {
  filter: blur(0);
}

.secret-word__mask {
  display: flex;
  align-items: center;
  gap: 6px;
  color: rgba(27, 27, 31, 0.48);
  font-size: 9px;
  font-weight: 700;
}

.secret-word__body strong {
  font-family: var(--font-display);
  font-size: clamp(32px, 9.5vw, 40px);
  font-weight: 900;
  letter-spacing: -0.04em;
  line-height: 1.15;
  text-align: center;
  overflow-wrap: anywhere;
}

.secret-word__body strong.is-long {
  font-size: clamp(23px, 7vw, 29px);
}

.secret-word__foot {
  font-size: 7.5px;
  color: rgba(27, 27, 31, 0.36);
}

.secret-word__stamp {
  font-size: 6px;
  letter-spacing: 0.14em;
  color: rgba(27, 27, 31, 0.24);
}

.spectator-banner {
  display: flex;
  align-items: center;
  gap: 7px;
  margin-top: 9px;
  padding: 8px 11px;
  color: var(--ink-2);
  background: var(--paper-warm);
  border: 1px dashed var(--line);
  border-radius: 10px;
  font-size: 9px;
  line-height: 1.5;
}

.spectator-banner svg {
  flex: 0 0 auto;
  color: var(--muted);
}

.phase-panel {
  margin-top: 14px;
  padding: 15px;
  background: var(--card);
  border: 1px solid var(--line-strong);
  border-radius: var(--r-lg);
  box-shadow: var(--shadow);
}

.phase-panel--ended {
  padding: 0;
  background: transparent;
  border: 0;
  box-shadow: none;
}

/* reveal */

.phase-lead {
  display: flex;
  gap: 11px;
  align-items: flex-start;
}

.phase-lead__mark {
  display: inline-flex;
  align-items: center;
  justify-content: center;
  width: 43px;
  height: 43px;
  flex: 0 0 auto;
  color: var(--lime);
  background: rgba(22, 163, 74, 0.08);
  border: 1px solid rgba(22, 163, 74, 0.3);
  border-radius: 50%;
  box-shadow: var(--shadow);
}

.phase-lead__copy {
  min-width: 0;
}

.phase-lead__copy h2 {
  margin-top: 3px;
  font-size: 17px;
  font-weight: 900;
  letter-spacing: -0.03em;
}

.phase-lead__copy p {
  margin-top: 3px;
  font-size: 10px;
  line-height: 1.6;
  color: var(--muted);
}

.seen-meter {
  display: flex;
  gap: 4px;
  margin-top: 14px;
}

.seen-meter span {
  height: 4px;
  flex: 1;
  background: var(--line-soft);
  border-radius: 999px;
  transition: background 0.2s ease;
}

.seen-meter span.is-seen {
  background: var(--lime-deep);
}

.phase-tip {
  display: flex;
  align-items: flex-start;
  gap: 6px;
  margin-top: 14px;
  padding: 8px 10px;
  color: var(--ink-2);
  background: rgba(245, 158, 11, 0.06);
  border: 1px dashed rgba(245, 158, 11, 0.26);
  border-radius: 9px;
  font-size: 9px;
  line-height: 1.55;
}

.phase-tip svg {
  flex: 0 0 auto;
  margin-top: 1px;
  color: var(--yellow);
}

.wait-state {
  display: flex;
  align-items: center;
  justify-content: center;
  gap: 8px;
  margin-top: 14px;
  padding: 11px;
  font-size: 10px;
  font-weight: 700;
  color: var(--muted);
  background: var(--paper-warm);
  border-radius: 10px;
}

.wait-state--compact {
  margin-top: 12px;
  padding: 8px;
  font-size: 9px;
  background: transparent;
  border: 1px dashed var(--line);
}

.wait-state__dots {
  display: inline-flex;
  gap: 3px;
}

.wait-state__dots i {
  width: 4px;
  height: 4px;
  background: var(--coral);
  border-radius: 50%;
  animation: typing 1.2s infinite;
}

.wait-state__dots i:nth-child(2) {
  animation-delay: 0.15s;
}

.wait-state__dots i:nth-child(3) {
  animation-delay: 0.3s;
}

/* discussion */

.speaker-card {
  padding: 12px;
  background: var(--paper-warm);
  border: 1px solid var(--line);
  border-radius: 14px;
}

.speaker-card.is-me {
  background: rgba(22, 163, 74, 0.06);
  border-color: rgba(22, 163, 74, 0.32);
}

.speaker-card__top {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 8px;
}

.speaker-card__label {
  display: inline-flex;
  align-items: center;
  gap: 4px;
  font-size: 8px;
  font-weight: 900;
  letter-spacing: 0.08em;
  color: var(--coral);
}

.countdown {
  display: inline-flex;
  align-items: center;
  gap: 4px;
  padding: 3px 7px;
  font-family: var(--font-display);
  font-size: 10px;
  font-weight: 900;
  letter-spacing: 0.03em;
  color: var(--ink);
  background: var(--card);
  border: 1px solid var(--line);
  border-radius: 999px;
  font-variant-numeric: tabular-nums;
}

.countdown.is-urgent {
  color: var(--coral);
  background: rgba(255, 43, 78, 0.12);
  border-color: rgba(255, 43, 78, 0.4);
  animation: pulse-ring 1.2s infinite;
}

.speaker-card__body {
  display: flex;
  align-items: center;
  gap: 11px;
  padding: 13px 0 11px;
}

.speaker-card__avatar {
  position: relative;
  flex: 0 0 auto;
}

.speaker-card__placeholder {
  display: inline-flex;
  align-items: center;
  justify-content: center;
  width: 55px;
  height: 55px;
  color: var(--muted);
  border: 1px dashed var(--line);
  border-radius: 50%;
}

.speaker-card__me {
  position: absolute;
  right: -4px;
  bottom: -2px;
  padding: 2px 5px;
  font-size: 6px;
  font-weight: 900;
  letter-spacing: 0.08em;
  color: var(--lime);
  background: rgba(22, 163, 74, 0.12);
  border: 1px solid rgba(22, 163, 74, 0.35);
  border-radius: 999px;
}

.speaker-card__copy {
  min-width: 0;
}

.speaker-card__copy h2 {
  margin-top: 1px;
  font-family: var(--font-display);
  font-size: 24px;
  font-weight: 900;
  letter-spacing: -0.05em;
  line-height: 1.15;
}

.speaker-card__copy p {
  margin-top: 2px;
  font-size: 9px;
  line-height: 1.5;
  color: var(--muted);
}

.speaker-card__foot {
  display: flex;
  justify-content: space-between;
  gap: 8px;
  padding-top: 9px;
  border-top: 1px dashed var(--line);
  font-size: 7.5px;
  color: var(--muted-2);
}

/* voting */

.vote-head {
  display: flex;
  align-items: flex-start;
  justify-content: space-between;
  gap: 10px;
}

.vote-head h2 {
  margin-top: 3px;
  font-size: 19px;
  font-weight: 900;
  letter-spacing: -0.04em;
}

.vote-progress {
  display: flex;
  align-items: baseline;
  gap: 2px;
  padding: 5px 7px;
  background: var(--paper-warm);
  border-radius: 8px;
}

.vote-progress strong {
  font-family: var(--font-display);
  font-size: 17px;
  font-weight: 900;
  line-height: 1;
}

.vote-progress span {
  font-size: 7px;
  color: var(--muted);
}

.vote-grid {
  display: grid;
  grid-template-columns: repeat(3, minmax(0, 1fr));
  gap: 6px;
  margin-top: 13px;
}

.vote-target {
  position: relative;
  display: grid;
  justify-items: center;
  gap: 3px;
  padding: 10px 5px 8px;
  background: var(--paper-warm);
  border: 1.5px solid var(--line);
  border-radius: 12px;
  transition:
    background 0.14s ease,
    border-color 0.14s ease,
    transform 0.14s ease;
}

.vote-target:active:not(:disabled) {
  transform: scale(0.97);
}

.vote-target.is-me {
  opacity: 0.55;
}

.vote-target.is-selected {
  background: rgba(22, 163, 74, 0.09);
  border-color: rgba(22, 163, 74, 0.5);
  opacity: 1;
  box-shadow: 0 0 16px rgba(22, 163, 74, 0.08);
}

.vote-target.is-selected .vote-target__meta {
  color: var(--lime);
}

.vote-target.is-locked:not(.is-selected) {
  opacity: 0.42;
}

.vote-target__name {
  max-width: 100%;
  overflow: hidden;
  font-size: 9.5px;
  font-weight: 900;
  white-space: nowrap;
  text-overflow: ellipsis;
}

.vote-target__meta {
  font-size: 7px;
  font-weight: 700;
  color: var(--muted);
}

.vote-target__check {
  position: absolute;
  top: -4px;
  right: -4px;
  display: inline-flex;
  align-items: center;
  justify-content: center;
  width: 17px;
  height: 17px;
  color: var(--text-bright);
  background: var(--panel-strong);
  border: 1.5px solid var(--card);
  border-radius: 50%;
}

.voted-note {
  display: flex;
  align-items: flex-start;
  gap: 6px;
  margin-top: 12px;
  padding: 9px 10px;
  color: var(--ink-2);
  background: color-mix(in srgb, var(--lime) 32%, var(--card));
  border: 1px solid color-mix(in srgb, var(--lime-deep) 50%, var(--line));
  border-radius: 9px;
  font-size: 9px;
  line-height: 1.5;
}

.voted-note--muted {
  color: var(--muted);
  background: var(--paper-warm);
  border-color: var(--line);
}

.vote-hint {
  margin-top: 11px;
  font-size: 8.5px;
  line-height: 1.5;
  color: var(--muted-2);
}

/* result */

.round-result {
  display: grid;
  justify-items: center;
  text-align: center;
}

.round-result__mark {
  display: flex;
  align-items: center;
  justify-content: center;
  width: 72px;
  height: 72px;
  margin: 2px 0 10px;
  background: var(--paper-warm);
  border: 1px solid var(--line-strong);
  border-radius: 50%;
  box-shadow: var(--shadow);
}

.round-result__mark.is-tie {
  background: rgba(245, 158, 11, 0.12);
  border-color: rgba(245, 158, 11, 0.4);
}

.result-symbol {
  font-family: var(--font-display);
  font-size: 34px;
  font-weight: 900;
  color: var(--ink);
}

.round-result h2 {
  margin-top: 5px;
  font-size: 19px;
  font-weight: 900;
  letter-spacing: -0.04em;
  text-wrap: balance;
}

.round-result p {
  max-width: 270px;
  margin-top: 5px;
  font-size: 9.5px;
  line-height: 1.6;
  color: var(--muted);
}

.eliminated-self {
  display: inline-flex;
  align-items: center;
  gap: 5px;
  margin-top: 10px;
  padding: 6px 9px;
  font-size: 8.5px;
  color: var(--ink-2);
  background: var(--paper-warm);
  border-radius: 999px;
}

.vote-board {
  margin-top: 15px;
  padding-top: 12px;
  border-top: 1px dashed var(--line);
}

.vote-board__head {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 8px;
  font-size: 7.5px;
  color: var(--muted);
}

.vote-board__list {
  display: grid;
  gap: 5px;
  margin-top: 8px;
}

.vote-row {
  display: flex;
  align-items: center;
  gap: 7px;
}

.vote-row__name {
  width: 48px;
  flex: 0 0 auto;
  overflow: hidden;
  font-size: 8.5px;
  font-weight: 700;
  white-space: nowrap;
  text-overflow: ellipsis;
}

.vote-row__bar {
  height: 5px;
  flex: 1;
  overflow: hidden;
  background: var(--paper-deep);
  border-radius: 999px;
}

.vote-row__bar i {
  display: block;
  height: 100%;
  background: var(--coral);
  border-radius: 999px;
  transition: width 0.3s ease;
}

.vote-row strong {
  width: 13px;
  font-size: 9px;
  text-align: right;
}

.vote-detail {
  display: flex;
  flex-wrap: wrap;
  gap: 4px;
  margin-top: 10px;
}

.vote-detail span {
  padding: 3px 6px;
  font-size: 7.5px;
  color: var(--muted);
  background: var(--paper-warm);
  border-radius: 5px;
}

/* ended */

.end-card {
  position: relative;
  padding: 16px 12px 14px;
  overflow: hidden;
  text-align: center;
  border: 1px solid var(--line-strong);
  border-radius: 15px;
  box-shadow: var(--shadow);
}

.end-card--civilian {
  background:
    radial-gradient(circle at 50% 0%, rgba(22, 163, 74, 0.18), transparent 55%),
    rgba(255, 255, 255, 0.94);
  border-color: rgba(22, 163, 74, 0.4);
}

.end-card--undercover {
  color: var(--ink);
  background:
    radial-gradient(circle at 50% 0%, rgba(255, 43, 78, 0.18), transparent 55%),
    rgba(255, 255, 255, 0.94);
  border-color: rgba(255, 43, 78, 0.4);
}

.end-card__stamp {
  display: flex;
  align-items: center;
  justify-content: center;
  width: 46px;
  height: 46px;
  margin: 0 auto 7px;
  color: var(--ink);
  background: var(--card);
  border: 1px solid var(--line-strong);
  border-radius: 50%;
  box-shadow: var(--shadow);
}

.end-card .eyebrow {
  display: block;
  color: currentColor;
  opacity: 0.55;
}

.end-card h2 {
  margin-top: 7px;
  padding: 2px 0 5px;
  font-size: clamp(48px, 14vw, 62px);
  line-height: 1;
}

.end-card h2 em {
  display: inline-block;
  padding-bottom: 2px;
  font-style: normal;
  color: var(--text-bright);
}

.end-card p {
  max-width: 260px;
  margin: 16px auto 0;
  font-size: 10px;
  line-height: 1.6;
  opacity: 0.7;
}

.end-words {
  display: grid;
  grid-template-columns: 1fr 1fr;
  gap: 6px;
  margin-top: 13px;
}

.end-words div {
  display: grid;
  gap: 1px;
  padding: 8px;
  color: var(--ink);
  background: rgba(255, 255, 255, 0.86);
  border: 1px solid var(--line-strong);
  border-radius: 9px;
}

.end-words span {
  font-size: 7px;
  font-weight: 800;
  opacity: 0.55;
}

.end-words strong {
  font-family: var(--font-display);
  font-size: 18px;
  font-weight: 900;
  letter-spacing: -0.04em;
  overflow-wrap: anywhere;
}

.end-roster {
  margin-top: 4px;
}

.end-roster__list {
  display: grid;
  gap: 4px;
}

.end-player {
  display: flex;
  align-items: center;
  gap: 8px;
  padding: 7px 8px;
  background: var(--paper-warm);
  border: 1px solid var(--line-soft);
  border-radius: 10px;
}

.end-player.is-spy {
  background: color-mix(in srgb, var(--coral-soft) 55%, var(--card));
  border-color: color-mix(in srgb, var(--coral) 28%, var(--line));
}

.end-player__info {
  display: grid;
  flex: 1;
  min-width: 0;
  gap: 0;
}

.end-player__info strong {
  overflow: hidden;
  font-size: 10.5px;
  font-weight: 900;
  white-space: nowrap;
  text-overflow: ellipsis;
}

.end-player__info span {
  overflow: hidden;
  font-size: 8px;
  color: var(--muted);
  white-space: nowrap;
  text-overflow: ellipsis;
}

.end-role {
  padding: 2px 7px;
  font-size: 7.5px;
  font-weight: 900;
  border: 1px solid var(--line-strong);
  border-radius: 999px;
}

.end-role--civilian {
  color: var(--lime);
  background: rgba(22, 163, 74, 0.08);
  border-color: rgba(22, 163, 74, 0.3);
}

.end-role--spy {
  color: var(--coral);
  background: rgba(255, 43, 78, 0.08);
  border-color: rgba(255, 43, 78, 0.3);
}

/* chat preview */

.chat-preview {
  display: flex;
  align-items: center;
  gap: 9px;
  width: 100%;
  margin-top: 13px;
  padding: 10px 11px;
  text-align: left;
  background: var(--card);
  border: 1px solid var(--line);
  border-radius: 12px;
}

.chat-preview__icon {
  position: relative;
  display: inline-flex;
  align-items: center;
  justify-content: center;
  width: 33px;
  height: 33px;
  flex: 0 0 auto;
  background: var(--paper-warm);
  border-radius: 50%;
}

.chat-preview__icon i {
  position: absolute;
  top: -4px;
  right: -4px;
  display: inline-flex;
  align-items: center;
  justify-content: center;
  min-width: 15px;
  height: 15px;
  padding: 0 3px;
  font-size: 6.5px;
  font-style: normal;
  font-weight: 900;
  color: #fff;
  background: var(--coral);
  border: 1px solid var(--card);
  border-radius: 999px;
}

.chat-preview__copy {
  display: grid;
  flex: 1;
  min-width: 0;
  gap: 0;
}

.chat-preview__copy strong {
  overflow: hidden;
  font-size: 9.5px;
  font-weight: 800;
  white-space: nowrap;
  text-overflow: ellipsis;
}

.chat-preview__copy small {
  font-size: 8px;
  color: var(--muted-2);
}

.chat-preview > svg {
  color: var(--muted-2);
}

/* dock */

.game-dock {
  display: grid;
  gap: 8px;
}

.dock-split {
  display: grid;
  grid-template-columns: 1.15fr 1fr;
  gap: 7px;
}

.dock-split .btn {
  padding: 0 10px;
  font-size: 13px;
}

.vote-preview {
  display: grid;
  justify-items: center;
  gap: 2px;
  padding: 12px;
  background: var(--paper-warm);
  border: 1px solid var(--line);
  border-radius: 14px;
}

.vote-preview strong {
  margin-top: 4px;
  font-size: 17px;
  font-weight: 900;
}

.vote-preview span {
  font-size: 10px;
  color: var(--muted);
}

.inline-actions {
  display: grid;
  gap: 7px;
  margin-top: 16px;
  padding-top: 14px;
  border-top: 1px dashed var(--line);
}

.inline-actions__hint {
  font-size: 8.5px;
  color: var(--muted-2);
  text-align: center;
}

@media (max-width: 359px) {
  .vote-grid {
    grid-template-columns: repeat(2, minmax(0, 1fr));
  }
}
</style>
