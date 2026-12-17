// 逐目录校验 skills-ir/ 下的每个技能样例（引擎没有 validate-batch 子命令时的等价脚本）。
// 校验口径与 buildGallery 一致：目录里有 live-case.json 就带着一起过 validateSkillIr。
// 任一样例出现 error 即非零退出。
import { readdirSync, readFileSync, existsSync, statSync } from "node:fs";
import { join, dirname, resolve as resolvePath } from "node:path";
import { pathToFileURL } from "node:url";

const repoRoot = resolvePath(import.meta.dirname, "..");
const skillsRoot = join(repoRoot, "skills-ir");

// 引擎位置：环境变量 PAINTSKILLS_BIN 指向 bin/paintskills.mjs；
// 缺省按同盘相邻目录 ../PaintSkills/bin/paintskills.mjs 解析。
const binSpec = process.env.PAINTSKILLS_BIN || join(repoRoot, "..", "PaintSkills", "bin", "paintskills.mjs");
const engineRoot = dirname(dirname(resolvePath(binSpec)));
const { validateSkillIr } = await import(pathToFileURL(join(engineRoot, "src", "validator.mjs")));

const ids = readdirSync(skillsRoot).filter((name) => statSync(join(skillsRoot, name)).isDirectory()).sort();
let failed = 0;
for (const id of ids) {
  const irPath = join(skillsRoot, id, "skill-ir.json");
  if (!existsSync(irPath)) {
    console.error(`[validate-all] ${id}: no skill-ir.json, skipped`);
    continue;
  }
  const ir = JSON.parse(readFileSync(irPath, "utf-8"));
  const casePath = join(skillsRoot, id, "live-case.json");
  const liveCase = existsSync(casePath) ? JSON.parse(readFileSync(casePath, "utf-8")) : null;
  const res = validateSkillIr(ir, liveCase ? { liveCase } : {});
  const warnings = res.warnings.length;
  if (res.errors.length > 0) {
    failed += 1;
    console.error(`[validate-all] ${id}: FAILED (0 passed, ${res.errors.length} errors)`);
    for (const e of res.errors) console.error(`  [${e.gate}] ${e.path}: ${e.message}`);
  } else {
    console.log(`[validate-all] ${id}: PASSED (0 errors, ${warnings} warnings)`);
  }
}
if (failed > 0) {
  console.error(`[validate-all] ${failed} of ${ids.length} skills failed`);
  process.exit(1);
}
console.log(`[validate-all] all ${ids.length} skills passed`);
