# PaintSkills-Atlas

PaintSkills 的第三方技能样例与展示画廊：`skills-ir/` 收录各技能的轻量 IR（`skill-ir.json` 与可选的 `live-case.json` / `snippets.json` / `assets/`），用 [PaintSkills](https://github.com/cyamz/PaintSkills) 引擎一键校验并编译成纯离线的 GitHub Pages 画廊。

## 目录现状

`skills-ir/` 下现有 33 个样例：3 个 v1.0 样例（`brand-discovery`、`logo-designer`、`ui-typography`）是**冻结的旧基线**，原样保留、不再修改；30 个 v1.1 样例——`high-end-visual-design`、`frontend-design` 是四类原型样板演练的产出，其余 28 个是 W5 迁移产出（目录名 = design 站的规范 id）。原来另有 4 个 v1.0 样例（`design-taste-frontend`、`impeccable`、`ui-taste`、`web-design-guidelines`）已被各自的 v1.1 版本取代（`leonxlnx-taste-skill-design-taste-frontend`、`pbakaus-impeccable-impeccable`、`uizze-sh-ui-taste`、`vercel-labs-agent-skills-web-design-guidelines`）。

## 本地构建

引擎来自环境变量 `PAINTSKILLS_BIN`（指向 `bin/paintskills.mjs`）；未设置时按相邻目录 `../PaintSkills/bin/paintskills.mjs` 解析。

```bash
# Windows（PowerShell / Git Bash）
$env:PAINTSKILLS_BIN = "E:\my\PaintSkills\bin\paintskills.mjs"; npm run validate; npm run build   # PowerShell
PAINTSKILLS_BIN=E:/my/PaintSkills/bin/paintskills.mjs npm run validate && PAINTSKILLS_BIN=E:/my/PaintSkills/bin/paintskills.mjs npm run build   # Git Bash

# POSIX（macOS / Linux）
PAINTSKILLS_BIN=../PaintSkills/bin/paintskills.mjs npm run validate && PAINTSKILLS_BIN=../PaintSkills/bin/paintskills.mjs npm run build
```

产物在 `site/`（纯静态、零外链），直接双击 `site/index.html` 即可浏览。

新增或改动样例后再跑 `npm run assets`（核对每个样例的实战包引用的文件都在样例目录里）。

## CI

`.github/workflows/deploy-atlas.yml` 在 push 到 `main` 与 pull_request 时运行：安装 `paintskills@^1.1` → 全量 `validate` → `build` → 仅 `main` 发布 GitHub Pages。**这个 workflow 要等 `paintskills` v1.1 正式发布到 npm 之后才会跑通**；在那之前请在本地用 `PAINTSKILLS_BIN` 指向本机引擎。另外本仓目前只在本地、没有配置远程，所以这个 workflow 还没有运行过——配置远程并推送之后才会触发。

## 贡献指南

1. 在 `skills-ir/<your-design-id>/` 下放一份轻量 `skill-ir.json`（可选附带 `live-case.json`、`snippets.json`、`assets/`）。
2. 用 `paintskills validate` 自测到 **0 error** 再提 PR：

   ```bash
   npx paintskills validate ./skills-ir/<your-design-id>/skill-ir.json
   npx paintskills build ./skills-ir/<your-design-id>/skill-ir.json   # 本地打开编译页核对五个标签页
   ```

3. CI 会全量重校验并自动发布画廊；v1.0 形状的 IR 目前只报升级警告、不拦截，但新投稿建议直接按 v1.1 契约写（见 PaintSkills 仓的 `schemas/` 与 `skill/references/ir-fields.md`）。

## License

MIT（样例版权归各自作者所有，目录内 README 未单列时以样例来源声明为准）。
