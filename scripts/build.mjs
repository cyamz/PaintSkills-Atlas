// 用 PaintSkills 引擎的 buildGallery 把 skills-ir/ 编译成静态展示画廊 site/。
// 引擎位置：环境变量 PAINTSKILLS_BIN 指向 bin/paintskills.mjs；
// 缺省按同盘相邻目录 ../PaintSkills/bin/paintskills.mjs 解析。
import { join, dirname, resolve as resolvePath } from "node:path";
import { pathToFileURL } from "node:url";

const repoRoot = resolvePath(import.meta.dirname, "..");
const binSpec = process.env.PAINTSKILLS_BIN || join(repoRoot, "..", "PaintSkills", "bin", "paintskills.mjs");
const engineRoot = dirname(dirname(resolvePath(binSpec)));
const { buildGallery } = await import(pathToFileURL(join(engineRoot, "src", "gallery.mjs")));

const res = await buildGallery(join(repoRoot, "skills-ir"), join(repoRoot, "site"), { title: "PaintSkills-Atlas" });
console.log(`[atlas] built static gallery (${res.count} skills) -> ${res.indexPath}`);
