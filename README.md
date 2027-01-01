<h1 align="center">PaintSkills-Atlas</h1>

<p align="center">
  <strong>多领域开源 Agent Skills 可视化说明书画廊 · 收录 558 个公开 Skill、278 份离线交互说明书与 186 个实测视觉案例。</strong>
</p>

<p align="center">
  <strong>简体中文</strong> · <a href="./README.en.md">English</a> · <a href="./README.ja.md">日本語</a>
</p>

<p align="center">
  <a href="https://cyamz.top/PaintSkills-Atlas/"><img src="https://img.shields.io/badge/在线画廊-cyamz.top%2FPaintSkills--Atlas-8A2E1F.svg" alt="Live Gallery" /></a>
  <a href="./LICENSE"><img src="https://img.shields.io/badge/License-CC%20BY%204.0%20%2B%20Attribution-blue.svg" alt="License: CC BY 4.0" /></a>
  <a href="https://github.com/cyamz/PaintSkills"><img src="https://img.shields.io/badge/Compiler-PaintSkills-orange.svg" alt="Powered by PaintSkills" /></a>
</p>

本仓 `skills-ir/` 收录各领域高星开源 Agent Skill 的结构化说明书数据（`skill-ir.json` 与可选 `live-case.json` / `snippets.json` / `assets/`），由零依赖的 [PaintSkills](https://github.com/cyamz/PaintSkills) 编译引擎自动校验并生成纯离线静态画廊（在线访问：**[cyamz.top/PaintSkills-Atlas](https://cyamz.top/PaintSkills-Atlas/)**）。每份说明书包含 **5 大核心页签**、可选第 6 页签 **「模板图鉴」**（超 12 项自动另出独立 **`templates.html`**）以及 README 矢量卡片 **`card.svg`**，并支持页眉一键 **下载整页 HTML**。

---

## 画廊与详情页视觉一览

### 画廊首页 · 分栏试看台（7 大一级领域 + 多维筛选 + 右侧实时预览）

![Atlas Home Workbench](docs/screenshots/atlas-home-workbench.png)

### 画廊首页 · 摘要卡片墙（深空夜航主题 · 真实视觉案例缩略图）

![Atlas Home Real-Case Cards Dark](docs/screenshots/atlas-home-cards-dark.png)

### 跨领域探索与真实视觉实战舞台

| 视频与动态短片领域（94 项技能卡片预览） | 同题三变体真实页面对比（`④ 实际效果`） |
| :---: | :---: |
| ![Atlas Video Domain Cards](docs/screenshots/atlas-home-video.png) | ![Multi-Variant Live Case](docs/screenshots/atlas-live-case-multi.png) |

### 独立模板图鉴页（`templates.html`）· 真实成品交互台 · 交互流程画布

| 60 套风格色板独立图鉴页（`templates.html`） | iOS 26 液态玻璃三端交互实测成品 |
| :---: | :---: |
| ![Standalone Templates Catalog](docs/screenshots/atlas-templates-wall.png) | ![Liquid Glass Live Case](docs/screenshots/atlas-live-case-liquid.png) |

### 「② 怎么运转」交互流程画布与 4 种可选巡检形象

![Interactive Flow Studio with 4 Mascots](docs/screenshots/atlas-flow-mascots.png)

---

## 7 大一级领域与收录规模

全站严格执行 **≥ 500 ★** 质量门槛并清洗镜像与翻译副本，覆盖 **7 大一级领域、16 个中类分组、46 个细分分类**，共收录 **558 个公开 Skill**（含 **278 份交互说明书**、**186 个含真实视觉实战案例**、**26 份含模板图鉴** 与 **280 个目录条目**，另有 5 个嵌套变体子页）：

| 一级领域 | `domain` | 总数 | 交互说明书 | 细分覆盖 |
| :--- | :--- | ---: | ---: | :--- |
| **设计审美** | `design` | 264 | 166 | 数字界面与代码实现、平面视觉与品牌、图表信息图、设计工具流（4 中类 / 13 细分） |
| **视频与动态短片** | `video` | 94 | 78 | 口播/科普解说、产品宣传/MG 短片、特效镜头、前端视频引擎、剪辑后期、分镜脚本、配乐音效（2 中类 / 7 细分） |
| **演示文稿与办公** | `office` | 25 | 15 | 原生 PPTX、网页/MD 幻灯片、PDF/Word/Excel 与学术文档流（1 中类 / 4 细分） |
| **文案与写作** | `writing` | 32 | 3 | 品牌微文案、商业/博客内容、去 AI 味润色、技术文档、Obsidian 知识笔记（2 中类 / 5 细分） |
| **思考与决策** | `decision` | 29 | 4 | 深度追问压测、思维模型蒸馏、需求规格（PRD/Spec）、计划编排（2 中类 / 4 细分） |
| **游戏开发** | `gamedev` | 30 | 5 | Godot/Unity/Three.js 引擎编程、游戏 AI、手感着色器、3D/2D 美术、HUD 界面（2 中类 / 5 细分） |
| **软件工程** | `engineering` | 84 | 7 | 架构图谱、Git/Monorepo、前后端与多端开发、代码审查、TDD 排障、编码 Agent/MCP（3 中类 / 8 细分） |

画廊首页支持 **分栏试看台 / 紧凑列表 / 摘要卡片 / 对比速查表 / 合集仓** 5 种视图、**同源合集聚合与代表技能标星（★ 代表）**、**一键复制「免安装联网试用 Prompt」**（列表与详情页均支持不下载直接发给 AI 试用）、**2–4 个技能横向对比篮与批量安装命令生成**、**暖纸期刊 / 深空夜航 / 工程蓝图 / 瑞士极简** 4 套主题与 **中/英双语** 瞬切，以及离线 `catalog/github-stars.json` 缓存排序。

---

## 本地构建

引擎来自环境变量 `PAINTSKILLS_BIN`（指向 `bin/paintskills.mjs`）；未设置时按相邻目录 `../PaintSkills/bin/paintskills.mjs` 解析：

```bash
# 刷新目录条目与 GitHub Stars（需要本机 gh CLI 已登录）
npm run sync

# Windows（PowerShell）
npm run validate; npm run assets; npm run build

# macOS / Linux / Git Bash
npm run validate && npm run assets && npm run build
```

构建产物输出至 `site/`（纯静态离线站点，已在 `.gitignore` 中排除），直接双击 `site/index.html` 即可浏览。

---

## CI 与 GitHub Pages

`.github/workflows/deploy-atlas.yml` 在推送至 `main`、PR 或手动触发时自动运行：拉取 `cyamz/PaintSkills@main` 引擎 → 全量 `npm run validate` → `npm run assets` → `npm run build` → 推送 `main` 时自动发布至 **[https://cyamz.top/PaintSkills-Atlas/](https://cyamz.top/PaintSkills-Atlas/)**。

---

## 贡献指南

1. 在 `skills-ir/<skill-id>/` 下提交结构化 `skill-ir.json`（推荐声明 `meta.domain` 所属一级领域，可选附带 `live-case.json`、`snippets.json`、`assets/`）。
2. 本地全量校验与构建通过后再提交 PR：

```bash
npm run validate && npm run assets && npm run build
```

---

## 开源协议与署名要求

本仓整理的可视化说明书数据（`skills-ir/`）、分类体系、实战展示与文档截图采用 **[Creative Commons Attribution 4.0 International (CC BY 4.0)](./LICENSE)** 协议；构建与同步脚本（`scripts/`）采用 **Apache License 2.0**；详细声明见 **[NOTICE](./NOTICE)**：

> **引用与转载必须注明原作者**：凡引用、转载、翻译、二次整理或展示本仓的说明书内容、数据、截图或画廊成果，均须在显著位置注明原作者 **`cyamz`** 并附原仓链接 `https://github.com/cyamz/PaintSkills-Atlas`（或画廊地址 `https://cyamz.top/PaintSkills-Atlas/`）。
>
> 收录的各第三方开源 Skill 版权及许可协议均归其各自原作者所有。
