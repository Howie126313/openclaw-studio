<div align="center">

# OpenClaw Studio

**[OpenClaw](https://github.com/nicepkg/openclaw) AI 智能体框架的跨平台管理应用**

Web & 桌面端 (macOS / Windows / Linux)

[English](./README.md) | [中文](./README.zh-CN.md)

<img src="./docs/screenshots/dashboard.png" alt="OpenClaw Studio 仪表盘" width="800" />

</div>

---

OpenClaw Studio 是 [OpenClaw](https://github.com/nicepkg/openclaw) AI 智能体框架的一站式管理应用，提供 Web 和原生桌面端两种使用方式。通过 Studio，你可以直观地管理智能体、模型、定时任务、记忆、技能等核心功能，并实时监控系统状态。

## 功能

| 模块 | 说明 |
|------|------|
| 仪表盘 | 系统健康状态总览、CPU / 内存 / 磁盘指标、Agent 与模型概览 |
| 监控 | 实时系统资源监控、进程列表 |
| 智能体 | 查看与管理所有 Agent 配置 |
| 组织图 | 可视化 Agent 拓扑关系 |
| 模型 | 模型列表、自定义模型管理 |
| 定时任务 | Cron Job 的增删改查与手动触发 |
| 记忆 | 读写 workspace 中的记忆文件 (MEMORY.md 等) |
| 技能 | 技能列表与管理 |
| 子智能体 | 查看活跃会话与子智能体 |
| 文档 | 浏览 OpenClaw 内置文档 |
| 终端 | 内置 WebSocket 终端 (基于 xterm.js + node-pty) |
| 看板 | 轻量 Kanban 任务管理 |
| 对话 | 通过 SSE 与 Agent 实时对话 |
| 用量分析 | Token 消耗统计与趋势图 |
| 密钥管理 | 查看和管理 API Key |
| 权限管理 | macOS TCC / Windows 权限状态查看 |
| 诊断 | `openclaw doctor` 输出与系统诊断 |
| 设置 | 完整的 OpenClaw 配置管理 |

## 技术栈

| 层级 | 技术 |
|------|------|
| Monorepo | npm workspaces (`apps/*`, `packages/*`) |
| 构建工具 | Vite 6, Bun |
| 前端框架 | React 19, TypeScript 5.9 |
| UI 组件库 | Ant Design 6, Recharts, @xyflow/react |
| 路由 | React Router v7 |
| 国际化 | i18next (简体中文 / 繁体中文 / English) |
| 终端 | @xterm/xterm + node-pty |
| 编辑器 | Monaco Editor |
| 桌面端 | Electrobun |
| API 服务 | Node.js HTTP + WebSocket |

## 项目结构

```
openclaw-studio/
├── apps/
│   ├── web/                  # Web 应用入口 (Vite + React)
│   └── desktop/              # 桌面应用 (Electrobun)
├── packages/
│   ├── api-client/           # API 类型定义与请求封装
│   ├── ui/                   # 共享 UI 组件、布局、主题、Hooks
│   └── pages/                # 页面组件 (18 个功能页面)
└── server/
    └── api.mjs               # API 服务 (REST + WebSocket Terminal)
```

## 快速开始

### 前置要求

- [Node.js](https://nodejs.org/) >= 18
- [Bun](https://bun.sh/) >= 1.0
- [OpenClaw CLI](https://github.com/nicepkg/openclaw) (推荐全局安装: `npm i -g openclaw`)

### 安装与启动

```bash
# 克隆仓库
git clone https://github.com/nicepkg/openclaw-studio.git
cd openclaw-studio

# 安装依赖
bun install

# 启动开发服务 (前端 + API)
bun run dev
```

启动后打开 http://localhost:5180 访问 OpenClaw Studio。

### 桌面端

```bash
# 开发模式
bun run dev:desktop

# 构建生产版本
bun run build:desktop
```

### 仅构建 Web

```bash
bun run build
```

构建产物输出到 `apps/web/dist/`。

## 开发指南

| 命令 | 说明 |
|------|------|
| `bun run dev` | 启动前端 + API 开发服务 |
| `bun run dev:api` | 仅启动 API 服务 (端口 5181) |
| `bun run dev:web` | 启动前端 + API 开发服务 |
| `bun run dev:desktop` | 启动桌面端开发 |
| `bun run build` | 构建 Web 生产版本 |
| `bun run build:desktop` | 构建桌面端 |
| `bun run typecheck` | TypeScript 类型检查 |

## 国际化

OpenClaw Studio 支持三种语言，通过顶部导航栏的语言切换按钮切换：

- 简体中文 (默认)
- 繁体中文
- English

翻译文件位于 `apps/web/src/locales/`，欢迎提交 PR 添加更多语言支持。

## 端口说明

| 服务 | 端口 | 说明 |
|------|------|------|
| Web 前端 | 5180 | Vite 开发服务 |
| API 服务 | 5181 | REST API + WebSocket Terminal |
| 桌面端 | 15180 | Electrobun 内置 HTTP 服务 |

## 许可证

[CC BY-NC 4.0](./LICENSE) — 可自由使用和修改，但**不可用于商业目的**。
