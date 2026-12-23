/** 线下与线上模式共享的常量、数据结构和 Socket 事件契约。 */

export const MIN_PLAYERS = 3;
export const MAX_PLAYERS = 16;
export const MAX_NAME_LENGTH = 10;
export const MAX_CHAT_LENGTH = 80;
export const DISCUSSION_SECONDS = 180;
export const AVATAR_COUNT = 8;

export const AVATAR_PRESETS = [
  { bg: "#ff5a36", fg: "#fff8ec", label: "珊瑚" },
  { bg: "#c9f24d", fg: "#171512", label: "青柠" },
  { bg: "#6f8cff", fg: "#fff8ec", label: "克莱因" },
  { bg: "#ffc93c", fg: "#171512", label: "落日" },
  { bg: "#b79cff", fg: "#171512", label: "葡萄" },
  { bg: "#58d6b0", fg: "#171512", label: "薄荷" },
  { bg: "#ff8fb8", fg: "#171512", label: "蜜桃" },
  { bg: "#2c2a26", fg: "#fff8ec", label: "午夜" }
] as const;

export type AvatarId = number;
export type GameMode = "offline" | "online";
export type RoomMode = GameMode;
export type RoomPhase =
  | "lobby"
  | "reveal"
  | "playing"
  | "discussion"
  | "voting"
  | "result"
  | "ended";
export type Winner = "civilian" | "undercover";

export interface WordPair {
  id: string;
  category: string;
  civilian: string;
  undercover: string;
}

export interface PlayerView {
  id: string;
  name: string;
  avatar: AvatarId;
  isHost: boolean;
  alive: boolean;
  connected: boolean;
  hasSeenWord: boolean;
  eliminatedRound: number | null;
}

export interface ChatMessage {
  id: string;
  kind: "chat" | "system";
  playerId?: string;
  name?: string;
  text: string;
  at: number;
}

export interface VoteRecord {
  voterId: string;
  voterName: string;
  targetId: string;
  targetName: string;
}

export interface VoteResult {
  round: number;
  eliminatedId: string | null;
  eliminatedName: string | null;
  tie: boolean;
  counts: Record<string, number>;
  votes: VoteRecord[];
}

export interface EliminationRecord {
  playerId: string;
  at: number;
}

export interface RevealInfo {
  civilianWord: string;
  undercoverWord: string;
  undercoverIds: string[];
  words: Record<string, string>;
}

export interface RoomView {
  code: string;
  mode: RoomMode;
  phase: RoomPhase;
  hostId: string;
  players: PlayerView[];
  round: number;
  settings: { undercoverCount: number };
  currentSpeakerId: string | null;
  discussionEndsAt: number | null;
  aliveCount: number;
  seenCount: number;
  votedIds: string[];
  myVoteTargetId: string | null;
  result: VoteResult | null;
  winner: Winner | null;
  reveal: RevealInfo | null;
  eliminations: EliminationRecord[];
  messages: ChatMessage[];
  createdAt: number;
}

export interface YouView {
  id: string;
  word: string | null;
  hasSeenWord: boolean;
}

export interface RoomSnapshot {
  room: RoomView;
  you: YouView;
}

export interface SessionCreated {
  code: string;
  token: string;
  state: RoomSnapshot;
}

export interface CreateRoomInput {
  name: string;
  avatar: AvatarId;
  mode?: RoomMode;
}

export interface JoinRoomInput extends CreateRoomInput {
  code: string;
}

export interface ActionError {
  code:
    | "VALIDATION"
    | "ROOM_NOT_FOUND"
    | "NAME_TAKEN"
    | "ROOM_FULL"
    | "NOT_HOST"
    | "NOT_IN_ROOM"
    | "NOT_ALLOWED"
    | "GAME_STARTED"
    | "INVALID_PHASE"
    | "RATE_LIMITED"
    | "SERVER_ERROR";
  message: string;
}

export type ActionResult<T = null> =
  | { ok: true; data: T }
  | { ok: false; error: ActionError };

export interface RoomNotice {
  level: "info" | "error";
  message: string;
}

export interface RoomClosedPayload {
  code: string;
  reason: string;
}

/** 客户端 → 服务端事件。 */
export interface ClientToServerEvents {
  "room:create": (
    input: CreateRoomInput,
    ack: (result: ActionResult<SessionCreated>) => void
  ) => void;
  "room:join": (
    input: JoinRoomInput,
    ack: (result: ActionResult<SessionCreated>) => void
  ) => void;
  "room:rejoin": (
    input: { code: string; token: string },
    ack: (result: ActionResult<SessionCreated>) => void
  ) => void;
  "room:leave": (ack: (result: ActionResult) => void) => void;
  "room:settings": (
    input: { undercoverCount: number },
    ack: (result: ActionResult) => void
  ) => void;
  "room:start": (ack: (result: ActionResult) => void) => void;
  "room:seen": (ack: (result: ActionResult) => void) => void;
  "room:discussion:start": (ack: (result: ActionResult) => void) => void;
  "room:discussion:next": (ack: (result: ActionResult) => void) => void;
  "room:vote:open": (ack: (result: ActionResult) => void) => void;
  "room:vote": (
    input: { targetId: string },
    ack: (result: ActionResult) => void
  ) => void;
  "room:vote:finish": (ack: (result: ActionResult) => void) => void;
  "room:round:next": (ack: (result: ActionResult) => void) => void;
  "room:restart": (ack: (result: ActionResult) => void) => void;
  "room:eliminate": (
    input: { targetId: string },
    ack: (result: ActionResult) => void
  ) => void;
  "room:undo-elimination": (ack: (result: ActionResult) => void) => void;
  "room:reveal": (ack: (result: ActionResult) => void) => void;
  "chat:send": (
    input: { text: string },
    ack: (result: ActionResult) => void
  ) => void;
}

/** 服务端 → 客户端事件。 */
export interface ServerToClientEvents {
  "room:state": (state: RoomSnapshot) => void;
  "room:notice": (notice: RoomNotice) => void;
  "room:closed": (payload: RoomClosedPayload) => void;
}

/** 房主可配置的卧底人数区间：卧底必须始终是少数派。 */
export function undercoverRange(playerCount: number): { min: number; max: number } {
  if (playerCount < 3) return { min: 1, max: 1 };
  return { min: 1, max: Math.max(1, Math.floor((playerCount - 1) / 2)) };
}

export function clampUndercoverCount(count: number, playerCount: number): number {
  const { min, max } = undercoverRange(playerCount);
  return Math.min(max, Math.max(min, Math.round(count)));
}
