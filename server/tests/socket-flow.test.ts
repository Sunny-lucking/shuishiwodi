import type {
  ActionResult,
  ClientToServerEvents,
  RoomSnapshot,
  ServerToClientEvents,
  SessionCreated
} from "@wodi/shared";
import { io as createClient, type Socket } from "socket.io-client";
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { createGameServer, type GameServer } from "../src/server.js";

type GameClient = Socket<ServerToClientEvents, ClientToServerEvents>;

let gameServer: GameServer;
let port = 0;
const clients: GameClient[] = [];

beforeAll(async () => {
  gameServer = createGameServer();
  await new Promise<void>((resolve) => {
    gameServer.httpServer.listen(0, "127.0.0.1", resolve);
  });
  const address = gameServer.httpServer.address();
  if (!address || typeof address === "string") throw new Error("无法获取测试端口");
  port = address.port;
});

afterAll(async () => {
  for (const client of clients) client.disconnect();
  await gameServer.close();
});

async function connect(): Promise<GameClient> {
  const client = createClient(`http://127.0.0.1:${port}`, {
    transports: ["websocket"],
    forceNew: true,
    reconnection: false
  }) as GameClient;
  clients.push(client);
  await new Promise<void>((resolve, reject) => {
    const timer = setTimeout(() => reject(new Error("连接超时")), 4000);
    client.once("connect", () => {
      clearTimeout(timer);
      resolve();
    });
    client.once("connect_error", (error) => {
      clearTimeout(timer);
      reject(error);
    });
  });
  return client;
}

function waitForState(
  client: GameClient,
  predicate: (state: RoomSnapshot) => boolean,
  timeoutMs = 4000
): Promise<RoomSnapshot> {
  return new Promise((resolve, reject) => {
    const timer = setTimeout(() => {
      client.off("room:state", handler);
      reject(new Error("等待房间状态超时"));
    }, timeoutMs);
    function handler(state: RoomSnapshot): void {
      if (!predicate(state)) return;
      clearTimeout(timer);
      client.off("room:state", handler);
      resolve(state);
    }
    client.on("room:state", handler);
  });
}

describe("Socket.IO room flow", () => {
  it(
    "creates, joins, deals, votes and reveals over a real socket connection",
    async () => {
      const host = await connect();
      const created = await new Promise<ActionResult<SessionCreated>>((resolve) => {
        host.emit("room:create", { name: "房主", avatar: 0 }, resolve);
      });
      expect(created.ok).toBe(true);
      if (!created.ok) return;
      const code = created.data.code;

      const guests = [] as GameClient[];
      const guestTokens: string[] = [];
      for (const name of ["阿二", "阿三"]) {
        const guest = await connect();
        const joined = await new Promise<ActionResult<SessionCreated>>((resolve) => {
          guest.emit("room:join", { code, name, avatar: 1 }, resolve);
        });
        expect(joined.ok).toBe(true);
        if (!joined.ok) return;
        guestTokens.push(joined.data.token);
        guests.push(guest);
      }

      const revealPromise = waitForState(host, (state) => state.room.phase === "reveal");
      const startResult = await new Promise<ActionResult>((resolve) => {
        host.emit("room:start", resolve);
      });
      expect(startResult.ok).toBe(true);
      const reveal = await revealPromise;
      expect(reveal.you.word).toBeTruthy();
      expect(reveal.room.reveal).toBeNull();
      const hostId = reveal.you.id;
      const guestIds = reveal.room.players.filter((player) => player.id !== hostId).map((p) => p.id);
      expect(guestIds).toHaveLength(2);

      const allSeenPromise = waitForState(host, (state) => state.room.seenCount === 3);
      for (const client of [host, ...guests]) {
        await new Promise<ActionResult>((resolve) => client.emit("room:seen", resolve));
      }
      await allSeenPromise;

      const discussionPromise = waitForState(host, (state) => state.room.phase === "discussion");
      await new Promise<ActionResult>((resolve) => host.emit("room:discussion:start", resolve));
      const discussion = await discussionPromise;
      expect(discussion.room.currentSpeakerId).toBe(hostId);

      const votingPromise = waitForState(host, (state) => state.room.phase === "voting");
      await new Promise<ActionResult>((resolve) => host.emit("room:vote:open", resolve));
      await votingPromise;

      const endedPromise = waitForState(host, (state) => state.room.phase === "ended");
      const target = guestIds[0];
      const other = guestIds[1];
      if (!target || !other) throw new Error("缺少测试玩家");
      await new Promise<ActionResult>((resolve) => host.emit("room:vote", { targetId: target }, resolve));
      await new Promise<ActionResult>((resolve) =>
        guests[0]?.emit("room:vote", { targetId: other }, resolve)
      );
      await new Promise<ActionResult>((resolve) =>
        guests[1]?.emit("room:vote", { targetId: target }, resolve)
      );

      const ended = await endedPromise;
      expect(ended.room.winner).toMatch(/civilian|undercover/);
      expect(ended.room.reveal?.undercoverIds).toHaveLength(1);
      expect(ended.room.reveal?.civilianWord).toBeTruthy();
      expect(ended.room.reveal?.undercoverWord).toBeTruthy();

      // 断线后用 token 恢复同一座位。
      const token = guestTokens[0];
      const firstGuest = guests[0];
      if (!token || !firstGuest) throw new Error("缺少断线测试数据");
      firstGuest.disconnect();
      const reconnected = await connect();
      const restored = await new Promise<ActionResult<SessionCreated>>((resolve) => {
        reconnected.emit("room:rejoin", { code, token }, resolve);
      });
      expect(restored.ok).toBe(true);
      if (restored.ok) {
        expect(restored.data.state.you.id).toBe(guestIds[0]);
        expect(restored.data.state.room.players).toHaveLength(3);
      }
    },
    15000
  );
});
