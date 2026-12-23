import { randomUUID } from "node:crypto";
import {
  clampUndercoverCount,
  DISCUSSION_SECONDS,
  MAX_PLAYERS,
  MIN_PLAYERS,
  randomWordPair
} from "@wodi/shared";
import type {
  ActionError,
  ActionResult,
  ChatMessage,
  EliminationRecord,
  PlayerView,
  RevealInfo,
  RoomMode,
  RoomPhase,
  RoomSnapshot,
  RoomView,
  SessionCreated,
  VoteResult,
  Winner,
  WordPair
} from "@wodi/shared";
import {
  assignRoles,
  evaluateWinner,
  makeRoomCode,
  sanitizeAvatar,
  sanitizeChatText,
  sanitizeName,
  sanitizeRoomCode,
  tallyVotes
} from "./game.js";

const HOST_TRANSFER_MS = 45_000;
const ROOM_TTL_MS = 6 * 60 * 60 * 1000;
const CHAT_COOLDOWN_MS = 450;
const MAX_MESSAGES = 80;

interface InternalPlayer {
  id: string;
  token: string;
  name: string;
  avatar: number;
  alive: boolean;
  connected: boolean;
  hasSeenWord: boolean;
  eliminatedRound: number | null;
  voteTargetId: string | null;
  word: string;
  isUndercover: boolean;
  socketId: string | null;
  lastChatAt: number;
}

interface Room {
  code: string;
  mode: RoomMode;
  hostId: string;
  phase: RoomPhase;
  players: InternalPlayer[];
  round: number;
  settings: { undercoverCount: number };
  pair: WordPair | null;
  lastPairId: string | null;
  speakerOrder: string[];
  speakerIndex: number;
  currentSpeakerId: string | null;
  discussionEndsAt: number | null;
  result: VoteResult | null;
  winner: Winner | null;
  eliminations: EliminationRecord[];
  messages: ChatMessage[];
  createdAt: number;
  updatedAt: number;
}

interface SocketSession {
  code: string;
  playerId: string;
}

export interface RoomManagerOptions {
  now?: () => number;
  pickWordPair?: (excludeId?: string) => WordPair;
  onRoomUpdate?: (code: string) => void;
}

export class GameError extends Error {
  readonly code: ActionError["code"];

  constructor(code: ActionError["code"], message: string) {
    super(message);
    this.name = "GameError";
    this.code = code;
  }
}

function ok<T = null>(data?: T): ActionResult<T> {
  return { ok: true, data: (data === undefined ? null : data) as T };
}

export class RoomManager {
  private readonly rooms = new Map<string, Room>();
  private readonly sockets = new Map<string, SocketSession>();
  private readonly phaseTimers = new Map<string, ReturnType<typeof setTimeout>>();
  private readonly hostTimers = new Map<string, ReturnType<typeof setTimeout>>();
  private readonly now: () => number;
  private readonly pickWordPair: (excludeId?: string) => WordPair;
  private readonly onRoomUpdate?: (code: string) => void;

  constructor(options: RoomManagerOptions = {}) {
    this.now = options.now ?? (() => Date.now());
    this.pickWordPair = options.pickWordPair ?? randomWordPair;
    this.onRoomUpdate = options.onRoomUpdate;
  }

  createRoom(socketId: string, input: unknown): ActionResult<SessionCreated> {
    this.assertSocketFree(socketId);
    const payload = input as { name?: unknown; avatar?: unknown; mode?: unknown };
    const name = sanitizeName(payload?.name);
    if (!name) throw new GameError("VALIDATION", "请输入 1-10 个字的昵称");
    const avatar = sanitizeAvatar(payload?.avatar);
    const mode: RoomMode = payload?.mode === "offline" ? "offline" : "online";

    const code = makeRoomCode(new Set(this.rooms.keys()));
    const player = this.createPlayer(name, avatar);
    const at = this.now();
    const room: Room = {
      code,
      mode,
      hostId: player.id,
      phase: "lobby",
      players: [player],
      round: 0,
      settings: { undercoverCount: 1 },
      pair: null,
      lastPairId: null,
      speakerOrder: [],
      speakerIndex: 0,
      currentSpeakerId: null,
      discussionEndsAt: null,
      result: null,
      winner: null,
      eliminations: [],
      messages: [],
      createdAt: at,
      updatedAt: at
    };
    this.rooms.set(code, room);
    this.addSystem(
      room,
      mode === "offline"
        ? "线下房间已创建，等待玩家用自己的手机加入。"
        : "房间已创建，等待其他玩家加入。"
    );
    this.bindPlayer(socketId, room, player);
    return ok({ code, token: player.token, state: this.snapshotFor(room, player) });
  }

  joinRoom(socketId: string, input: unknown): ActionResult<SessionCreated> {
    this.assertSocketFree(socketId);
    const payload = input as { code?: unknown; name?: unknown; avatar?: unknown };
    const code = sanitizeRoomCode(payload?.code);
    if (!code) throw new GameError("VALIDATION", "请输入 4 位房间号");
    const room = this.rooms.get(code);
    if (!room) throw new GameError("ROOM_NOT_FOUND", "房间不存在，检查一下房间号");
    if (room.phase !== "lobby") throw new GameError("GAME_STARTED", "这局已经开始了，下一局再来吧");
    if (room.players.length >= MAX_PLAYERS) {
      throw new GameError("ROOM_FULL", `房间最多 ${MAX_PLAYERS} 人`);
    }
    const name = sanitizeName(payload?.name);
    if (!name) throw new GameError("VALIDATION", "请输入 1-10 个字的昵称");
    if (room.players.some((player) => player.name.toLowerCase() === name.toLowerCase())) {
      throw new GameError("NAME_TAKEN", "这个昵称已经有人用了");
    }
    const avatar = sanitizeAvatar(payload?.avatar);
    const player = this.createPlayer(name, avatar);
    room.players.push(player);
    this.bindPlayer(socketId, room, player);
    this.addSystem(room, `${name} 加入了房间。`);
    this.touch(room);
    return ok({ code, token: player.token, state: this.snapshotFor(room, player) });
  }

  rejoinRoom(socketId: string, input: unknown): ActionResult<SessionCreated> {
    const payload = input as { code?: unknown; token?: unknown };
    const code = sanitizeRoomCode(payload?.code);
    if (!code) throw new GameError("VALIDATION", "房间号无效");
    const room = this.rooms.get(code);
    if (!room) throw new GameError("ROOM_NOT_FOUND", "房间已经解散了");
    const token = typeof payload?.token === "string" ? payload.token : "";
    const player = room.players.find((item) => item.token === token);
    if (!player) throw new GameError("NOT_IN_ROOM", "无法恢复房间身份，请重新加入");

    if (player.socketId && player.socketId !== socketId) {
      this.sockets.delete(player.socketId);
    }
    const wasOffline = !player.connected;
    this.bindPlayer(socketId, room, player);
    this.clearHostTimer(room.code);
    if (wasOffline && room.phase !== "lobby") {
      this.addSystem(room, `${player.name} 重新连接。`);
    }
    this.touch(room);
    return ok({ code, token: player.token, state: this.snapshotFor(room, player) });
  }

  updateSettings(socketId: string, input: unknown): ActionResult {
    const { room } = this.requireHost(socketId);
    if (room.phase !== "lobby") throw new GameError("INVALID_PHASE", "游戏开始后不能修改人数");
    const payload = input as { undercoverCount?: unknown };
    const value = Number(payload?.undercoverCount);
    if (!Number.isFinite(value)) throw new GameError("VALIDATION", "卧底人数无效");
    room.settings.undercoverCount = clampUndercoverCount(value, room.players.length);
    this.touch(room);
    return ok();
  }

  startGame(socketId: string): ActionResult {
    const { room } = this.requireHost(socketId);
    if (room.phase !== "lobby") throw new GameError("INVALID_PHASE", "游戏已经开始");
    const connectedPlayers = room.players.filter((player) => player.connected);
    if (connectedPlayers.length < MIN_PLAYERS) {
      throw new GameError("NOT_ALLOWED", `至少需要 ${MIN_PLAYERS} 位在线玩家`);
    }
    room.players = connectedPlayers;
    if (!room.players.some((player) => player.id === room.hostId)) {
      room.hostId = room.players[0]?.id ?? room.hostId;
    }
    room.settings.undercoverCount = clampUndercoverCount(
      room.settings.undercoverCount,
      room.players.length
    );
    const pair = this.pickWordPair(room.lastPairId ?? undefined);
    room.pair = pair;
    room.lastPairId = pair.id;
    room.phase = room.mode === "offline" ? "playing" : "reveal";
    room.round = room.mode === "offline" ? 0 : 1;
    room.result = null;
    room.winner = null;
    room.eliminations = [];
    room.speakerOrder = [];
    room.speakerIndex = 0;
    room.currentSpeakerId = null;
    room.discussionEndsAt = null;
    this.clearPhaseTimer(room.code);
    room.players.forEach((player) => {
      player.alive = true;
      player.hasSeenWord = false;
      player.eliminatedRound = null;
      player.voteTargetId = null;
      player.word = "";
      player.isUndercover = false;
    });
    const assignments = assignRoles(
      room.players.map((player) => player.id),
      room.settings.undercoverCount,
      pair
    );
    const assignmentById = new Map(assignments.map((item) => [item.playerId, item]));
    for (const player of room.players) {
      const assignment = assignmentById.get(player.id);
      if (!assignment) continue;
      player.word = assignment.word;
      player.isUndercover = assignment.isUndercover;
    }
    this.addSystem(
      room,
      room.mode === "offline"
        ? `线下局开始：${room.players.length} 位玩家，${room.settings.undercoverCount} 名卧底。请各自查看自己的词，房主将手动淘汰。`
        : `游戏开始：${room.players.length} 位玩家，${room.settings.undercoverCount} 名卧底。请查看自己的词。`
    );
    this.touch(room);
    return ok();
  }

  markSeen(socketId: string): ActionResult {
    const { room, player } = this.requirePlayer(socketId);
    const canSee =
      room.phase === "reveal" || (room.mode === "offline" && room.phase === "playing");
    if (!canSee) throw new GameError("INVALID_PHASE", "现在不需要查看词语");
    if (!player.alive) throw new GameError("NOT_ALLOWED", "你已经出局了");
    if (!player.hasSeenWord) {
      player.hasSeenWord = true;
      const alivePlayers = room.players.filter((item) => item.alive);
      if (alivePlayers.every((item) => item.hasSeenWord)) {
        this.addSystem(room, "所有玩家都已查看自己的词。");
      }
      this.touch(room);
    }
    return ok();
  }

  eliminatePlayer(socketId: string, input: unknown): ActionResult {
    const { room } = this.requireHost(socketId);
    if (room.mode !== "offline") {
      throw new GameError("NOT_ALLOWED", "线上模式请使用投票淘汰");
    }
    if (room.phase !== "playing") {
      throw new GameError("INVALID_PHASE", "当前不在线下裁决阶段");
    }
    if (room.winner) {
      throw new GameError("NOT_ALLOWED", "胜负已定，请先揭晓身份或撤销上一步");
    }
    const payload = input as { targetId?: unknown };
    const targetId = typeof payload?.targetId === "string" ? payload.targetId : "";
    const target = room.players.find((player) => player.id === targetId);
    if (!target) throw new GameError("VALIDATION", "找不到这位玩家");
    if (!target.alive) throw new GameError("VALIDATION", "这位玩家已经出局");

    target.alive = false;
    target.eliminatedRound = room.eliminations.length + 1;
    room.eliminations.push({ playerId: target.id, at: this.now() });
    this.addSystem(room, `房主淘汰了 ${target.name}。`);
    room.winner = evaluateWinner(room.players.filter((player) => player.alive));
    if (room.winner) {
      this.addSystem(
        room,
        room.winner === "civilian"
          ? "卧底已全部出局，可以揭晓身份了。"
          : "卧底人数已不少于平民，可以揭晓身份了。"
      );
    }
    this.touch(room);
    return ok();
  }

  undoElimination(socketId: string): ActionResult {
    const { room } = this.requireHost(socketId);
    if (room.mode !== "offline") {
      throw new GameError("NOT_ALLOWED", "线上模式不支持撤销淘汰");
    }
    if (room.phase !== "playing") {
      throw new GameError("INVALID_PHASE", "当前不能撤销淘汰");
    }
    const last = room.eliminations.pop();
    if (!last) throw new GameError("VALIDATION", "还没有可撤销的淘汰");
    const player = room.players.find((item) => item.id === last.playerId);
    if (player) {
      player.alive = true;
      player.eliminatedRound = null;
    }
    room.winner = evaluateWinner(room.players.filter((item) => item.alive));
    this.addSystem(room, `房主撤销了对 ${player?.name ?? "一位玩家"} 的淘汰。`);
    this.touch(room);
    return ok();
  }

  revealOffline(socketId: string): ActionResult {
    const { room } = this.requireHost(socketId);
    if (room.mode !== "offline") {
      throw new GameError("NOT_ALLOWED", "线上模式由系统自动结算");
    }
    if (room.phase !== "playing") {
      throw new GameError("INVALID_PHASE", "当前不能揭晓身份");
    }
    if (!room.winner) {
      throw new GameError("NOT_ALLOWED", "胜负未定，继续淘汰后再揭晓");
    }
    room.phase = "ended";
    this.addSystem(room, "房主揭晓了本局身份。");
    this.touch(room);
    return ok();
  }

  startDiscussion(socketId: string): ActionResult {
    const { room } = this.requireHost(socketId);
    if (room.phase !== "reveal") throw new GameError("INVALID_PHASE", "当前不能开始发言");
    this.beginDiscussion(room);
    this.touch(room);
    return ok();
  }

  nextSpeaker(socketId: string): ActionResult {
    const { room } = this.requireHost(socketId);
    if (room.phase !== "discussion") throw new GameError("INVALID_PHASE", "现在不在发言阶段");
    const nextIndex = room.speakerIndex + 1;
    if (nextIndex >= room.speakerOrder.length) {
      this.openVoting(room);
    } else {
      room.speakerIndex = nextIndex;
      room.currentSpeakerId = room.speakerOrder[nextIndex] ?? null;
      this.touch(room);
    }
    return ok();
  }

  openVote(socketId: string): ActionResult {
    const { room } = this.requireHost(socketId);
    if (room.phase !== "discussion") throw new GameError("INVALID_PHASE", "现在不能发起投票");
    this.openVoting(room);
    this.touch(room);
    return ok();
  }

  castVote(socketId: string, input: unknown): ActionResult {
    const { room, player } = this.requirePlayer(socketId);
    if (room.phase !== "voting") throw new GameError("INVALID_PHASE", "现在不在投票阶段");
    if (!player.alive) throw new GameError("NOT_ALLOWED", "出局玩家不能投票");
    const payload = input as { targetId?: unknown };
    const targetId = typeof payload?.targetId === "string" ? payload.targetId : "";
    if (targetId === player.id) throw new GameError("VALIDATION", "不能投给自己");
    const target = room.players.find((item) => item.id === targetId);
    if (!target?.alive) throw new GameError("VALIDATION", "请选择一位还在场的玩家");
    if (player.voteTargetId) {
      if (player.voteTargetId === targetId) return ok();
      throw new GameError("NOT_ALLOWED", "投票已提交，不能修改");
    }
    player.voteTargetId = targetId;
    this.touch(room);
    if (this.allVotesIn(room)) {
      this.finalizeVote(room);
    }
    return ok();
  }

  finishVote(socketId: string): ActionResult {
    const { room } = this.requireHost(socketId);
    if (room.phase !== "voting") throw new GameError("INVALID_PHASE", "现在不在投票阶段");
    this.finalizeVote(room);
    this.touch(room);
    return ok();
  }

  nextRound(socketId: string): ActionResult {
    const { room } = this.requireHost(socketId);
    if (room.phase !== "result") throw new GameError("INVALID_PHASE", "现在不能开始下一轮");
    if (room.winner) throw new GameError("INVALID_PHASE", "游戏已经结束");
    room.round += 1;
    this.beginDiscussion(room);
    this.touch(room);
    return ok();
  }

  restart(socketId: string): ActionResult {
    const { room } = this.requireHost(socketId);
    if (room.phase !== "result" && room.phase !== "ended") {
      throw new GameError("INVALID_PHASE", "现在不能重开");
    }
    this.clearPhaseTimer(room.code);
    this.clearHostTimer(room.code);
    room.players = room.players.filter((player) => player.connected);
    if (!room.players.some((player) => player.id === room.hostId)) {
      const nextHost = room.players.find((player) => player.connected);
      if (nextHost) room.hostId = nextHost.id;
    }
    room.phase = "lobby";
    room.round = 0;
    room.settings.undercoverCount = clampUndercoverCount(
      room.settings.undercoverCount,
      room.players.length
    );
    room.pair = null;
    room.speakerOrder = [];
    room.speakerIndex = 0;
    room.currentSpeakerId = null;
    room.discussionEndsAt = null;
    room.result = null;
    room.winner = null;
    room.eliminations = [];
    room.players.forEach((player) => {
      player.alive = true;
      player.hasSeenWord = false;
      player.eliminatedRound = null;
      player.voteTargetId = null;
      player.word = "";
      player.isUndercover = false;
    });
    this.addSystem(room, "房主开启了新一局，等待玩家准备。");
    this.touch(room);
    return ok();
  }

  sendChat(socketId: string, input: unknown): ActionResult {
    const { room, player } = this.requirePlayer(socketId);
    const text = sanitizeChatText((input as { text?: unknown })?.text);
    if (!text) throw new GameError("VALIDATION", "说点什么再发送吧");
    const at = this.now();
    if (at - player.lastChatAt < CHAT_COOLDOWN_MS) {
      throw new GameError("RATE_LIMITED", "慢一点，消息发得太快了");
    }
    player.lastChatAt = at;
    room.messages.push({
      id: randomUUID(),
      kind: "chat",
      playerId: player.id,
      name: player.name,
      text,
      at
    });
    this.trimMessages(room);
    this.touch(room);
    return ok();
  }

  leaveRoom(socketId: string): { code: string; closed: boolean } {
    const session = this.sockets.get(socketId);
    this.sockets.delete(socketId);
    if (!session) throw new GameError("NOT_IN_ROOM", "你还没有加入房间");
    const room = this.rooms.get(session.code);
    if (!room) return { code: session.code, closed: true };
    const player = room.players.find((item) => item.id === session.playerId);
    if (!player) return { code: room.code, closed: false };

    const hadRoles = room.phase !== "lobby";
    const wasAlive = player.alive;
    room.players = room.players.filter((item) => item.id !== player.id);
    for (const item of room.players) {
      if (item.voteTargetId === player.id) item.voteTargetId = null;
    }
    if (room.players.length === 0) {
      this.deleteRoom(room.code);
      return { code: room.code, closed: true };
    }
    if (room.hostId === player.id) {
      const nextHost =
        room.players.find((item) => item.connected) ?? room.players[0] ?? null;
      if (nextHost) {
        room.hostId = nextHost.id;
        this.addSystem(room, `${nextHost.name} 成为了新房主。`);
      }
    }
    this.addSystem(room, `${player.name} 离开了房间。`);

    if (room.currentSpeakerId === player.id) {
      room.currentSpeakerId = null;
      const aliveOrder = room.speakerOrder.filter((id) =>
        room.players.some((item) => item.id === id && item.alive)
      );
      room.speakerOrder = aliveOrder;
      room.speakerIndex = 0;
      room.currentSpeakerId = aliveOrder[0] ?? null;
    }

    if (hadRoles && wasAlive && room.phase !== "ended") {
      const winner = evaluateWinner(room.players.filter((item) => item.alive));
      if (winner) {
        room.winner = winner;
        room.discussionEndsAt = null;
        if (room.mode === "online") {
          room.phase = "ended";
          this.clearPhaseTimer(room.code);
        }
        this.addSystem(
          room,
          winner === "civilian"
            ? "卧底已全部离场，平民阵营获胜。"
            : "卧底人数已不少于平民，卧底阵营获胜。"
        );
      }
    }
    this.touch(room);
    return { code: room.code, closed: false };
  }

  disconnect(socketId: string): string | null {
    const session = this.sockets.get(socketId);
    this.sockets.delete(socketId);
    if (!session) return null;
    const room = this.rooms.get(session.code);
    if (!room) return null;
    const player = room.players.find((item) => item.id === session.playerId);
    if (!player || player.socketId !== socketId) return room.code;
    player.connected = false;
    player.socketId = null;
    if (room.hostId === player.id) {
      this.scheduleHostTransfer(room);
    }
    this.touch(room);
    return room.code;
  }

  snapshotsForRoom(code: string): Array<{ socketId: string; state: RoomSnapshot }> {
    const room = this.rooms.get(code);
    if (!room) return [];
    return room.players.flatMap((player) => {
      if (!player.socketId || !player.connected) return [];
      return [{ socketId: player.socketId, state: this.snapshotFor(room, player) }];
    });
  }

  snapshotForSocket(socketId: string): RoomSnapshot | null {
    const session = this.sockets.get(socketId);
    if (!session) return null;
    const room = this.rooms.get(session.code);
    if (!room) return null;
    const player = room.players.find((item) => item.id === session.playerId);
    if (!player) return null;
    return this.snapshotFor(room, player);
  }

  roomCodeForSocket(socketId: string): string | null {
    return this.sockets.get(socketId)?.code ?? null;
  }

  sweep(): string[] {
    const now = this.now();
    const removed: string[] = [];
    for (const [code, room] of this.rooms) {
      if (room.players.length === 0 || now - room.updatedAt > ROOM_TTL_MS) {
        this.deleteRoom(code);
        removed.push(code);
      }
    }
    return removed;
  }

  private createPlayer(name: string, avatar: number): InternalPlayer {
    return {
      id: randomUUID(),
      token: randomUUID(),
      name,
      avatar,
      alive: true,
      connected: true,
      hasSeenWord: false,
      eliminatedRound: null,
      voteTargetId: null,
      word: "",
      isUndercover: false,
      socketId: null,
      lastChatAt: 0
    };
  }

  private assertSocketFree(socketId: string): void {
    if (this.sockets.has(socketId)) {
      throw new GameError("NOT_ALLOWED", "请先离开当前房间");
    }
  }

  private bindPlayer(socketId: string, room: Room, player: InternalPlayer): void {
    if (player.socketId && player.socketId !== socketId) {
      this.sockets.delete(player.socketId);
    }
    player.socketId = socketId;
    player.connected = true;
    this.sockets.set(socketId, { code: room.code, playerId: player.id });
  }

  private requirePlayer(socketId: string): { room: Room; player: InternalPlayer } {
    const session = this.sockets.get(socketId);
    if (!session) throw new GameError("NOT_IN_ROOM", "你还没有加入房间");
    const room = this.rooms.get(session.code);
    if (!room) {
      this.sockets.delete(socketId);
      throw new GameError("ROOM_NOT_FOUND", "房间已经解散了");
    }
    const player = room.players.find((item) => item.id === session.playerId);
    if (!player) throw new GameError("NOT_IN_ROOM", "你已不在房间中");
    if (player.socketId && player.socketId !== socketId) {
      throw new GameError("NOT_IN_ROOM", "连接已失效，请刷新重试");
    }
    return { room, player };
  }

  private requireHost(socketId: string): { room: Room; player: InternalPlayer } {
    const context = this.requirePlayer(socketId);
    if (context.room.hostId !== context.player.id) {
      throw new GameError("NOT_HOST", "只有房主可以操作");
    }
    return context;
  }

  private beginDiscussion(room: Room): void {
    room.phase = "discussion";
    room.result = null;
    room.discussionEndsAt = this.now() + DISCUSSION_SECONDS * 1000;
    room.currentSpeakerId = null;
    room.speakerOrder = [];
    room.speakerIndex = 0;
    room.players.forEach((player) => {
      player.voteTargetId = null;
    });
    const alive = room.players.filter((player) => player.alive);
    if (alive.length === 0) return;
    const hostIndex = alive.findIndex((player) => player.id === room.hostId);
    const offset = ((hostIndex >= 0 ? hostIndex : 0) + Math.max(0, room.round - 1)) % alive.length;
    room.speakerOrder = [...alive.slice(offset), ...alive.slice(0, offset)].map(
      (player) => player.id
    );
    room.currentSpeakerId = room.speakerOrder[0] ?? null;
    const firstSpeaker = room.players.find((player) => player.id === room.currentSpeakerId);
    this.addSystem(
      room,
      `第 ${room.round} 轮发言开始，由 ${firstSpeaker?.name ?? "玩家"} 先说。`
    );
    this.scheduleDiscussionEnd(room);
  }

  private openVoting(room: Room): void {
    this.clearPhaseTimer(room.code);
    room.phase = "voting";
    room.currentSpeakerId = null;
    room.discussionEndsAt = null;
    room.result = null;
    room.players.forEach((player) => {
      player.voteTargetId = null;
    });
    this.addSystem(room, "发言结束，开始投票。每人只能投给一位玩家。");
  }

  private allVotesIn(room: Room): boolean {
    const eligible = room.players.filter((player) => player.alive && player.connected);
    return eligible.length > 0 && eligible.every((player) => player.voteTargetId !== null);
  }

  private finalizeVote(room: Room): void {
    const alive = room.players.filter((player) => player.alive);
    const votes = new Map<string, string>();
    for (const player of alive) {
      if (player.voteTargetId) votes.set(player.id, player.voteTargetId);
    }
    const result = tallyVotes(room.round, alive, votes);
    room.result = result;
    this.clearPhaseTimer(room.code);
    room.discussionEndsAt = null;
    room.currentSpeakerId = null;

    if (result.eliminatedId) {
      const eliminated = room.players.find((player) => player.id === result.eliminatedId);
      if (eliminated) {
        eliminated.alive = false;
        eliminated.eliminatedRound = room.round;
      }
      this.addSystem(room, `投票结束，${result.eliminatedName ?? "一位玩家"} 被淘汰。`);
    } else if (result.votes.length === 0) {
      this.addSystem(room, "本轮没有有效投票，无人淘汰。");
    } else {
      this.addSystem(room, "出现平票，本轮无人淘汰。");
    }

    const aliveAfter = room.players.filter((player) => player.alive);
    const winner = evaluateWinner(aliveAfter);
    if (winner) {
      room.phase = "ended";
      room.winner = winner;
      this.addSystem(
        room,
        winner === "civilian"
          ? "所有卧底都已出局，平民阵营获胜！"
          : "卧底人数已不少于平民，卧底阵营获胜！"
      );
    } else {
      room.phase = "result";
    }
    this.touch(room);
  }

  private scheduleDiscussionEnd(room: Room): void {
    this.clearPhaseTimer(room.code);
    const delay = Math.max(0, (room.discussionEndsAt ?? this.now()) - this.now());
    const timer = setTimeout(() => {
      this.phaseTimers.delete(room.code);
      const current = this.rooms.get(room.code);
      if (!current || current.phase !== "discussion") return;
      this.openVoting(current);
      this.touch(current);
      this.notify(current.code);
    }, delay);
    timer.unref?.();
    this.phaseTimers.set(room.code, timer);
  }

  private clearPhaseTimer(code: string): void {
    const timer = this.phaseTimers.get(code);
    if (timer) clearTimeout(timer);
    this.phaseTimers.delete(code);
  }

  private scheduleHostTransfer(room: Room): void {
    this.clearHostTimer(room.code);
    const timer = setTimeout(() => {
      this.hostTimers.delete(room.code);
      const current = this.rooms.get(room.code);
      if (!current) return;
      const host = current.players.find((player) => player.id === current.hostId);
      if (host?.connected) return;
      const nextHost = current.players.find((player) => player.connected);
      if (!nextHost) return;
      current.hostId = nextHost.id;
      this.addSystem(current, `${nextHost.name} 成为了新房主。`);
      this.touch(current);
      this.notify(current.code);
    }, HOST_TRANSFER_MS);
    timer.unref?.();
    this.hostTimers.set(room.code, timer);
  }

  private clearHostTimer(code: string): void {
    const timer = this.hostTimers.get(code);
    if (timer) clearTimeout(timer);
    this.hostTimers.delete(code);
  }

  private addSystem(room: Room, text: string): void {
    room.messages.push({
      id: randomUUID(),
      kind: "system",
      text,
      at: this.now()
    });
    this.trimMessages(room);
  }

  private trimMessages(room: Room): void {
    if (room.messages.length > MAX_MESSAGES) {
      room.messages.splice(0, room.messages.length - MAX_MESSAGES);
    }
  }

  private touch(room: Room): void {
    room.updatedAt = this.now();
  }

  private notify(code: string): void {
    this.onRoomUpdate?.(code);
  }

  private deleteRoom(code: string): void {
    this.clearPhaseTimer(code);
    this.clearHostTimer(code);
    this.rooms.delete(code);
  }

  private publicPlayers(room: Room): PlayerView[] {
    return room.players.map((player) => ({
      id: player.id,
      name: player.name,
      avatar: player.avatar,
      isHost: room.hostId === player.id,
      alive: player.alive,
      connected: player.connected,
      hasSeenWord: player.hasSeenWord,
      eliminatedRound: player.eliminatedRound
    }));
  }

  private buildReveal(room: Room): RevealInfo | null {
    if (!room.pair) return null;
    const words: Record<string, string> = {};
    for (const player of room.players) {
      words[player.id] = player.word;
    }
    return {
      civilianWord: room.pair.civilian,
      undercoverWord: room.pair.undercover,
      undercoverIds: room.players.filter((player) => player.isUndercover).map((player) => player.id),
      words
    };
  }

  private snapshotFor(room: Room, viewer: InternalPlayer): RoomSnapshot {
    const players = this.publicPlayers(room);
    const aliveCount = players.filter((player) => player.alive).length;
    const seenCount = players.filter((player) => player.alive && player.hasSeenWord).length;
    const reveal = room.phase === "ended" ? this.buildReveal(room) : null;
    const view: RoomView = {
      code: room.code,
      mode: room.mode,
      phase: room.phase,
      hostId: room.hostId,
      players,
      round: room.round,
      settings: { ...room.settings },
      currentSpeakerId: room.phase === "discussion" ? room.currentSpeakerId : null,
      discussionEndsAt: room.phase === "discussion" ? room.discussionEndsAt : null,
      aliveCount,
      seenCount,
      votedIds: room.players.filter((player) => player.voteTargetId !== null).map((player) => player.id),
      myVoteTargetId: viewer.voteTargetId,
      result: room.result,
      winner: room.winner,
      reveal,
      eliminations: room.eliminations.map((item) => ({ ...item })),
      messages: room.messages.map((message) => ({ ...message })),
      createdAt: room.createdAt
    };
    return {
      room: view,
      you: {
        id: viewer.id,
        word: room.pair ? viewer.word || null : null,
        hasSeenWord: viewer.hasSeenWord
      }
    };
  }
}
