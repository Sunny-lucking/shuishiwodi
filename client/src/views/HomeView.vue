<script setup lang="ts">
import { WORD_PAIRS } from "@wodi/shared";
import { ArrowRight, CircleHelp, Smartphone, Wifi } from "@lucide/vue";
import { useRouter } from "vue-router";
import { useUiStore } from "@/stores/ui";
import BrandMark from "@/components/BrandMark.vue";

const router = useRouter();
const ui = useUiStore();
</script>

<template>
  <main class="home">
    <header class="home__nav">
      <BrandMark
        size="md"
        subtitle="谁是卧底 · UNDERCOVER PROTOCOL"
        href="https://123.249.108.2"
      />
      <button class="icon-btn" type="button" aria-label="查看玩法" @click="ui.openRules">
        <CircleHelp :size="20" :stroke-width="1.8" />
      </button>
    </header>

    <section class="hero">
      <p class="hero__eyebrow">SOCIAL DEDUCTION GAME</p>
      <h1 class="hero__title">谁是<em>卧底</em><span>?</span></h1>
      <p class="hero__desc">拿到相似却不同的词，藏住身份，找出那个例外。</p>
    </section>

    <section class="modes" aria-label="选择游戏模式">
      <button class="mode mode--local" type="button" @click="router.push('/offline')">
        <span class="mode__icon"><Smartphone :size="23" :stroke-width="1.9" /></span>
        <span class="mode__body">
          <span class="mode__title">线下 · 多屏看词</span>
          <span class="mode__desc">同一空间，各自手机入房 · 房主手动裁决</span>
        </span>
        <span class="mode__cta">进入 <ArrowRight :size="15" /></span>
      </button>

      <button class="mode mode--online" type="button" @click="router.push('/online')">
        <span class="mode__icon"><Wifi :size="23" :stroke-width="1.9" /></span>
        <span class="mode__body">
          <span class="mode__title">线上 · 实时交锋</span>
          <span class="mode__desc">异地联网，系统发牌计时 · 投票锁定卧底</span>
        </span>
        <span class="mode__cta">进入 <ArrowRight :size="15" /></span>
      </button>
    </section>

    <div class="facts">
      <span><b>3–16</b> 人一局</span>
      <span><b>5–10</b> 分钟</span>
      <span><b>{{ WORD_PAIRS.length }}</b> 组词对</span>
    </div>

    <footer class="home__footer">
      <button class="rules" type="button" @click="ui.openRules">
        第一次玩？30 秒读完规则 <ArrowRight :size="14" />
      </button>
      <div class="copy"><BrandMark size="sm" /> · 行天下 <span>© 2026 培歌行</span></div>
    </footer>
  </main>
</template>

<style scoped>
.home {
  position: relative;
  display: flex;
  flex-direction: column;
  min-height: 100dvh;
  padding: 0 20px calc(16px + var(--safe-bottom));
  background:
    radial-gradient(circle at 85% 6%, rgba(255, 43, 78, 0.12), transparent 30%),
    radial-gradient(circle at 5% 62%, rgba(22, 163, 74, 0.07), transparent 32%),
    #ffffff;
  overflow: hidden;
}

.home__nav {
  display: flex;
  align-items: center;
  justify-content: space-between;
  padding: calc(14px + var(--safe-top)) 0 0;
}

.hero {
  padding-top: clamp(26px, 6vh, 52px);
  text-align: center;
}
.hero__eyebrow {
  margin: 0 0 8px;
  font-size: 10px;
  font-weight: 700;
  letter-spacing: 0.18em;
  color: var(--muted);
}
.hero__title {
  margin: 0;
  font-size: clamp(38px, 12vw, 52px);
  font-weight: 900;
  line-height: 1.08;
  letter-spacing: -0.02em;
  color: var(--ink);
}
.hero__title em {
  font-style: normal;
  color: var(--lime);
}
.hero__title span {
  color: var(--coral);
}
.hero__desc {
  margin: 12px auto 0;
  max-width: 300px;
  font-size: 13px;
  line-height: 1.7;
  color: var(--ink-2);
}

.modes {
  display: grid;
  gap: 16px;
  margin-top: clamp(28px, 5vh, 44px);
}
.mode {
  display: flex;
  align-items: center;
  gap: 13px;
  width: 100%;
  padding: 15px 14px;
  text-align: left;
  background: #fff;
  border: 1.5px solid var(--line);
  border-radius: var(--r-lg);
  box-shadow: var(--shadow);
  cursor: pointer;
  -webkit-tap-highlight-color: transparent;
  transition: border-color 0.18s ease, box-shadow 0.18s ease, transform 0.12s ease, background 0.18s ease;
}
.mode:active {
  transform: scale(0.985);
}
.mode--local:hover {
  border-color: var(--lime);
  background: rgba(22, 163, 74, 0.04);
  box-shadow: 0 6px 20px rgba(22, 163, 74, 0.12);
}
.mode--online:hover {
  border-color: var(--coral);
  background: rgba(255, 43, 78, 0.04);
  box-shadow: 0 6px 20px rgba(255, 43, 78, 0.12);
}
.mode__icon {
  display: grid;
  place-items: center;
  width: 48px;
  height: 48px;
  flex: none;
  border-radius: 14px;
}
.mode--local .mode__icon {
  color: var(--lime);
  background: rgba(22, 163, 74, 0.1);
}
.mode--online .mode__icon {
  color: var(--coral);
  background: var(--coral-soft);
}
.mode__body {
  display: grid;
  gap: 4px;
  min-width: 0;
  flex: 1;
}
.mode__title {
  font-size: 15.5px;
  font-weight: 800;
  color: var(--ink);
}
.mode__desc {
  font-size: 11.5px;
  line-height: 1.45;
  color: var(--muted);
}
.mode__cta {
  display: inline-flex;
  align-items: center;
  gap: 3px;
  flex: none;
  padding: 7px 11px;
  border-radius: 999px;
  font-size: 12px;
  font-weight: 700;
}
.mode--local .mode__cta {
  color: var(--lime);
  background: rgba(22, 163, 74, 0.1);
}
.mode--online .mode__cta {
  color: var(--coral);
  background: var(--coral-soft);
}

.facts {
  display: flex;
  justify-content: center;
  gap: 18px;
  margin-top: 22px;
  font-size: 11px;
  color: var(--muted);
}
.facts b {
  color: var(--ink);
  font-size: 13px;
}

.home__footer {
  margin-top: auto;
  padding-top: 24px;
  text-align: center;
}
.rules {
  display: inline-flex;
  align-items: center;
  gap: 5px;
  padding: 8px 16px;
  border: 1px solid var(--line);
  border-radius: 999px;
  background: var(--panel-strong);
  color: var(--ink-2);
  font-size: 12px;
  font-weight: 600;
  cursor: pointer;
  transition: border-color 0.18s ease, color 0.18s ease;
}
.rules:hover {
  border-color: var(--coral);
  color: var(--coral);
}
.copy {
  display: flex;
  align-items: center;
  justify-content: center;
  gap: 6px;
  margin-top: 14px;
  font-size: 11px;
  color: var(--muted);
}
.copy span {
  color: var(--muted-2);
}
</style>
