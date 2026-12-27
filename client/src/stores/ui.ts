import { defineStore } from "pinia";
import { ref } from "vue";

export type ToastTone = "dark" | "coral" | "lime" | "cream";

interface ToastItem {
  id: number;
  message: string;
  tone: ToastTone;
}

export const useUiStore = defineStore("ui", () => {
  const toasts = ref<ToastItem[]>([]);
  const rulesOpen = ref(false);
  // 房间页由公共顶栏触发、房间组件渲染的弹层状态
  const roomMenuOpen = ref(false);
  const leaveConfirmOpen = ref(false);
  let nextId = 1;

  function removeToast(id: number): void {
    toasts.value = toasts.value.filter((item) => item.id !== id);
  }

  function toast(message: string, tone: ToastTone = "dark", duration = 2400): void {
    const id = nextId++;
    toasts.value = [...toasts.value.slice(-2), { id, message, tone }];
    window.setTimeout(() => removeToast(id), duration);
  }

  function openRules(): void {
    rulesOpen.value = true;
  }

  function closeRules(): void {
    rulesOpen.value = false;
  }

  return {
    toasts,
    rulesOpen,
    roomMenuOpen,
    leaveConfirmOpen,
    toast,
    removeToast,
    openRules,
    closeRules
  };
});
