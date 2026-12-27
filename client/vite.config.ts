import { fileURLToPath, URL } from "node:url";
import vue from "@vitejs/plugin-vue";
import { defineConfig } from "vite";

export default defineConfig({
  // 本地开发默认根路径；部署到子路径时通过 VITE_BASE=/wodi/ 注入
  base: process.env.VITE_BASE || "/",
  plugins: [vue()],
  resolve: {
    // 共享登录组件通过 file: 软链引入，强制复用宿主的 vue/pinia 实例
    dedupe: ["vue", "pinia"],
    alias: {
      "@": fileURLToPath(new URL("./src", import.meta.url))
    }
  },
  server: {
    port: 5173,
    host: "0.0.0.0",
    proxy: {
      // 统一登录接口指向主站（线上由 Nginx 把 /api/ 反代到主站）
      "/api/auth": {
        target: process.env.VITE_AUTH_TARGET || "http://127.0.0.1:8787",
        changeOrigin: true
      },
      "/api": {
        target: "http://127.0.0.1:3001",
        changeOrigin: true
      },
      "/socket.io": {
        target: "http://127.0.0.1:3001",
        changeOrigin: true,
        ws: true
      }
    }
  },
  build: {
    outDir: "dist",
    sourcemap: false,
    chunkSizeWarningLimit: 900
  }
});
