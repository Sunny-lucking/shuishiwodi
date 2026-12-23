<script setup lang="ts">
import { Crown, Mic, WifiOff } from "@lucide/vue";
import { computed } from "vue";
import PlayerAvatar from "@/components/PlayerAvatar.vue";
import { useOnlineStore } from "@/stores/online";

const online = useOnlineStore();
const players = computed(() => online.room?.players ?? []);
</script>

<template>
  <div class="strip" aria-label="玩家列表">
    <div
      v-for="player in players"
      :key="player.id"
      class="strip__player"
      :class="{
        'is-out': !player.alive,
        'is-me': player.id === online.me?.id,
        'is-speaking': player.id === online.room?.currentSpeakerId
      }"
    >
      <div class="strip__avatar">
        <PlayerAvatar
          :name="player.name"
          :avatar="player.avatar"
          :size="40"
          :muted="!player.alive"
        />
        <span v-if="player.isHost" class="strip__host"><Crown :size="9" fill="currentColor" /></span>
        <span v-if="!player.connected" class="strip__offline"><WifiOff :size="9" /></span>
        <span v-if="player.id === online.room?.currentSpeakerId" class="strip__mic">
          <Mic :size="9" />
        </span>
      </div>
      <span class="strip__name">{{ player.name }}</span>
      <span class="strip__meta">
        <template v-if="!player.alive">OUT</template>
        <template v-else-if="!player.connected">离线</template>
        <template v-else-if="player.id === online.me?.id">你</template>
        <template v-else>{{ player.isHost ? "房主" : "在场" }}</template>
      </span>
    </div>
  </div>
</template>

<style scoped>
.strip {
  display: flex;
  gap: 10px;
  margin: 0 -20px;
  padding: 3px 20px 6px;
  overflow-x: auto;
  scrollbar-width: none;
  overscroll-behavior-x: contain;
}

.strip::-webkit-scrollbar {
  display: none;
}

.strip__player {
  display: grid;
  justify-items: center;
  gap: 2px;
  min-width: 48px;
  flex: 0 0 auto;
}

.strip__avatar {
  position: relative;
  display: inline-flex;
  padding: 2px;
  border: 1.5px solid transparent;
  border-radius: 50%;
  transition:
    border-color 0.2s ease,
    background 0.2s ease;
}

.strip__player.is-speaking .strip__avatar {
  background: rgba(22, 163, 74, 0.08);
  border-color: rgba(22, 163, 74, 0.5);
  box-shadow: 0 0 14px rgba(22, 163, 74, 0.12);
}

.strip__player.is-out .strip__avatar {
  opacity: 0.62;
}

.strip__name {
  max-width: 52px;
  overflow: hidden;
  font-size: 9px;
  font-weight: 800;
  white-space: nowrap;
  text-overflow: ellipsis;
}

.strip__player.is-out .strip__name {
  color: var(--muted-2);
  text-decoration: line-through;
}

.strip__meta {
  font-size: 7px;
  font-weight: 800;
  letter-spacing: 0.04em;
  color: var(--muted-2);
}

.strip__player.is-speaking .strip__meta {
  color: var(--coral);
}

.strip__host,
.strip__offline,
.strip__mic {
  position: absolute;
  display: inline-flex;
  align-items: center;
  justify-content: center;
  width: 15px;
  height: 15px;
  color: var(--yellow);
  background: rgba(245, 158, 11, 0.12);
  border: 1px solid rgba(245, 158, 11, 0.4);
  border-radius: 50%;
}

.strip__host {
  top: -2px;
  right: -2px;
}

.strip__offline {
  right: -2px;
  bottom: -1px;
  color: var(--muted);
  background: var(--panel-strong);
  border-color: var(--line-strong);
}

.strip__mic {
  right: -3px;
  bottom: -3px;
  color: var(--lime);
  background: rgba(22, 163, 74, 0.12);
  border-color: rgba(22, 163, 74, 0.4);
}
</style>
