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
    desc: "Remotion / Hyperframes 纯代码动画短片、宣传片分镜与品牌动态片头片尾",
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
    label: "视频与动态短片",
    categories: ["video_code", "video_promo"],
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

// 清掉上次构建的残留（例如已删样例的旧目录），再整体重建；site/ 整个目录都是构建产物（在 .gitignore 里）
rmSync(join(repoRoot, "site"), { recursive: true, force: true });
const res = await buildGallery(join(repoRoot, "skills-ir"), join(repoRoot, "site"), {
  title: "PaintSkills-Atlas",
  domains: DOMAINS,
  categoryGroups: CATEGORY_GROUPS,
  defaultDomain: "design",
  catalogEntries,
  starsByRepo,
  showFeatured: false,
  sortByStars: true,
  sharedRuntime: true,
});
console.log(
  `[atlas] built static gallery (${res.count} visible skills: ${res.manualCount} manuals + ${res.catalogCount} catalog; ${res.nestedCount || 0} nested variant subpages) -> ${res.indexPath}`,
);
