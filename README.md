# PaintSkills-Atlas

PaintSkills 的多领域开源 Agent Skills 综合说明书图鉴：**在线画廊 → [cyamz.top/PaintSkills-Atlas](https://cyamz.top/PaintSkills-Atlas/)**。

本仓 `skills-ir/` 收录各领域技能的轻量 IR（`skill-ir.json` 与可选的 `live-case.json` / `snippets.json` / `assets/`），使用零依赖的 [PaintSkills](https://github.com/cyamz/PaintSkills) 引擎自动校验并编译为纯离线的多领域展示画廊（支持一级领域切换、细分分类导航、紧凑列表 / 摘要卡片 / 对比速查表三视图与多维排序）。

## 领域与目录现状

- **设计审美（`domain: "design"`）**：完整收录 464 个设计技能——其中 **33 个已生成 PaintSkills 交互说明书**（30 个 v1.1 完整说明书 + 3 个冻结的 v1.0 历史基线 `brand-discovery`、`logo-designer`、`ui-typography`），以及 **431 个尚未绘制说明书的目录条目**（存放在 `catalog/design-catalog.json`，附真实 GitHub Stars、一键复制安装命令与仓库外链，后续可逐个升级为交互说明书）。
- **视频剪辑（`domain: "video"`）**：已预留一级领域入口，后续接入视频剪辑与动效类 Skill 说明书（大体积本地 MP4 样片与音效试听台保留在本地工作台，本仓只收轻量 IR 与精简预览素材）。
- **GitHub Stars 缓存**：`catalog/github-stars.json` 记录各仓库实时 Star 数，供画廊列表/卡片/速查表展示、按 Star 阈值筛选与多维排序；离线与 GitHub Actions 构建均直接读取缓存，无需外网请求。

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

1. 在 `skills-ir/<skill-id>/` 下放一份轻量 `skill-ir.json`（推荐在 `meta.domain` 声明所属一级领域，如 `"design"` / `"video"` / `"tools"`；可选附带 `live-case.json`、`snippets.json`、`assets/`）。
2. 本地全量校验与构建通过后再提交 PR：

   ```bash
   npm run validate
   npm run assets
   npm run build
   ```

## License

MIT（样例版权归各自作者所有，目录内 README 未单列时以样例来源声明为准）。
