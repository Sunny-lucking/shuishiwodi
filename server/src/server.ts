import { existsSync } from "node:fs";
import { createServer as createHttpServer } from "node:http";
import { dirname, join, resolve } from "node:path";
import { fileURLToPath } from "node:url";
import cors from "cors";
import express from "express";
import { Server } from "socket.io";
import type { Socket } from "socket.io";
import type {
  ActionResult,
  ClientToServerEvents,
  ServerToClientEvents
} from "@wodi/shared";
import { GameError, RoomManager } from "./room-manager.js";
import { verifySharedUser, type SharedUser } from "@peigexing/auth-kit/server";

const here = dirname(fileURLToPath(import.meta.url));
const clientDist = resolve(here, "../../client/dist");

type GameSocket = Socket<ClientToServerEvents, ServerToClientEvents>;

export interface GameServer {
  app: express.Express;
  httpServer: ReturnType<typeof createHttpServer>;
  io: Server<ClientToServerEvents, ServerToClientEvents>;
  manager: RoomManager;
  close: () => Promise<void>;
}

export function createGameServer(): GameServer {
  const app = express();
  app.disable("x-powered-by");
  app.use(express.json({ limit: "32kb" }));
  app.use(cors({ origin: true, credentials: true }));

  const httpServer = createHttpServer(app);
  const io = new Server<ClientToServerEvents, ServerToClientEvents>(httpServer, {
    cors: { origin: true, credentials: true },
    path: process.env.SOCKET_PATH?.trim() || "/socket.io",
    serveClient: false,
    pingInterval: 20_000,
    pingTimeout: 20_000,
    maxHttpBufferSize: 64 * 1024
  });

  let manager: RoomManager | null = null;
  const broadcast = (code: string): void => {
    if (!manager) return;
    for (const entry of manager.snapshotsForRoom(code)) {
      io.to(entry.socketId).emit("room:state", entry.state);
    }
  };
  manager = new RoomManager({ onRoomUpdate: broadcast });
  const roomManager = manager;

  const run = <T>(
    socket: GameSocket,
    ack: (result: ActionResult<T>) => void,
    action: () => ActionResult<T>
  ): void => {
    try {
      const result = action();
      ack(result);
    } catch (error) {
      if (error instanceof GameError) {
        ack({ ok: false, error: { code: error.code, message: error.message } });
        return;
      }
      console.error("[socket] unexpected error", error);
      ack({ ok: false, error: { code: "SERVER_ERROR", message: "服务器开小差了，请重试" } });
    }
  };

  // 握手时验一次共享登录态：已登录挂 socket.data.user，游客照常连接
  io.use(async (socket, next) => {
    const user = await verifySharedUser(socket.request);
    (socket.data as { user?: SharedUser | null }).user = user;
    next();
  });

  io.on("connection", (socket: GameSocket) => {
    socket.on("room:create", (input, ack) => {
      let code: string | null = null;
      run(socket, ack, () => {
        const result = roomManager.createRoom(socket.id, input);
        if (result.ok) code = result.data.code;
        return result;
      });
      if (code) broadcast(code);
    });

    socket.on("room:join", (input, ack) => {
      let code: string | null = null;
      run(socket, ack, () => {
        const result = roomManager.joinRoom(socket.id, input);
        if (result.ok) code = result.data.code;
        return result;
      });
      if (code) broadcast(code);
    });

    socket.on("room:rejoin", (input, ack) => {
      let code: string | null = null;
      run(socket, ack, () => {
        const result = roomManager.rejoinRoom(socket.id, input);
        if (result.ok) code = result.data.code;
        return result;
      });
      if (code) broadcast(code);
    });

    socket.on("room:leave", (ack) => {
      try {
        const { code, closed } = roomManager.leaveRoom(socket.id);
        ack({ ok: true, data: null });
        if (!closed) broadcast(code);
      } catch (error) {
        if (error instanceof GameError) {
          ack({ ok: false, error: { code: error.code, message: error.message } });
        } else {
          ack({ ok: false, error: { code: "SERVER_ERROR", message: "离开房间失败" } });
        }
      }
    });

    socket.on("room:settings", (input, ack) => {
      const code = roomManager.roomCodeForSocket(socket.id);
      run(socket, ack, () => roomManager.updateSettings(socket.id, input));
      if (code) broadcast(code);
    });

    socket.on("room:start", (ack) => {
      const code = roomManager.roomCodeForSocket(socket.id);
      run(socket, ack, () => roomManager.startGame(socket.id));
      if (code) broadcast(code);
    });

    socket.on("room:seen", (ack) => {
      const code = roomManager.roomCodeForSocket(socket.id);
      run(socket, ack, () => roomManager.markSeen(socket.id));
      if (code) broadcast(code);
    });

    socket.on("room:discussion:start", (ack) => {
      const code = roomManager.roomCodeForSocket(socket.id);
      run(socket, ack, () => roomManager.startDiscussion(socket.id));
      if (code) broadcast(code);
    });

    socket.on("room:discussion:next", (ack) => {
      const code = roomManager.roomCodeForSocket(socket.id);
      run(socket, ack, () => roomManager.nextSpeaker(socket.id));
      if (code) broadcast(code);
    });

    socket.on("room:vote:open", (ack) => {
      const code = roomManager.roomCodeForSocket(socket.id);
      run(socket, ack, () => roomManager.openVote(socket.id));
      if (code) broadcast(code);
    });

    socket.on("room:vote:finish", (ack) => {
      const code = roomManager.roomCodeForSocket(socket.id);
      run(socket, ack, () => roomManager.finishVote(socket.id));
      if (code) broadcast(code);
    });

    socket.on("room:round:next", (ack) => {
      const code = roomManager.roomCodeForSocket(socket.id);
      run(socket, ack, () => roomManager.nextRound(socket.id));
      if (code) broadcast(code);
    });

    socket.on("room:restart", (ack) => {
      const code = roomManager.roomCodeForSocket(socket.id);
      run(socket, ack, () => roomManager.restart(socket.id));
      if (code) broadcast(code);
    });

    socket.on("room:eliminate", (input, ack) => {
      const code = roomManager.roomCodeForSocket(socket.id);
      run(socket, ack, () => roomManager.eliminatePlayer(socket.id, input));
      if (code) broadcast(code);
    });

    socket.on("room:undo-elimination", (ack) => {
      const code = roomManager.roomCodeForSocket(socket.id);
      run(socket, ack, () => roomManager.undoElimination(socket.id));
      if (code) broadcast(code);
    });

    socket.on("room:reveal", (ack) => {
      const code = roomManager.roomCodeForSocket(socket.id);
      run(socket, ack, () => roomManager.revealOffline(socket.id));
      if (code) broadcast(code);
    });

    socket.on("room:vote", (input, ack) => {
      const code = roomManager.roomCodeForSocket(socket.id);
      run(socket, ack, () => roomManager.castVote(socket.id, input));
      if (code) broadcast(code);
    });

    socket.on("chat:send", (input, ack) => {
      const code = roomManager.roomCodeForSocket(socket.id);
      run(socket, ack, () => roomManager.sendChat(socket.id, input));
      if (code) broadcast(code);
    });

    socket.on("disconnect", () => {
      const code = roomManager.disconnect(socket.id);
      if (code) broadcast(code);
    });
  });

  app.get("/api/health", (_req, res) => {
    res.json({ ok: true, name: "who-is-undercover", now: Date.now() });
  });

  app.use("/api", (_req, res) => {
    res.status(404).json({ ok: false, error: "Not found" });
  });

  if (existsSync(join(clientDist, "index.html"))) {
    app.use(
      express.static(clientDist, {
        index: false,
        maxAge: "1h",
        setHeaders: (res, filePath) => {
          if (filePath.endsWith("index.html")) res.setHeader("Cache-Control", "no-cache");
        }
      })
    );
    app.get("*", (req, res, next) => {
      if (req.path.startsWith("/socket.io")) return next();
      res.sendFile(join(clientDist, "index.html"), (error) => {
        if (error) next(error);
      });
    });
  } else {
    app.get("/", (_req, res) => {
      res
        .status(200)
        .type("text/plain")
        .send("谁是卧底 API 正在运行。开发模式请访问 Vite（默认 http://localhost:5173）。");
    });
  }

  const cleanup = setInterval(() => roomManager.sweep(), 30 * 60 * 1000);
  cleanup.unref();

  const close = async (): Promise<void> => {
    clearInterval(cleanup);
    await new Promise<void>((resolveClose) => {
      io.close(() => resolveClose());
    });
  };

  return { app, httpServer, io, manager: roomManager, close };
}
