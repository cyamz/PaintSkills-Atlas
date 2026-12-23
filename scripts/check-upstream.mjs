// 上游 Skill 变更巡检与 L1/L2/L3 分流脚本（零第三方依赖）。
// 用法：
//   node ./scripts/check-upstream.mjs [--skill <id>] [--deep] [--auto-repair] [--json]
// 分级：
//   current        上游未变动，或单仓其他目录改动但本 Skill 引用 100% 未变
//   L1_shifted     仅行号漂移（0 stale / 0 orphaned），--auto-repair 可自动修行号并前推锚点
//   L2_stale       局部条款改动（变更占比 < 35%），适合用 paintskills patch 局部增量更新
//   L3_major_drift 上游结构重组或大面积变更（>= 35% 或核心文件消失），需重扫重编译
//   non_github     无 GitHub 上游地址（如独立站技能），仅保留本地 fingerprint
import { readdirSync, readFileSync, writeFileSync, existsSync } from "node:fs";
import { createHash } from "node:crypto";
import { execFileSync } from "node:child_process";
import { join, dirname, resolve as resolvePath } from "node:path";
import { pathToFileURL } from "node:url";

const repoRoot = resolvePath(import.meta.dirname, "..");
const skillsRoot = join(repoRoot, "skills-ir");
const binSpec = process.env.PAINTSKILLS_BIN || join(repoRoot, "..", "PaintSkills", "bin", "paintskills.mjs");
const engineRoot = dirname(dirname(resolvePath(binSpec)));
const { computeSliceHash } = await import(pathToFileURL(join(engineRoot, "src", "diff-stale.mjs")));
const { validateSkillIr } = await import(pathToFileURL(join(engineRoot, "src", "validator.mjs")));

const args = process.argv.slice(2);
const optJson = args.includes("--json");
const optDeep = args.includes("--deep");
const optRepair = args.includes("--auto-repair");
const skillFlagIdx = args.indexOf("--skill");
const filterSkill = skillFlagIdx >= 0 ? args[skillFlagIdx + 1] : null;

function resolveToken() {
  if (process.env.GITHUB_TOKEN) return process.env.GITHUB_TOKEN.trim();
  if (process.env.GH_TOKEN) return process.env.GH_TOKEN.trim();
  try {
    return execFileSync("gh", ["auth", "token"], { encoding: "utf-8", stdio: ["ignore", "pipe", "ignore"] }).trim();
  } catch {
    return "";
  }
}

const token = resolveToken();
const apiHeaders = {
  Accept: "application/vnd.github+json",
  "User-Agent": "PaintSkills-Atlas-Upstream-Check",
  ...(token ? { Authorization: `Bearer ${token}` } : {}),
};
const rawHeaders = {
  "User-Agent": "PaintSkills-Atlas-Upstream-Check",
  ...(token ? { Authorization: `Bearer ${token}` } : {}),
};

function parseRepo(gh) {
  const m = String(gh || "").match(/github\.com\/([^/?#]+\/[^/?#]+)/i);
  return m ? m[1].replace(/\.git$/i, "") : null;
}

function collectRefs(ir) {
  const refs = [];
  for (const n of ir.flow?.nodes || []) if (n?.source_ref?.file) refs.push(n.source_ref);
  for (const g of ir.catalog || []) for (const it of g.items || []) if (it?.source_ref?.file) refs.push(it.source_ref);
  for (const p of ir.presets?.items || []) if (p?.source_ref?.file) refs.push(p.source_ref);
  return refs;
}

function findShiftedWindow(fileText, startHint, spanLen, wantedHash) {
  const lines = String(fileText || "").replace(/^\uFEFF/, "").split(/\r?\n/);
  if (spanLen < 1 || spanLen > lines.length) return null;
  const wanted = wantedHash.toLowerCase();
  const maxStart = lines.length - spanLen + 1;
  const lo = Math.max(1, startHint - 250);
  const hi = Math.min(maxStart, startHint + 250);
  for (let start = lo; start <= hi; start++) {
    const end = start + spanLen - 1;
    const h = computeSliceHash(fileText, start, end);
    if (h && (h.toLowerCase().startsWith(wanted) || wanted.startsWith(h.toLowerCase()))) return [start, end];
  }
  return null;
}

const headCache = new Map();
async function getRepoHead(repo) {
  const key = repo.toLowerCase();
  if (headCache.has(key)) return headCache.get(key);
  try {
    const r = await fetch(`https://api.github.com/repos/${repo}`, { headers: apiHeaders });
    if (!r.ok) {
      const err = { error: `HTTP ${r.status}` };
      headCache.set(key, err);
      return err;
    }
    const meta = await r.json();
    const branch = meta.default_branch || "main";
    const c = await fetch(`https://api.github.com/repos/${repo}/commits/${encodeURIComponent(branch)}`, { headers: apiHeaders });
    const commit = c.ok ? await c.json() : {};
    const info = {
      branch,
      sha: commit.sha || null,
      date: (commit.commit?.committer?.date || "").slice(0, 10),
    };
    headCache.set(key, info);
    return info;
  } catch (e) {
    const err = { error: String(e.message || e) };
    headCache.set(key, err);
    return err;
  }
}

async function fetchRaw(repo, sha, relPath) {
  const url = `https://raw.githubusercontent.com/${repo}/${sha}/${relPath}`;
  const r = await fetch(url, { headers: rawHeaders });
  return r.ok ? await r.text() : null;
}

const ids = readdirSync(skillsRoot)
  .filter((d) => (!filterSkill || d === filterSkill) && existsSync(join(skillsRoot, d, "skill-ir.json")))
  .sort();

// Pre-warm all unique repo HEADs concurrently so 20+ repos finish in ~2s
const allIrs = ids.map((id) => {
  const irPath = join(skillsRoot, id, "skill-ir.json");
  return { id, irPath, ir: JSON.parse(readFileSync(irPath, "utf-8")) };
});
const uniqueRepos = [...new Set(allIrs.map((x) => parseRepo(x.ir.meta?.gh)).filter(Boolean))];
await Promise.all(uniqueRepos.map((r) => getRepoHead(r)));

const report = [];
for (const { id, irPath, ir } of allIrs) {
  const meta = ir.meta || {};
  const repo = parseRepo(meta.gh);
  const upPath = meta.upstream_path || "";
  const anchored = meta.upstream_commit || null;

  if (!repo) {
    report.push({ id, status: "non_github", repo: null, anchored, head: null, note: meta.url || meta.slug || "" });
    continue;
  }

  const head = await getRepoHead(repo);
  if (head.error || !head.sha) {
    report.push({ id, status: "unreachable", repo, anchored, head: null, note: head.error || "no sha" });
    continue;
  }

  if (!optDeep && anchored && anchored === head.sha) {
    report.push({ id, status: "current", repo, anchored: anchored.slice(0, 10), head: head.sha.slice(0, 10), headDate: head.date });
    continue;
  }

  const refs = collectRefs(ir);
  const uniqueFiles = [...new Set(refs.map((r) => r.file))];
  const texts = new Map();
  await Promise.all(uniqueFiles.map(async (rel) => {
    const clean = rel.replace(/^\/+/, "");
    const full = upPath ? `${upPath}/${clean}` : clean;
    let txt = await fetchRaw(repo, head.sha, full);
    if (txt === null && clean.startsWith("skills/")) txt = await fetchRaw(repo, head.sha, clean);
    texts.set(rel, txt);
  }));

  let unchanged = 0, shifted = 0, stale = 0, orphaned = 0, unhashed = 0;
  const patchedIr = optRepair ? structuredClone(ir) : null;
  const patchRefs = patchedIr ? collectRefs(patchedIr) : null;

  refs.forEach((ref, idx) => {
    const txt = texts.get(ref.file);
    if (txt === null) { orphaned++; return; }
    if (!Array.isArray(ref.lines) || ref.lines.length !== 2) { stale++; return; }
    const [start, end] = ref.lines;
    const actual = computeSliceHash(txt, start, end);
    const declared = typeof ref.hash === "string" && ref.hash.trim() ? ref.hash.trim() : null;
    if (!declared) {
      if (!actual) orphaned++;
      else { unhashed++; if (patchRefs) patchRefs[idx].hash = actual; }
      return;
    }
    if (actual && (actual.toLowerCase().startsWith(declared.toLowerCase()) || declared.toLowerCase().startsWith(actual.toLowerCase()))) {
      unchanged++;
      return;
    }
    const moved = findShiftedWindow(txt, start, end - start + 1, declared);
    if (moved) {
      shifted++;
      if (patchRefs) {
        patchRefs[idx].lines = moved;
        patchRefs[idx].hash = computeSliceHash(txt, moved[0], moved[1]);
      }
      return;
    }
    if (!actual) orphaned++;
    else stale++;
  });

  const total = refs.length || 1;
  const badRatio = (stale + orphaned) / total;
  let status = "current";
  if (stale === 0 && orphaned === 0 && shifted > 0) status = "L1_shifted";
  else if (stale > 0 || orphaned > 0) status = badRatio >= 0.35 || texts.get("SKILL.md") === null ? "L3_major_drift" : "L2_stale";

  let repaired = false;
  if (optRepair && patchedIr && (status === "current" || status === "L1_shifted")) {
    const fpParts = [];
    for (const [rel, txt] of [...texts.entries()].sort((a, b) => a[0].localeCompare(b[0]))) {
      if (txt === null) continue;
      const h = createHash("sha256").update(txt.replace(/\r\n/g, "\n"), "utf-8").digest("hex").slice(0, 12);
      fpParts.push(`${rel}:${h}`);
    }
    patchedIr.meta.upstream_commit = head.sha;
    if (fpParts.length) {
      patchedIr.meta.source_fingerprint = `sha256:${createHash("sha256").update(fpParts.join("\n"), "utf-8").digest("hex").slice(0, 12)}`;
    }
    const check = validateSkillIr(patchedIr);
    if (check.ok) {
      writeFileSync(irPath, JSON.stringify(patchedIr, null, 2) + "\n", "utf-8");
      repaired = true;
    }
  }

  report.push({
    id,
    status,
    repo,
    anchored: anchored ? anchored.slice(0, 16) : null,
    head: head.sha.slice(0, 10),
    headDate: head.date,
    counts: { total: refs.length, unchanged, shifted, stale, orphaned, unhashed },
    ...(repaired ? { repaired: true } : {}),
  });
}

const byStatus = {};
for (const r of report) byStatus[r.status] = (byStatus[r.status] || 0) + 1;

if (optJson) {
  console.log(JSON.stringify({ checkedAt: new Date().toISOString(), summary: byStatus, skills: report }, null, 2));
} else {
  console.log(`[check-upstream] checked ${report.length} skills:`, JSON.stringify(byStatus));
  for (const r of report) {
    const c = r.counts ? ` (ok=${r.counts.unchanged} shift=${r.counts.shifted} stale=${r.counts.stale} orphan=${r.counts.orphaned})` : "";
    console.log(`  [${r.status.padEnd(14)}] ${r.id} | ${r.repo || "local"} @ ${r.head || "-"}${c}${r.repaired ? " [AUTO-REPAIRED]" : ""}`);
  }
}
