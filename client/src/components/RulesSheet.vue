<script setup lang="ts">
import {
  Eye,
  MessageSquare,
  Smartphone,
  Trophy,
  VenetianMask,
  Vote,
  Wifi
} from "@lucide/vue";
import { computed } from "vue";
import BottomSheet from "@/components/BottomSheet.vue";

const props = defineProps<{ modelValue: boolean }>();
const emit = defineEmits<{ "update:modelValue": [value: boolean] }>();

const open = computed({
  get: () => props.modelValue,
  set: (value: boolean) => emit("update:modelValue", value)
});
</script>

<template>
  <BottomSheet v-model="open" title="怎么玩">
    <div class="rules">
      <div class="rules__lede">
        <span class="rules__icon"><VenetianMask :size="23" :stroke-width="2" /></span>
        <p>
          <strong>同词不同命。</strong>大多数人拿到「平民词」，少数人拿到相似却不同的「卧底词」。
          轮流描述，别说得太直白，也别露馅。
        </p>
      </div>

      <div class="rules__modes">
        <article class="rule-mode rule-mode--offline">
          <Smartphone :size="20" :stroke-width="2" />
          <div>
            <h3>线下 · 各自看词</h3>
            <p>每人用自己的手机加入房间。房主发牌后各自看词，并在裁决台手动淘汰玩家。</p>
          </div>
        </article>
        <article class="rule-mode rule-mode--online">
          <Wifi :size="20" :stroke-width="2" />
          <div>
            <h3>线上 · 实时交锋</h3>
            <p>输入 4 位房间号加入。系统发牌、计时、计票，异地朋友也能开局。</p>
          </div>
        </article>
      </div>

      <h3 class="rules__heading">游戏流程</h3>
      <ol class="rules__steps">
        <li>
          <span class="rules__num">01</span>
          <div>
            <strong><Eye :size="15" /> 看词</strong>
            <p>只能看自己的词。卧底不知道自己是不是卧底，先稳住。</p>
          </div>
        </li>
        <li>
          <span class="rules__num">02</span>
          <div>
            <strong><MessageSquare :size="15" /> 描述</strong>
            <p>每人用一句话形容自己的词，不能直接说出词语本身。</p>
          </div>
        </li>
        <li>
          <span class="rules__num">03</span>
          <div>
            <strong><Vote :size="15" /> 淘汰</strong>
            <p>线上由全场匿名投票；线下由房主在裁决台点选淘汰。平票时本轮无人淘汰。</p>
          </div>
        </li>
        <li>
          <span class="rules__num">04</span>
          <div>
            <strong><Trophy :size="15" /> 结算</strong>
            <p>重复描述与投票，直到卧底全部出局，或卧底人数不再少于平民。</p>
          </div>
        </li>
      </ol>

      <div class="rules__win">
        <h3 class="rules__heading">胜负条件</h3>
        <div class="win-row">
          <span class="chip chip--lime">平民胜</span>
          <p>所有卧底都被淘汰出局。</p>
        </div>
        <div class="win-row">
          <span class="chip chip--coral">卧底胜</span>
          <p>卧底人数大于或等于平民人数。</p>
        </div>
      </div>

      <p class="rules__foot">
        线下模式由房主手动裁决淘汰，不进行投票；线上模式的发言、计时和投票由系统接管。
      </p>
    </div>
  </BottomSheet>
</template>

<style scoped>
.rules {
  display: grid;
  gap: 18px;
}

.rules__lede {
  display: flex;
  gap: 12px;
  align-items: flex-start;
  padding: 14px;
  background: var(--paper-warm);
  border: 1px dashed var(--line);
  border-radius: var(--r-md);
}

.rules__lede p {
  font-size: 13.5px;
  line-height: 1.75;
  color: var(--ink-2);
}

.rules__lede strong {
  color: var(--ink);
}

.rules__icon {
  display: inline-flex;
  align-items: center;
  justify-content: center;
  width: 40px;
  height: 40px;
  flex: 0 0 auto;
  color: var(--lime);
  background: rgba(22, 163, 74, 0.08);
  border: 1px solid rgba(22, 163, 74, 0.3);
  border-radius: 50%;
  box-shadow: var(--shadow-sm);
}

.rules__modes {
  display: grid;
  gap: 9px;
}

.rule-mode {
  display: flex;
  gap: 11px;
  align-items: flex-start;
  padding: 13px 14px;
  border: 1px solid var(--line-strong);
  border-radius: var(--r-md);
}

.rule-mode--offline {
  background: var(--panel-strong);
  color: var(--text-bright);
}

.rule-mode--online {
  color: var(--ink);
  background: rgba(22, 163, 74, 0.07);
  border-color: rgba(22, 163, 74, 0.3);
}

.rule-mode h3 {
  font-size: 13.5px;
  font-weight: 900;
}

.rule-mode p {
  margin-top: 3px;
  font-size: 12px;
  line-height: 1.65;
  opacity: 0.72;
}

.rules__heading {
  font-size: 13px;
  font-weight: 900;
  letter-spacing: 0.04em;
}

.rules__steps {
  display: grid;
  gap: 8px;
}

.rules__steps li {
  display: flex;
  gap: 12px;
  align-items: flex-start;
  padding: 11px 12px;
  background: var(--card);
  border: 1px solid var(--line);
  border-radius: 13px;
}

.rules__num {
  font-family: var(--font-display);
  font-size: 19px;
  font-weight: 900;
  color: var(--coral);
  line-height: 1.15;
}

.rules__steps strong {
  display: inline-flex;
  align-items: center;
  gap: 5px;
  font-size: 13.5px;
  font-weight: 900;
}

.rules__steps p {
  margin-top: 2px;
  font-size: 12.5px;
  line-height: 1.6;
  color: var(--muted);
}

.rules__win {
  display: grid;
  gap: 8px;
  padding: 14px;
  background: var(--card);
  border: 1px solid var(--line);
  border-radius: var(--r-md);
}

.win-row {
  display: flex;
  gap: 10px;
  align-items: center;
}

.win-row p {
  font-size: 12.5px;
  color: var(--muted);
}

.rules__foot {
  font-size: 11.5px;
  line-height: 1.7;
  color: var(--muted-2);
  text-align: center;
}
</style>
