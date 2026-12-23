# 谁是卧底 · UNDERCOVER PROTOCOL

一个移动端优先的「谁是卧底」派对游戏，采用深色科技感 HUD 视觉。支持**线下多设备房间**与**线上实时对局**：每个人都在自己的手机上看词，线下由房主手动裁决淘汰，线上由系统完成发言计时与投票结算。

<p align="center">
  <img src="./docs/screenshots/01-home.png" width="230" alt="首页" />
  <img src="./docs/screenshots/04-offline-host.png" width="230" alt="线下房主裁决台" />
  <img src="./docs/screenshots/07-online-lobby.png" width="230" alt="线上房间" />
</p>

## 两种模式

| | 线下 · 多屏看词 | 线上 · 实时交锋 |
| --- | --- | --- |
| 场景 | 朋友在同一个空间 | 朋友在不同地点 |
| 看词 | 每人用自己手机加入房间后看词 | 每人用自己手机加入房间后看词 |
| 推进 | 房主发牌，手动淘汰 | 系统发牌、轮流发言、计时 |
| 淘汰 | 房主在裁决台点选玩家 | 全场匿名投票 |
| 胜负 | 自动判断，房主揭晓身份 | 自动结算并公开身份 |
| 交流 | 面对面 | 房内实时聊天 |

### 线下 · 多屏看词

- 房主创建 4 位房间，其他玩家用自己的手机输入房间号加入。
- 每位玩家只在自己的手机上看到自己的词，不再传递同一台手机。
- 房主可调整卧底人数，3 人起局。
- 发牌后，房主在「裁决台」点选任意在场玩家进行淘汰，包括自己。
- 支持撤销上一步淘汰；淘汰不公开身份。
- 系统自动判断「卧底全部出局」或「卧底人数不少于平民」，房主点击揭晓后公开全部身份与词语。
- 原班人马可一键再来一局。

### 线上 · 实时交锋

- 创建 / 加入 4 位房间，复制邀请链接。
- 房主配置卧底人数，系统统一发牌，每个客户端只能拿到自己的词。
- 完整流程：看词 → 轮流发言（3 分钟倒计时）→ 匿名投票 → 本轮结算 → 下一轮 → 身份公开。
- 发言顺序自动轮换；房主可切下一位或直接发起投票。
- 平票无人淘汰；所有人投完自动结算，房主也可提前结束。
- 房内讨论区、未读提醒、系统消息。
- 断线重连：本机保存房间 token，刷新页面可恢复原座位。
- 房主断线 45 秒后自动移交；终局公开卧底身份与词对，一键再来一局。

## 视觉

- 深色近黑底色 + 青色 / 蓝色 / 粉色霓虹强调。
- HUD 网格、扫描线、全息身份卡、等宽字体状态标签。
- 玻璃面板、低亮度描边、发光状态点与终端式按钮。
- 390px 设计基准，兼容 320px 小屏；桌面端以 560px 居中展示。
- 安全区适配、底部抽屉、翻牌与彩带效果，并尊重 `prefers-reduced-motion`。

## 技术栈

| 层 | 技术 |
| --- | --- |
| 前端 | Vue 3、TypeScript、Pinia、Vue Router、Vite |
| 后端 | Express 4、Socket.IO 4、Node.js 20 |
| 共享 | `@wodi/shared`：类型、Socket 事件契约、112 组词库、人数约束 |
| 样式 | 原生 CSS + 设计变量，无 UI 组件库 |
| 图标 | `@lucide/vue` |
| 测试 | Vitest + Socket.IO Client |

## 快速开始

要求 Node.js **20+**。

```bash
npm install
npm run dev
```

- 前端：<http://localhost:5173>
- 后端：<http://localhost:3001>
- Vite 已代理 `/api` 与 `/socket.io` 到 3001 端口。

### 生产构建

```bash
npm run build
npm start
```

构建后 Express 直接托管 `client/dist`，访问 <http://localhost:3001>。同一局域网的手机使用电脑的局域网 IP（启动日志会打印）访问。

### 环境变量

| 变量 | 作用 | 默认值 |
| --- | --- | --- |
| `PORT` | Express / Socket.IO 端口 | `3001` |
| `VITE_SOCKET_URL` | 前端连接独立部署的 Socket.IO 地址 | 同源 |

PowerShell 示例：

```powershell
$env:PORT=4000; npm start
```

## 项目结构

```text
.
├─ client/                    # Vue 3 移动端
│  ├─ src/
│  │  ├─ components/
│  │  │  ├─ offline/          # 线下房主裁决台、结果页
│  │  │  └─ online/           # 线上大厅、发言、投票、聊天
│  │  ├─ views/               # 首页、模式入口、房间
│  │  ├─ stores/              # room / ui 状态
│  │  ├─ lib/                 # socket、剪贴板
│  │  └─ styles/              # 科技感设计系统
│  └─ vite.config.ts
├─ server/                    # Express + Socket.IO
│  ├─ src/
│  │  ├─ game.ts              # 纯函数：发牌、计票、胜负
│  │  ├─ room-manager.ts      # 房间状态机、计时器、重连、房主移交
│  │  ├─ server.ts            # HTTP / Socket 入口与静态托管
│  │  └─ index.ts
│  └─ tests/                  # 规则测试 + 房间测试 + 真实 Socket 流程
├─ shared/                    # 前后端共享类型、词库、事件契约
└─ docs/screenshots/          # README 截图
```

## 房间状态机

### 线上

```text
lobby ──start──▶ reveal ──startDiscussion──▶ discussion
                                                │
                          ┌─────────────────────┴─────────┐
                          │ host: openVote / timer 3min   │
                          ▼                               │
                       voting ──all voted / host finish──▶ result
                          ▲                               │
                          │                               ├─ no winner ──nextRound──▶ discussion
                          └───────────────────────────────┘
                                                          └─ winner ──▶ ended ──restart──▶ lobby
```

### 线下

```text
lobby ──start──▶ playing ──host eliminate──▶ playing
                    │                         │
                    │                         ├─ undo ──▶ playing
                    │                         └─ winner ──host reveal──▶ ended ──restart──▶ lobby
                    └─────────────── 每位玩家在自己的手机上查看词语
```

- 服务端按玩家生成个性化快照：`you.word` 只包含自己的词，`reveal` 仅在 `ended` 阶段出现。
- 线下模式没有发言计时和投票；淘汰完全由房主控制，但身份仍只在终局公开。
- 线上关键事件：`room:create`、`room:join`、`room:rejoin`、`room:start`、`room:seen`、`room:discussion:start`、`room:discussion:next`、`room:vote:open`、`room:vote`、`room:vote:finish`、`room:round:next`、`room:restart`、`chat:send`。
- 线下关键事件：`room:eliminate`、`room:undo-elimination`、`room:reveal`。
- 服务端广播：`room:state`、`room:notice`、`room:closed`。
- 房间保存在内存中，服务端重启后清空；房间 6 小时无活动会被回收。

## 测试

```bash
npm test          # 21 个测试：规则函数、房间状态机、真实 Socket 对局
npm run typecheck # shared + client + server 类型检查
npm run build     # 生产构建
```

覆盖内容包括：

- 发牌人数、词语分配、计票、平票、胜负条件。
- 建房 / 加入 / 重名 / 房主权限 / 重连 / 投票 / 终局 / 重开。
- 线下房间的发牌、房主淘汰、撤销、揭晓与身份公开。
- 真实 Socket.IO 连接下的完整线上对局与断线恢复。
- 通过 Chrome headless 对 320px、390px 与桌面宽度进行横向溢出检查，并实际跑通线下多设备与线上多端流程。

## 已知边界

- 房间为内存存储，没有数据库；进程重启后房间丢失。
- 没有账号体系；身份恢复依赖浏览器 `localStorage` 中的房间 token。
- 线下模式中房主也是玩家，并拥有手动淘汰权限；适合朋友间的信任局，不建议用于竞技裁决。
- 线上模式是娱乐向轻量实现，未做服务端反作弊以外的防代打、防语音串通设计。
- 生产部署建议放在 HTTPS 反向代理后，并按需收紧 Socket.IO 的 CORS 配置。

## 截图

| 线下入口 | 线下裁决 | 线上发言 |
| --- | --- | --- |
| ![线下入口](./docs/screenshots/02-offline-entry.png) | ![线下裁决](./docs/screenshots/04-offline-host.png) | ![线上发言](./docs/screenshots/08-online-discussion.png) |

| 线下结果 | 线上结果 |
| --- | --- |
| ![线下结果](./docs/screenshots/05-offline-result.png) | ![线上结果](./docs/screenshots/10-online-result.png) |

更多截图见 [`docs/screenshots`](./docs/screenshots)。

---

朋友、嘴和一点点演技。
