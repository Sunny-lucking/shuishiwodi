import { AVATAR_COUNT, MAX_CHAT_LENGTH, MAX_NAME_LENGTH } from "@wodi/shared";
import type { VoteRecord, VoteResult, Winner, WordPair } from "@wodi/shared";

/** 清理用户昵称：去控制字符、折叠空白、限制码点长度。 */
export function sanitizeName(input: unknown): string | null {
  if (typeof input !== "string") return null;
  const clean = input
    .normalize("NFKC")
    .replace(/[\u0000-\u001f\u007f]/g, "")
    .replace(/\s+/g, " ")
    .trim();
  if (!clean) return null;
  return Array.from(clean).slice(0, MAX_NAME_LENGTH).join("");
}

export function sanitizeChatText(input: unknown): string | null {
  if (typeof input !== "string") return null;
  const clean = input
    .normalize("NFKC")
    .replace(/[\u0000-\u0009\u000b-\u001f\u007f]/g, " ")
    .replace(/\s+/g, " ")
    .trim();
  if (!clean) return null;
  return Array.from(clean).slice(0, MAX_CHAT_LENGTH).join("");
}

export function sanitizeAvatar(input: unknown): number {
  const value = typeof input === "number" ? input : Number(input);
  if (!Number.isInteger(value) || value < 0 || value >= AVATAR_COUNT) return 0;
  return value;
}

export function sanitizeRoomCode(input: unknown): string | null {
  if (typeof input !== "string") return null;
  const code = input.trim();
  return /^\d{4}$/.test(code) ? code : null;
}

/** 生成未被占用的四位房间号。 */
export function makeRoomCode(taken: ReadonlySet<string>, random: () => number = Math.random): string {
  for (let attempt = 0; attempt < 200; attempt += 1) {
    const code = String(1000 + Math.floor(random() * 9000));
    if (!taken.has(code)) return code;
  }
  // 极端情况下兜底线性搜索，保证一定能找到空位。
  for (let code = 1000; code <= 9999; code += 1) {
    const value = String(code);
    if (!taken.has(value)) return value;
  }
  throw new Error("房间号已用尽");
}

export function shuffle<T>(items: readonly T[], random: () => number = Math.random): T[] {
  const copy = [...items];
  for (let i = copy.length - 1; i > 0; i -= 1) {
    const j = Math.floor(random() * (i + 1));
    const current = copy[i];
    const target = copy[j];
    if (current === undefined || target === undefined) continue;
    copy[i] = target;
    copy[j] = current;
  }
  return copy;
}

export interface RoleAssignment {
  playerId: string;
  word: string;
  isUndercover: boolean;
}

/** 随机选出卧底并分配词语。 */
export function assignRoles(
  playerIds: readonly string[],
  undercoverCount: number,
  pair: WordPair,
  random: () => number = Math.random
): RoleAssignment[] {
  const count = Math.min(Math.max(0, Math.floor(undercoverCount)), playerIds.length);
  const undercoverIds = new Set(shuffle(playerIds, random).slice(0, count));
  return playerIds.map((playerId) => {
    const isUndercover = undercoverIds.has(playerId);
    return {
      playerId,
      isUndercover,
      word: isUndercover ? pair.undercover : pair.civilian
    };
  });
}

export interface VoteTallyPlayer {
  id: string;
  name: string;
}

/** 计票并生成公开的投票明细；平票或零票时无人淘汰。 */
export function tallyVotes(
  round: number,
  alivePlayers: readonly VoteTallyPlayer[],
  votes: ReadonlyMap<string, string>
): VoteResult {
  const counts: Record<string, number> = {};
  for (const player of alivePlayers) counts[player.id] = 0;

  const nameById = new Map(alivePlayers.map((player) => [player.id, player.name]));
  const records: VoteRecord[] = [];
  for (const [voterId, targetId] of votes) {
    const voterName = nameById.get(voterId);
    const targetName = nameById.get(targetId);
    if (!voterName || !targetName) continue;
    counts[targetId] = (counts[targetId] ?? 0) + 1;
    records.push({ voterId, voterName, targetId, targetName });
  }

  const highest = Object.values(counts).reduce((max, value) => Math.max(max, value), 0);
  const topIds =
    highest === 0
      ? []
      : Object.entries(counts)
          .filter(([, value]) => value === highest)
          .map(([id]) => id);
  const eliminatedId = topIds.length === 1 ? topIds[0] ?? null : null;

  return {
    round,
    eliminatedId,
    eliminatedName: eliminatedId ? nameById.get(eliminatedId) ?? null : null,
    tie: topIds.length !== 1,
    counts,
    votes: records
  };
}

/** 胜负判断：卧底全部出局则平民胜；卧底人数不少于平民则卧底胜。 */
export function evaluateWinner(
  alivePlayers: readonly { isUndercover: boolean }[]
): Winner | null {
  if (alivePlayers.length === 0) return null;
  const undercoverCount = alivePlayers.filter((player) => player.isUndercover).length;
  const civilianCount = alivePlayers.length - undercoverCount;
  if (undercoverCount === 0) return "civilian";
  if (undercoverCount >= civilianCount) return "undercover";
  return null;
}
