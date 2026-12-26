// 用 PaintSkills 引擎的 buildGallery 把 skills-ir/ 与 catalog/ 编译成三层分类静态展示画廊 site/。
// 引擎位置：环境变量 PAINTSKILLS_BIN 指向 bin/paintskills.mjs；
// 缺省按同盘相邻目录 ../PaintSkills/bin/paintskills.mjs 解析。
import { join, dirname, resolve as resolvePath } from "node:path";
import { pathToFileURL } from "node:url";
import { existsSync, readFileSync, rmSync } from "node:fs";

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
    desc: "覆盖代码视频与多画风整合包、产品片与实拍精剪、分镜脚本与运镜词典、音效配乐与字幕对齐（含 F:\\ai_videos 精选开源实跑包）",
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
    id: "video_all",
    domain: "video",
    label: "视频制作与后期全链路",
    categories: ["video_code", "video_promo", "video_storyboard", "video_audio"],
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
const catalogEntries = existsSync(catalogPath) ? JSON.parse(readFileSync(catalogPath, "utf-8")) : [];
const starsByRepo = existsSync(starsPath) ? JSON.parse(readFileSync(starsPath, "utf-8")) : null;

// 按任务场景快选（一键切入对应领域与分类）
const SCENARIOS = [
  { id: "sc-promo", label: "做产品宣传片 / 实拍精剪", domain: "video", cat: "video_promo", desc: "软件宣传片、网页捕获成片、实拍录屏去废话与 FFmpeg 剪辑" },
  { id: "sc-codevid", label: "口播 / 长文转动画短片", domain: "video", cat: "video_code", desc: "多画风代码动画、Remotion / Hyperframes / 手绘与财经解说" },
  { id: "sc-story", label: "写分镜 / 查运镜词典", domain: "video", cat: "video_storyboard", desc: "短剧连戏分镜、AV 脚本与 264 项运镜动效可视词典" },
  { id: "sc-audio", label: "配乐 / 音效 / 语义字幕", domain: "video", cat: "video_audio", desc: "电影声音设计、拟音层叠、配乐测拍与语音断句字幕" },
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
  catalogEntries,
  starsByRepo,
  showFeatured: false,
  sortByStars: true,
  sharedRuntime: true,
});
console.log(
  `[atlas] built static gallery (${res.count} visible skills: ${res.manualCount} manuals + ${res.catalogCount} catalog; ${res.nestedCount || 0} nested variant subpages) -> ${res.indexPath}`,
);
