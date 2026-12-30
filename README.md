# PaintSkills-Atlas

PaintSkills 的多领域开源 Agent Skills 综合说明书图鉴：**在线画廊 → [cyamz.top/PaintSkills-Atlas](https://cyamz.top/PaintSkills-Atlas/)**。

本仓 `skills-ir/` 收录各领域技能的轻量 IR（`skill-ir.json` 与可选的 `live-case.json` / `snippets.json` / `assets/`），使用零依赖的 [PaintSkills](https://github.com/cyamz/PaintSkills) 引擎自动校验并编译为纯离线的多领域展示画廊（支持一级领域切换、细分分类导航、紧凑列表 / 摘要卡片 / 对比速查表三视图与多维排序）。

## 领域与目录现状

全站严格执行 ≥ 500 ★ 收录门槛并清洗镜像与翻译副本，覆盖 **7 大一级领域、16 个中类分组、46 个细分分类**，当前共收录 **539 个公开 Skill**（其中 **278 份已编译交互说明书** + **261 个目录条目**，另有 5 个嵌套变体子页）：

- **设计审美（`domain: "design"`，264 个）**：166 份交互说明书 + 98 个目录条目，覆盖数字界面与代码实现、平面视觉品牌、图表信息图与设计工具流（4 中类、13 细分分类）。
- **视频与动态短片（`domain: "video"`，94 个）**：78 份交互说明书 + 16 个目录条目，覆盖口播/科普解说、产品宣传/MG 短片、特效镜头、前端视频引擎、剪辑后期、分镜脚本与配乐音效（2 中类、7 细分分类）。
- **演示文稿与办公（`domain: "office"`，25 个）**：15 份交互说明书 + 10 个目录条目，覆盖原生 PPTX、网页/MD 幻灯片、PDF/Word/Excel 办公文档与学术文档流（1 中类、4 细分分类）。
- **文案与写作（`domain: "writing"`，32 个）**：3 份交互说明书（`humanizer-zh`、`humanizer`、`doc-coauthoring`）+ 29 个目录条目，覆盖品牌微文案、商业/博客内容、去 AI 味润色、技术文档与 Obsidian 知识笔记（2 中类、5 细分分类）。
- **思考与决策（`domain: "decision"`，26 个）**：4 份交互说明书（`grilling`、`brainstorming`、`nuwa-skill`、`planning-with-files`）+ 22 个目录条目，覆盖深度追问压测、思维模型蒸馏、需求规格（PRD/Spec）与计划编排（2 中类、4 细分分类）。
- **游戏开发（`domain: "gamedev"`，30 个）**：5 份交互说明书（`godot-gdscript-patterns`、`game-ai`、`game-feel`、`create-game-assets`、`game-ui-ux`）+ 25 个目录条目，覆盖 Godot/Unity/Three.js 引擎编程、游戏 AI 玩法、手感着色器、3D/2D 游戏美术与 HUD 界面（2 中类、5 细分分类）。
- **软件工程（`domain: "engineering"`，68 个）**：7 份交互说明书（`find-skills`、`vercel-react-best-practices`、`requesting-code-review`、`tdd`、`ponytail`、`caveman`、`mcp-builder`）+ 61 个目录条目，覆盖架构图谱、Git/Monorepo、前后端与多端开发、代码审查、TDD 排障及编码 Agent/MCP 工具（3 中类、8 细分分类）。
- **GitHub Stars 缓存**：`catalog/github-stars.json` 记录各仓库实测 Star 数与健康状态，供画廊多维筛选与排序；离线与 GitHub Actions 构建均直接读取缓存，无需外网请求。

## 本地构建

引擎来自环境变量 `PAINTSKILLS_BIN`（指向 `bin/paintskills.mjs`）；未设置时按相邻目录 `../PaintSkills/bin/paintskills.mjs` 解析。

```bash
# 刷新目录条目与 GitHub Stars（需要本机 gh CLI 已登录）
npm run sync

# Windows（PowerShell）
npm run validate; npm run assets; npm run build

# POSIX（macOS / Linux / Git Bash）
npm run validate && npm run assets && npm run build
```

产物在 `site/`（纯静态、零外链、已在 `.gitignore` 中排除），直接双击 `site/index.html` 即可浏览。

## CI 与 GitHub Pages

`.github/workflows/deploy-atlas.yml` 在 push 到 `main`、PR 或手动触发时运行：拉取 `cyamz/PaintSkills@main` 引擎 → 全量 `npm run validate` → `npm run assets` → `npm run build` → 仅 `main` 自动发布至 GitHub Pages（`https://cyamz.top/PaintSkills-Atlas/`）。

## 贡献指南

1. 在 `skills-ir/<skill-id>/` 下放一份轻量 `skill-ir.json`（推荐在 `meta.domain` 声明所属一级领域，如 `"design"` / `"video"` / `"office"` / `"writing"` / `"decision"` / `"gamedev"` / `"engineering"`；可选附带 `live-case.json`、`snippets.json`、`assets/`）。
2. 本地全量校验与构建通过后再提交 PR：

   ```bash
   npm run validate
   npm run assets
   npm run build
   ```

## License

MIT（样例版权归各自作者所有，目录内 README 未单列时以样例来源声明为准）。
