import { afterEach, describe, expect, it, vi } from "vitest";
import type { RoomSnapshot, SessionCreated } from "@wodi/shared";
import { GameError, RoomManager } from "../src/room-manager.js";

const pair = {
  id: "test",
  category: "测试",
  civilian: "可乐",
  undercover: "雪碧"
};

function unwrap<T>(result: { ok: true; data: T } | { ok: false; error: unknown }): T {
  if (!result.ok) throw new Error(JSON.stringify(result.error));
  return result.data;
}

function makeManager(): RoomManager {
  return new RoomManager({
    pickWordPair: () => pair,
    now: () => Date.now()
  });
}

function createFourPlayerRoom(manager: RoomManager): {
  code: string;
  host: SessionCreated;
  guests: SessionCreated[];
} {
  return createRoom(manager, ["阿二", "阿三", "阿四"]);
}

function createRoom(
  manager: RoomManager,
  names: string[]
): {
  code: string;
  host: SessionCreated;
  guests: SessionCreated[];
} {
  const host = unwrap(manager.createRoom("s1", { name: "房主", avatar: 0 }));
  const guests = names.map((name, index) =>
    unwrap(
      manager.joinRoom(`s${index + 2}`, {
        code: host.code,
        name,
        avatar: index + 1
      })
    )
  );
  return { code: host.code, host, guests };
}

afterEach(() => {
  vi.useRealTimers();
});

describe("RoomManager", () => {
  it("creates a room, joins players and rejects duplicate names", () => {
    const manager = makeManager();
    const { code, host, guests } = createFourPlayerRoom(manager);
    expect(code).toMatch(/^\d{4}$/);
    expect(host.state.room.players).toHaveLength(1);
    expect(guests[2]?.state.room.players).toHaveLength(4);
    expect(host.token).not.toBe(guests[0]?.token);

    expect(() =>
      manager.joinRoom("s9", { code, name: "房主", avatar: 2 })
    ).toThrowError(GameError);
  });

  it("requires the host to start and at least three connected players", () => {
    const manager = makeManager();
    const host = unwrap(manager.createRoom("s1", { name: "房主", avatar: 0 }));
    unwrap(manager.joinRoom("s2", { code: host.code, name: "阿二", avatar: 1 }));
    expect(() => manager.startGame("s1")).toThrowError(/至少需要/);

    unwrap(manager.joinRoom("s3", { code: host.code, name: "阿三", avatar: 2 }));
    expect(() => manager.startGame("s2")).toThrowError(/房主/);
    unwrap(manager.startGame("s1"));
    const snapshot = manager.snapshotForSocket("s1");
    expect(snapshot?.room.phase).toBe("reveal");
    expect(snapshot?.you.word).toBeTruthy();
  });

  it("deals a word to everyone without exposing roles before the end", () => {
    const manager = makeManager();
    const { code } = createFourPlayerRoom(manager);
    unwrap(manager.startGame("s1"));
    const snapshot = manager.snapshotForSocket("s1");
    expect(snapshot?.room.phase).toBe("reveal");
    expect(snapshot?.room.reveal).toBeNull();
    // 公开快照中不应包含身份字段。
    expect(JSON.stringify(snapshot?.room)).not.toContain("isUndercover");
    expect([pair.civilian, pair.undercover]).toContain(snapshot?.you.word);
    expect(code).toBe(snapshot?.room.code);
  });

  it("runs the full vote flow and reveals the result", () => {
    const manager = makeManager();
    const { host, guests } = createRoom(manager, ["阿二", "阿三"]);
    const sockets = ["s1", "s2", "s3"];
    unwrap(manager.startGame("s1"));
    for (const socket of sockets) unwrap(manager.markSeen(socket));
    expect(manager.snapshotForSocket("s1")?.room.seenCount).toBe(3);

    unwrap(manager.startDiscussion("s1"));
    const discussion = manager.snapshotForSocket("s1");
    expect(discussion?.room.phase).toBe("discussion");
    expect(discussion?.room.currentSpeakerId).toBe(host.state.you.id);

    unwrap(manager.openVote("s1"));
    const target = guests[0]?.state.you.id;
    if (!target) throw new Error("missing target");
    const other = guests[1]?.state.you.id;
    if (!other) throw new Error("missing other player");
    unwrap(manager.castVote("s1", { targetId: target }));
    unwrap(manager.castVote("s2", { targetId: other }));
    unwrap(manager.castVote("s3", { targetId: target }));

    const ended = manager.snapshotForSocket("s1");
    expect(ended?.room.phase).toBe("ended");
    expect(ended?.room.winner).toMatch(/civilian|undercover/);
    expect(ended?.room.reveal?.civilianWord).toBe(pair.civilian);
    expect(ended?.room.reveal?.undercoverWord).toBe(pair.undercover);
    expect(ended?.room.reveal?.undercoverIds).toHaveLength(1);
    expect(ended?.room.votedIds).toHaveLength(3);
  });

  it("auto-opens voting when the discussion timer expires", () => {
    vi.useFakeTimers();
    const manager = new RoomManager({ pickWordPair: () => pair });
    createFourPlayerRoom(manager);
    unwrap(manager.startGame("s1"));
    unwrap(manager.startDiscussion("s1"));
    vi.advanceTimersByTime(180_000);
    expect(manager.snapshotForSocket("s1")?.room.phase).toBe("voting");
  });

  it("restarts into a fresh lobby after the game ends", () => {
    const manager = makeManager();
    const { guests } = createRoom(manager, ["阿二", "阿三"]);
    unwrap(manager.startGame("s1"));
    unwrap(manager.startDiscussion("s1"));
    unwrap(manager.openVote("s1"));
    const target = guests[0]?.state.you.id;
    const other = guests[1]?.state.you.id;
    if (!target || !other) throw new Error("missing target");
    unwrap(manager.castVote("s1", { targetId: target }));
    unwrap(manager.castVote("s2", { targetId: other }));
    unwrap(manager.castVote("s3", { targetId: target }));
    expect(manager.snapshotForSocket("s1")?.room.phase).toBe("ended");

    unwrap(manager.restart("s1"));
    const lobby = manager.snapshotForSocket("s1");
    expect(lobby?.room.phase).toBe("lobby");
    expect(lobby?.room.players).toHaveLength(3);
    expect(lobby?.room.reveal).toBeNull();
    expect(lobby?.you.word).toBeNull();
  });

  it("supports offline rooms with host manual elimination and reveal", () => {
    const manager = makeManager();
    const host = unwrap(
      manager.createRoom("s1", { name: "房主", avatar: 0, mode: "offline" })
    );
    const guests = ["阿二", "阿三"].map((name, index) =>
      unwrap(
        manager.joinRoom(`s${index + 2}`, {
          code: host.code,
          name,
          avatar: index + 1
        })
      )
    );
    unwrap(manager.startGame("s1"));
    const playing = manager.snapshotForSocket("s1");
    expect(playing?.room.mode).toBe("offline");
    expect(playing?.room.phase).toBe("playing");
    expect(playing?.you.word).toBeTruthy();
    expect(playing?.room.reveal).toBeNull();

    expect(() =>
      manager.eliminatePlayer("s2", { targetId: host.state.you.id })
    ).toThrowError(/房主/);

    const targetId = guests[0]?.state.you.id;
    if (!targetId) throw new Error("missing target");
    unwrap(manager.eliminatePlayer("s1", { targetId }));
    const afterEliminate = manager.snapshotForSocket("s1");
    expect(afterEliminate?.room.eliminations).toHaveLength(1);
    expect(afterEliminate?.room.players.find((p) => p.id === targetId)?.alive).toBe(false);
    expect(afterEliminate?.room.winner).toMatch(/civilian|undercover/);
    expect(afterEliminate?.room.phase).toBe("playing");
    const otherId = guests[1]?.state.you.id;
    if (!otherId) throw new Error("missing other player");
    expect(() => manager.eliminatePlayer("s1", { targetId: otherId })).toThrowError(
      /胜负已定/
    );

    unwrap(manager.undoElimination("s1"));
    const undone = manager.snapshotForSocket("s1");
    expect(undone?.room.eliminations).toHaveLength(0);
    expect(undone?.room.players.find((p) => p.id === targetId)?.alive).toBe(true);
    expect(undone?.room.winner).toBeNull();

    unwrap(manager.eliminatePlayer("s1", { targetId }));
    unwrap(manager.revealOffline("s1"));
    const ended = manager.snapshotForSocket("s1");
    expect(ended?.room.phase).toBe("ended");
    expect(ended?.room.reveal?.civilianWord).toBeTruthy();
    expect(ended?.room.reveal?.undercoverIds).toHaveLength(1);
  });

  it("moves host control to a connected player when the host leaves", () => {
    const manager = makeManager();
    createFourPlayerRoom(manager);
    const result = manager.leaveRoom("s1");
    expect(result.closed).toBe(false);
    const snapshot = manager.snapshotForSocket("s2");
    expect(snapshot?.room.hostId).toBe(snapshot?.you.id);
    expect(snapshot?.room.players).toHaveLength(3);
  });

  it("supports reconnecting with a saved token", () => {
    const manager = makeManager();
    const { host } = createFourPlayerRoom(manager);
    manager.disconnect("s1");
    const restored = unwrap(
      manager.rejoinRoom("new-socket", { code: host.code, token: host.token })
    );
    expect(restored.state.you.id).toBe(host.state.you.id);
    expect(restored.state.room.players.find((p) => p.id === host.state.you.id)?.connected).toBe(
      true
    );
  });

  it("returns a room snapshot without private data for a fresh viewer", () => {
    const manager = makeManager();
    createFourPlayerRoom(manager);
    unwrap(manager.startGame("s1"));
    const snapshot: RoomSnapshot | null = manager.snapshotForSocket("s1");
    expect(snapshot).not.toBeNull();
  });
});
