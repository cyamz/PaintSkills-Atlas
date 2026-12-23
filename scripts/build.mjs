// 用 PaintSkills 引擎的 buildGallery 把 skills-ir/ 与 catalog/ 编译成多领域静态展示画廊 site/。
// 引擎位置：环境变量 PAINTSKILLS_BIN 指向 bin/paintskills.mjs；
// 缺省按同盘相邻目录 ../PaintSkills/bin/paintskills.mjs 解析。
import { join, dirname, resolve as resolvePath } from "node:path";
import { pathToFileURL } from "node:url";
import { existsSync, readFileSync, rmSync } from "node:fs";

const repoRoot = resolvePath(import.meta.dirname, "..");
const binSpec = process.env.PAINTSKILLS_BIN || join(repoRoot, "..", "PaintSkills", "bin", "paintskills.mjs");
const engineRoot = dirname(dirname(resolvePath(binSpec)));
const { buildGallery } = await import(pathToFileURL(join(engineRoot, "src", "gallery.mjs")));

// 一级领域目录：后续接入视频剪辑或工具类 Skill 时，只需在 IR 或目录里声明对应 domain。
const DOMAINS = [
  {
    id: "design",
    label: "设计审美",
    desc: "UI 品味、排版、色彩、品牌、动效、设计系统与界面评审等开源设计技能（已出交互说明书 + 其余目录条目完整收录）",
  },
  {
    id: "video",
    label: "视频剪辑",
    desc: "纯代码视频动画、口播科普、镜头配方与剪辑工作流（持续接入中）",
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
  defaultDomain: "design",
  catalogEntries,
  starsByRepo,
  showFeatured: false,
  sortByStars: true,
  sharedRuntime: true,
});
console.log(
  `[atlas] built static gallery (${res.count} skills: ${res.manualCount} manuals + ${res.catalogCount} catalog) -> ${res.indexPath}`,
);
