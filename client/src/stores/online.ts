import type {
  ActionResult,
  PlayerView,
  RoomMode,
  RoomSnapshot,
  SessionCreated
} from "@wodi/shared";
import { AVATAR_COUNT } from "@wodi/shared";
import { defineStore } from "pinia";
import { computed, ref } from "vue";
import { socket } from "@/lib/socket";
import { useUiStore } from "@/stores/ui";

const PROFILE_KEY = "wodi.profile.v1";
const SESSION_PREFIX = "wodi.session.";

interface Profile {
  name: string;
  avatar: number;
}

function loadProfile(): Profile {
  if (typeof window === "undefined") return { name: "", avatar: 0 };
  try {
    const raw = window.localStorage.getItem(PROFILE_KEY);
    if (!raw) return { name: "", avatar: 0 };
    const parsed = JSON.parse(raw) as Partial<Profile>;
    return {
      name: typeof parsed.name === "string" ? parsed.name.slice(0, 10) : "",
      avatar:
        typeof parsed.avatar === "number" && parsed.avatar >= 0 && parsed.avatar < AVATAR_COUNT
          ? parsed.avatar
          : 0
    };
  } catch {
    return { name: "", avatar: 0 };
  }
}

function sessionKey(code: string): string {
  return `${SESSION_PREFIX}${code}`;
}

function loadToken(code: string): string | null {
  if (typeof window === "undefined") return null;
  try {
    return window.localStorage.getItem(sessionKey(code));
  } catch {
    return null;
  }
}

function saveToken(code: string, token: string): void {
  try {
    window.localStorage.setItem(sessionKey(code), token);
  } catch {
    // 忽略隐私模式下的写入失败。
  }
}

function removeToken(code: string): void {
  try {
    window.localStorage.removeItem(sessionKey(code));
  } catch {
    // 忽略。
  }
}

function request<T = null>(
  run: (callback: (result: ActionResult<T>) => void) => void,
  timeoutMs = 9000
): Promise<ActionResult<T>> {
  return new Promise((resolve) => {
    let settled = false;
    const timer = window.setTimeout(() => {
      if (settled) return;
      settled = true;
      resolve({
        ok: false,
        error: { code: "SERVER_ERROR", message: "连接超时，请检查网络后重试" }
      });
    }, timeoutMs);
    run((result) => {
      if (settled) return;
      settled = true;
      window.clearTimeout(timer);
      resolve(result);
    });
  });
}

export const useOnlineStore = defineStore("online", () => {
  const ui = useUiStore();
  const saved = loadProfile();

  const snapshot = ref<RoomSnapshot | null>(null);
  const sessionCode = ref<string | null>(null);
  const token = ref<string | null>(null);
  const connected = ref(socket.connected);
  const connecting = ref(false);
  const reconnecting = ref(false);
  const actionPending = ref<string | null>(null);
  const chatOpen = ref(false);
  const unread = ref(0);
  const fatalError = ref("");
  const profileName = ref(saved.name);
  const profileAvatar = ref(saved.avatar);

  const room = computed(() => snapshot.value?.room ?? null);
  const roomMode = computed<RoomMode>(() => room.value?.mode ?? "online");
  const me = computed<PlayerView | null>(() => {
    if (!room.value || !snapshot.value) return null;
    return room.value.players.find((player) => player.id === snapshot.value?.you.id) ?? null;
  });
  const isHost = computed(() => Boolean(room.value && me.value && room.value.hostId === me.value.id));
  const isAlive = computed(() => Boolean(me.value?.alive));
  const word = computed(() => snapshot.value?.you.word ?? null);
  const hasSeenWord = computed(() => Boolean(snapshot.value?.you.hasSeenWord));
  const alivePlayers = computed(() => room.value?.players.filter((player) => player.alive) ?? []);
  const currentSpeaker = computed(() =>
    room.value?.currentSpeakerId
      ? room.value.players.find((player) => player.id === room.value?.currentSpeakerId) ?? null
      : null
  );
  const canVote = computed(
    () => room.value?.phase === "voting" && Boolean(me.value?.alive) && !room.value?.myVoteTargetId
  );
  const unreadMessages = computed(() => unread.value);

  let rejoinInFlight = false;
  let leaving = false;

  function setProfile(name: string, avatar: number): void {
    profileName.value = name.slice(0, 10);
    profileAvatar.value = avatar;
    try {
      window.localStorage.setItem(
        PROFILE_KEY,
        JSON.stringify({ name: profileName.value, avatar: profileAvatar.value })
      );
    } catch {
      // 忽略。
    }
  }

  function applyState(state: RoomSnapshot): void {
    const previous = snapshot.value;
    const sameRoom = previous?.room.code === state.room.code;
    const previousCount = sameRoom ? previous?.room.messages.length ?? 0 : state.room.messages.length;
    const newChats = sameRoom
      ? state.room.messages
          .slice(previousCount)
          .filter((message) => message.kind === "chat").length
      : 0;
    snapshot.value = state;
    sessionCode.value = state.room.code;
    fatalError.value = "";
    if (chatOpen.value) unread.value = 0;
    else if (!leaving) unread.value += newChats;
  }

  function clearLocal(silent = true): void {
    if (sessionCode.value) removeToken(sessionCode.value);
    snapshot.value = null;
    sessionCode.value = null;
    token.value = null;
    chatOpen.value = false;
    unread.value = 0;
    actionPending.value = null;
    reconnecting.value = false;
    if (!silent) fatalError.value = "";
  }

  async function ensureConnected(): Promise<void> {
    if (socket.connected) {
      connected.value = true;
      return;
    }
    connecting.value = true;
    await new Promise<void>((resolve, reject) => {
      let settled = false;
      const timer = window.setTimeout(() => {
        if (settled) return;
        settled = true;
        cleanup();
        reject(new Error("连接服务器超时"));
      }, 10_000);
      function cleanup(): void {
        socket.off("connect", onConnect);
        socket.off("connect_error", onError);
        window.clearTimeout(timer);
      }
      function onConnect(): void {
        if (settled) return;
        settled = true;
        cleanup();
        resolve();
      }
      function onError(error: Error): void {
        if (settled) return;
        settled = true;
        cleanup();
        reject(new Error(error.message || "无法连接服务器"));
      }
      socket.once("connect", onConnect);
      socket.once("connect_error", onError);
      socket.connect();
    })
      .catch((error: Error) => {
        connecting.value = false;
        throw error;
      })
      .finally(() => {
        connecting.value = false;
      });
  }

  async function silentRejoin(): Promise<void> {
    if (rejoinInFlight || !sessionCode.value || !token.value) return;
    rejoinInFlight = true;
    try {
      const result = await request<SessionCreated>((callback) =>
        socket.emit(
          "room:rejoin",
          { code: sessionCode.value ?? "", token: token.value ?? "" },
          callback
        )
      );
      if (result.ok) {
        token.value = result.data.token;
        saveToken(result.data.code, result.data.token);
        applyState(result.data.state);
      } else if (
        result.error.code === "ROOM_NOT_FOUND" ||
        result.error.code === "NOT_IN_ROOM"
      ) {
        fatalError.value = result.error.message;
        clearLocal();
      }
    } finally {
      rejoinInFlight = false;
    }
  }

  async function createRoom(
    name: string,
    avatar: number,
    mode: RoomMode = "online"
  ): Promise<string | null> {
    if (sessionCode.value) await leaveRoom(true);
    try {
      await ensureConnected();
    } catch (error) {
      ui.toast((error as Error).message, "coral");
      return null;
    }
    actionPending.value = "create";
    const result = await request<SessionCreated>((callback) =>
      socket.emit("room:create", { name, avatar, mode }, callback)
    );
    actionPending.value = null;
    if (!result.ok) {
      ui.toast(result.error.message, "coral");
      return null;
    }
    token.value = result.data.token;
    saveToken(result.data.code, result.data.token);
    setProfile(name, avatar);
    applyState(result.data.state);
    return result.data.code;
  }

  async function joinRoom(code: string, name: string, avatar: number): Promise<string | null> {
    if (sessionCode.value) await leaveRoom(true);
    try {
      await ensureConnected();
    } catch (error) {
      ui.toast((error as Error).message, "coral");
      return null;
    }
    actionPending.value = "join";
    const result = await request<SessionCreated>((callback) =>
      socket.emit("room:join", { code, name, avatar }, callback)
    );
    actionPending.value = null;
    if (!result.ok) {
      ui.toast(result.error.message, "coral");
      return null;
    }
    token.value = result.data.token;
    saveToken(result.data.code, result.data.token);
    setProfile(name, avatar);
    applyState(result.data.state);
    return result.data.code;
  }

  async function attachRoom(code: string): Promise<boolean> {
    const normalized = code.trim();
    sessionCode.value = normalized;
    fatalError.value = "";
    const stored = loadToken(normalized);
    token.value = stored;
    if (snapshot.value?.room.code === normalized) {
      if (!socket.connected) {
        try {
          await ensureConnected();
        } catch {
          return true;
        }
      }
      return true;
    }
    if (!stored) {
      fatalError.value = "没有找到本局身份，请重新输入房间号加入";
      return false;
    }
    try {
      await ensureConnected();
    } catch (error) {
      fatalError.value = (error as Error).message;
      return false;
    }
    const result = await request<SessionCreated>((callback) =>
      socket.emit("room:rejoin", { code: normalized, token: stored }, callback)
    );
    if (!result.ok) {
      fatalError.value = result.error.message;
      removeToken(normalized);
      token.value = null;
      return false;
    }
    token.value = result.data.token;
    saveToken(result.data.code, result.data.token);
    applyState(result.data.state);
    return true;
  }

  async function leaveRoom(silent = false): Promise<void> {
    if (leaving) return;
    leaving = true;
    const code = sessionCode.value;
    try {
      if (socket.connected) {
        await new Promise<void>((resolve) => {
          const timer = window.setTimeout(resolve, 1200);
          socket.emit("room:leave", () => {
            window.clearTimeout(timer);
            resolve();
          });
        });
      }
    } finally {
      clearLocal(silent);
      leaving = false;
      if (code) removeToken(code);
    }
  }

  function openChat(): void {
    chatOpen.value = true;
    unread.value = 0;
  }

  function closeChat(): void {
    chatOpen.value = false;
  }

  async function runAction(
    key: string,
    run: (callback: (result: ActionResult) => void) => void,
    successMessage?: string
  ): Promise<boolean> {
    if (actionPending.value) return false;
    if (!socket.connected) {
      try {
        await ensureConnected();
        await silentRejoin();
      } catch (error) {
        ui.toast((error as Error).message, "coral");
        return false;
      }
    }
    actionPending.value = key;
    const result = await request(run);
    actionPending.value = null;
    if (!result.ok) {
      ui.toast(result.error.message, "coral");
      return false;
    }
    if (successMessage) ui.toast(successMessage, "dark", 1600);
    return true;
  }

  function updateSettings(undercoverCount: number): Promise<boolean> {
    return runAction("settings", (callback) =>
      socket.emit("room:settings", { undercoverCount }, callback)
    );
  }

  function startGame(): Promise<boolean> {
    return runAction("start", (callback) => socket.emit("room:start", callback));
  }

  function markSeen(): Promise<boolean> {
    return runAction("seen", (callback) => socket.emit("room:seen", callback));
  }

  function startDiscussion(): Promise<boolean> {
    return runAction("discussion", (callback) =>
      socket.emit("room:discussion:start", callback)
    );
  }

  function nextSpeaker(): Promise<boolean> {
    return runAction("next", (callback) => socket.emit("room:discussion:next", callback));
  }

  function openVote(): Promise<boolean> {
    return runAction("open-vote", (callback) => socket.emit("room:vote:open", callback));
  }

  function vote(targetId: string): Promise<boolean> {
    return runAction("vote", (callback) => socket.emit("room:vote", { targetId }, callback));
  }

  function finishVote(): Promise<boolean> {
    return runAction("finish-vote", (callback) => socket.emit("room:vote:finish", callback));
  }

  function nextRound(): Promise<boolean> {
    return runAction("next-round", (callback) => socket.emit("room:round:next", callback));
  }

  function restart(): Promise<boolean> {
    return runAction("restart", (callback) => socket.emit("room:restart", callback));
  }

  function eliminate(targetId: string): Promise<boolean> {
    return runAction("eliminate", (callback) =>
      socket.emit("room:eliminate", { targetId }, callback)
    );
  }

  function undoElimination(): Promise<boolean> {
    return runAction("undo-elimination", (callback) =>
      socket.emit("room:undo-elimination", callback)
    );
  }

  function reveal(): Promise<boolean> {
    return runAction("reveal", (callback) => socket.emit("room:reveal", callback));
  }

  async function sendChat(text: string): Promise<boolean> {
    if (!socket.connected) return false;
    const result = await request((callback) => socket.emit("chat:send", { text }, callback));
    if (!result.ok) {
      ui.toast(result.error.message, "coral");
      return false;
    }
    return true;
  }

  socket.on("connect", () => {
    connected.value = true;
    connecting.value = false;
    reconnecting.value = false;
    if (snapshot.value && sessionCode.value && token.value) {
      void silentRejoin();
    }
  });

  socket.on("disconnect", () => {
    connected.value = false;
    if (snapshot.value) reconnecting.value = true;
  });

  socket.on("connect_error", () => {
    connecting.value = false;
    connected.value = false;
  });

  socket.on("room:state", (state) => {
    applyState(state);
  });

  socket.on("room:notice", (notice) => {
    ui.toast(notice.message, notice.level === "error" ? "coral" : "dark");
  });

  socket.on("room:closed", (payload) => {
    if (sessionCode.value !== payload.code) return;
    fatalError.value = payload.reason;
    clearLocal();
  });

  return {
    snapshot,
    room,
    roomMode,
    me,
    isHost,
    isAlive,
    word,
    hasSeenWord,
    alivePlayers,
    currentSpeaker,
    canVote,
    connected,
    connecting,
    reconnecting,
    actionPending,
    chatOpen,
    unreadMessages,
    fatalError,
    profileName,
    profileAvatar,
    createRoom,
    joinRoom,
    attachRoom,
    leaveRoom,
    openChat,
    closeChat,
    updateSettings,
    startGame,
    markSeen,
    startDiscussion,
    nextSpeaker,
    openVote,
    vote,
    finishVote,
    nextRound,
    restart,
    eliminate,
    undoElimination,
    reveal,
    sendChat,
    setProfile
  };
});
