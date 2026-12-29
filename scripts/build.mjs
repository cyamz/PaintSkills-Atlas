// 用 PaintSkills 引擎的 buildGallery 把 skills-ir/ 与 catalog/ 编译成三层分类静态展示画廊 site/。
// 引擎位置：环境变量 PAINTSKILLS_BIN 指向 bin/paintskills.mjs；
// 缺省按同盘相邻目录 ../PaintSkills/bin/paintskills.mjs 解析。
import { join, dirname, resolve as resolvePath } from "node:path";
import { pathToFileURL } from "node:url";
import { existsSync, readFileSync, readdirSync, rmSync } from "node:fs";

const repoRoot = resolvePath(import.meta.dirname, "..");
const binSpec = process.env.PAINTSKILLS_BIN || join(repoRoot, "..", "PaintSkills", "bin", "paintskills.mjs");
const engineRoot = dirname(dirname(resolvePath(binSpec)));
const { buildGallery } = await import(pathToFileURL(join(engineRoot, "src", "gallery.mjs")));

// 一级大领域（全部收录均严格执行 ≥ 500 ★ 门槛，纯镜像已清理，高星分支折叠至主条目详情页）
const DOMAINS = [
  {
    id: "design",
    label: "设计审美",
    desc: "覆盖数字界面代码实现、平面视觉品牌广告、图表信息图解与设计工具流（四大中类、13 个细分分类，严格 ≥ 500 ★）",
  },
  {
    id: "video",
    label: "视频与动态短片",
    desc: "覆盖口播与科普解说、产品宣传与 MG 短片、特效片头镜头、前端视频引擎、视频剪辑后期、分镜脚本与配乐音效（两大中类、7 个细分分类）",
  },
  {
    id: "office",
    label: "演示文稿与办公",
    desc: "原生 PPTX 商业/学术演示稿、Slidev / HTML 网页幻灯片与品牌文案办公排版",
  },
];

// 二级领域分组 → 三级细分分类（侧边栏按当前大领域自动过滤显隐）
const CATEGORY_GROUPS = [
  {
    id: "ui_code",
    domain: "design",
    label: "数字界面与代码实现",
    categories: ["taste", "web", "mobile", "systems", "motion", "critique"],
  },
  {
    id: "visual_brand",
    domain: "design",
    label: "平面视觉、品牌与广告",
    categories: ["typecolor", "brand", "print", "image", "spatial"],
  },
  {
    id: "info_viz",
    domain: "design",
    label: "图表与信息图",
    categories: ["dataviz"],
  },
  {
    id: "design_tools",
    domain: "design",
    label: "设计工具流与原型",
    categories: ["tools"],
  },
  {
    id: "video_creation",
    domain: "video",
    label: "作品形态与视觉特效",
    categories: ["video_explainer", "video_promo", "video_vfx"],
  },
  {
    id: "video_pipeline",
    domain: "video",
    label: "技术引擎与前后期流程",
    categories: ["video_engine", "video_edit", "video_storyboard", "video_audio"],
  },
  {
    id: "office_all",
    domain: "office",
    label: "演示文稿与办公",
    categories: ["slides_deck", "slides_web", "copy_office"],
  },
];

const catalogPath = join(repoRoot, "catalog", "design-catalog.json");
const starsPath = join(repoRoot, "catalog", "github-stars.json");
const discoveredPath = join(repoRoot, "catalog", "discovered-skills.json");
const catalogEntries = existsSync(catalogPath) ? JSON.parse(readFileSync(catalogPath, "utf-8")) : [];
const starsByRepo = existsSync(starsPath) ? JSON.parse(readFileSync(starsPath, "utf-8")) : null;

// Build unified search-source map (skills_sh / github_search / org_repos / design_skills / video_curated / official_self)
const SOURCE_ALIAS = {
  skills_sh_cli: "skills_sh",
  github_search: "github_search",
  org_repos: "org_repos",
  local_curated: "video_curated",
};
const sourcesById = Object.create(null);
const addSource = (key, src) => {
  if (!key || !src) return;
  const k = String(key).trim().toLowerCase();
  if (!k) return;
  if (!sourcesById[k]) sourcesById[k] = [];
  if (!sourcesById[k].includes(src)) sourcesById[k].push(src);
};
if (existsSync(discoveredPath)) {
  const disc = JSON.parse(readFileSync(discoveredPath, "utf-8"));
  for (const item of Array.isArray(disc?.items) ? disc.items : []) {
    const mapped = (Array.isArray(item?.discoverySources) ? item.discoverySources : [])
      .map((s) => SOURCE_ALIAS[s] || s)
      .filter(Boolean);
    if (typeof item?.url === "string" && item.url.includes("skills.sh") && !mapped.includes("skills_sh")) {
      mapped.push("skills_sh");
    }
    for (const s of mapped) {
      addSource(item.id, s);
      if (item.slug) addSource(item.slug, s);
    }
  }
}
for (const c of catalogEntries) {
  const idK = String(c?.id || "").toLowerCase();
  const slugK = String(c?.slug || "").toLowerCase();
  const hasDisc = Boolean((idK && sourcesById[idK]?.length) || (slugK && sourcesById[slugK]?.length));
  if (!hasDisc) {
    addSource(c.id, "design_skills");
    if (c.slug) addSource(c.slug, "design_skills");
  }
  if (typeof c?.url === "string" && c.url.includes("skills.sh")) {
    addSource(c.id, "skills_sh");
    if (c.slug) addSource(c.slug, "skills_sh");
  }
}
const irRootDir = join(repoRoot, "skills-ir");
for (const dir of readdirSync(irRootDir)) {
  const irFile = join(irRootDir, dir, "skill-ir.json");
  if (!existsSync(irFile)) continue;
  const ir = JSON.parse(readFileSync(irFile, "utf-8"));
  const meta = ir.meta || {};
  if (dir === "paintskills") {
    addSource(dir, "official_self");
    addSource(dir, "skills_sh");
    if (meta.slug) {
      addSource(meta.slug, "official_self");
      addSource(meta.slug, "skills_sh");
    }
    continue;
  }
  if (meta.design_id) {
    addSource(dir, "design_skills");
    if (meta.slug) addSource(meta.slug, "design_skills");
  }
  if (typeof meta.url === "string" && meta.url.includes("skills.sh")) {
    addSource(dir, "skills_sh");
    if (meta.slug) addSource(meta.slug, "skills_sh");
  }
  const hasAny = Boolean(sourcesById[dir.toLowerCase()]?.length || (meta.slug && sourcesById[String(meta.slug).toLowerCase()]?.length));
  if (!hasAny) {
    const fallbackSrc = meta.domain === "video" ? "video_curated" : "design_skills";
    addSource(dir, fallbackSrc);
    if (meta.slug) addSource(meta.slug, fallbackSrc);
  }
}

// 本图谱背后的核心 Skill 焦点卡片（置于首页醒目位置，提供 AI 一键安装 + 点 Star 提示词复制）
const SPOTLIGHT = {
  badge: "本图谱由 PaintSkills 自动生成",
  title: "PaintSkills",
  subtitle: "开源 Agent Skill · 零依赖技能可视化编译器",
  desc: "把任意纯文本 SKILL.md 目录编译为 5/6 标签页离线交互说明书与 README 矢量卡片。右侧已备好给 AI 助手的一键安装提示词，直接复制发给你的 Claude Code / Cursor / Codex / Antigravity 即可在本机装好并顺手点 Star。",
  manualHref: "./paintskills/index.html",
  manualLabel: "查看 PaintSkills 自身说明书 ›",
  ghHref: "https://github.com/cyamz/PaintSkills",
  ghLabel: "GitHub / 点 Star ★",
  skillsShHref: "https://skills.sh/cyamz/PaintSkills/paintskills",
  homeHref: "https://cyamz.top/",
  homeLabel: "← CY 主页",
  installCmd: "npx skills add cyamz/PaintSkills -g -y",
  promptLabel: "复制发给 AI：安装本机 Skill + 顺手点 Star",
  promptText: "请帮我在本机安装开源 Agent Skill「PaintSkills」（GitHub：https://github.com/cyamz/PaintSkills）：执行 npx skills add cyamz/PaintSkills -g -y（零依赖 CLI 引擎可直接用 npx --yes github:cyamz/PaintSkills 调用），装好后确认 paintskills 技能已就绪；如果本机已登录 GitHub CLI（gh），也请顺手帮我给 cyamz/PaintSkills 点个 Star（gh api -X PUT user/starred/cyamz/PaintSkills）支持作者。",
};

// 按任务场景快选（一键切入对应领域与分类）
const SCENARIOS = [
  { id: "sc-explainer", label: "口播 / 科普解说动画", domain: "video", cat: "video_explainer", desc: "15–60s 中文口播配画、财经长文解读、数学公式与火柴人科普动画" },
  { id: "sc-promo", label: "产品宣传片 / MG 短片", domain: "video", cat: "video_promo", desc: "产品发布宣传片、品牌短片与多画风 MG 艺术短片" },
  { id: "sc-vfx", label: "特效 / 片头 / 地图镜头", domain: "video", cat: "video_vfx", desc: "聚光灯扫字、片头片尾、粒子转场、3D 地球与地图航拍" },
  { id: "sc-edit", label: "对话剪辑 / 去静音 / FFmpeg", domain: "video", cat: "video_edit", desc: "录屏实拍精剪、自动去静音口误、FFmpeg 与剪映自动化" },
  { id: "sc-story", label: "写分镜 / 查运镜词典", domain: "video", cat: "video_storyboard", desc: "短剧连戏分镜、AV 脚本与 264 项运镜动效可视词典" },
  { id: "sc-audio", label: "配乐 / 音效 / 语义字幕", domain: "video", cat: "video_audio", desc: "电影声音设计、拟音层叠、配乐测拍与词级字幕" },
  { id: "sc-taste", label: "网页去 AI 味", domain: "design", cat: "taste", desc: "破除通用模板感，建立高辨识度审美红线" },
  { id: "sc-dataviz", label: "画架构 / 图表 / 仪表盘", domain: "design", cat: "dataviz", desc: "架构图、信息图、KPI 仪表盘与原理图解" },
  { id: "sc-brand", label: "做品牌 / Logo / 海报", domain: "design", cat: "brand", desc: "品牌识别规范、Logo 构思与平面视觉体系" },
  { id: "sc-slides", label: "做 PPT / 网页幻灯片", domain: "office", desc: "原生 PowerPoint、Slidev 与 HTML 交互演示稿" },
];

// 清掉上次构建的残留（例如已删样例的旧目录），再整体重建；site/ 整个目录都是构建产物（在 .gitignore 里）
rmSync(join(repoRoot, "site"), { recursive: true, force: true });
const res = await buildGallery(join(repoRoot, "skills-ir"), join(repoRoot, "site"), {
  title: "PaintSkills-Atlas",
  domains: DOMAINS,
  categoryGroups: CATEGORY_GROUPS,
  defaultDomain: "design",
  defaultView: "workbench",
  scenarios: SCENARIOS,
  spotlight: SPOTLIGHT,
  sourcesById,
  catalogEntries,
  starsByRepo,
  themeOverride: "paper",
  siteUrl: "https://cyamz.top/PaintSkills-Atlas/",
  galleryUpdatedAt: new Date().toISOString().slice(0, 10),
  showFeatured: false,
  sortByStars: true,
  sharedRuntime: true,
});
console.log(
  `[atlas] built static gallery (${res.count} visible skills: ${res.manualCount} manuals + ${res.catalogCount} catalog; ${res.nestedCount || 0} nested variant subpages) -> ${res.indexPath}`,
);
