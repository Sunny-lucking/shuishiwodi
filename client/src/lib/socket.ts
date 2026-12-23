import type { ClientToServerEvents, ServerToClientEvents } from "@wodi/shared";
import { io, type Socket } from "socket.io-client";

const socketUrl = import.meta.env.VITE_SOCKET_URL?.trim() || undefined;
// 部署在子路径（如 /wodi/）时，Socket.IO 走同源的 /wodi/socket.io，由 Nginx 反代到后端
const socketPath = import.meta.env.VITE_SOCKET_PATH?.trim() || "/socket.io";

const options = {
  autoConnect: false,
  path: socketPath,
  transports: ["websocket", "polling"],
  reconnection: true,
  reconnectionAttempts: 12,
  reconnectionDelay: 500,
  reconnectionDelayMax: 3000,
  timeout: 10_000
};

function createSocket(): Socket<ServerToClientEvents, ClientToServerEvents> {
  const instance = socketUrl ? io(socketUrl, options) : io(options);
  return instance as unknown as Socket<ServerToClientEvents, ClientToServerEvents>;
}

export const socket = createSocket();
