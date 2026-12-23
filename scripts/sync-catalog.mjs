// Read-only sync from ../design-skills/data/skills.js + GitHub GraphQL Star counts.
// NEVER writes to design-skills. Outputs:
//   1. Updates meta.name / meta.slug / meta.gh / meta.url / meta.install on v1.1 skills in skills-ir/
//      to canonical original skill names (leaves frozen v1.0 baselines untouched).
//   2. Writes catalog/design-catalog.json with all non-IR design skills (hasManual: false entries).
//   3. Writes catalog/github-stars.json with live GitHub stargazerCount for all unique owner/repo pairs.
import { readFileSync, writeFileSync, readdirSync, existsSync, mkdirSync } from "node:fs";
import { join, resolve } from "node:path";
import { spawnSync } from "node:child_process";

const repoRoot = resolve(import.meta.dirname, "..");
const designSkillsJs = resolve(process.env.DESIGN_SKILLS_JS || join(repoRoot, "..", "design-skills", "data", "skills.js"));
const irRoot = join(repoRoot, "skills-ir");
const catalogDir = join(repoRoot, "catalog");

function repoKeyFromGh(gh) {
  if (typeof gh !== "string") return "";
  const m = gh.trim().match(/github\.com\/([^/?#]+\/[^/?#]+)/i);
  if (!m) return "";
  return m[1].replace(/\.git$/i, "");
}

function loadDesignSkills(filePath) {
  const code = readFileSync(filePath, "utf-8");
  const win = {};
  new Function("window", code)(win);
  if (!win.ATLAS_DATA || !Array.isArray(win.ATLAS_DATA.groups)) {
    throw new Error(`Invalid ATLAS_DATA in ${filePath}`);
  }
  const byId = new Map();
  const all = [];
  for (const g of win.ATLAS_DATA.groups) {
    for (const s of g.skills || []) {
      const rec = { ...s, group: s.group || g.id };
      byId.set(rec.id, rec);
      all.push(rec);
    }
  }
  return { byId, all, snapshotDate: win.ATLAS_DATA.meta?.snapshotDate || null };
}

function syncCanonicalIrNames(byId) {
  const irIds = new Set();
  const irSlugs = new Set();
  const repoSet = new Map(); // lower -> original owner/repo
  let updated = 0;
  let skippedV10 = 0;

  for (const dir of readdirSync(irRoot).sort()) {
    const irPath = join(irRoot, dir, "skill-ir.json");
    if (!existsSync(irPath)) continue;
    const ir = JSON.parse(readFileSync(irPath, "utf-8"));
    const meta = ir.meta || {};
    const lookupKey = meta.design_id || meta.id || dir;

    irIds.add(dir.toLowerCase());
    if (meta.id) irIds.add(String(meta.id).toLowerCase());
    if (meta.design_id) irIds.add(String(meta.design_id).toLowerCase());

    if (ir.schema_version !== "1.1") {
      skippedV10++;
      if (meta.slug) irSlugs.add(String(meta.slug).toLowerCase());
      const rk = repoKeyFromGh(meta.gh);
      if (rk) repoSet.set(rk.toLowerCase(), rk);
      continue;
    }

    const src = byId.get(lookupKey) || byId.get(dir);
    let dirty = false;
    if (src) {
      if (src.name && meta.name !== src.name) {
        meta.name = src.name;
        dirty = true;
      }
      if (src.slug && meta.slug !== src.slug) {
        meta.slug = src.slug;
        dirty = true;
      }
      if (src.gh && !meta.gh) {
        meta.gh = src.gh;
        dirty = true;
      }
      if (src.url && !meta.url) {
        meta.url = src.url;
        dirty = true;
      }
      if (src.install && !meta.install) {
        meta.install = src.install;
        dirty = true;
      }
      if (typeof src.installs === "number" && meta.installs == null) {
        meta.installs = src.installs;
        dirty = true;
      }
      if (src.installsText && !meta.installs_text) {
        meta.installs_text = src.installsText;
        dirty = true;
      }
      irIds.add(src.id.toLowerCase());
    }

    if (meta.slug) irSlugs.add(String(meta.slug).toLowerCase());
    const rk = repoKeyFromGh(meta.gh);
    if (rk) repoSet.set(rk.toLowerCase(), rk);

    if (dirty) {
      ir.meta = meta;
      writeFileSync(irPath, JSON.stringify(ir, null, 2) + "\n", "utf-8");
      updated++;
    }
  }

  console.log(`[sync] canonical names synced on ${updated} v1.1 IRs (skipped ${skippedV10} frozen v1.0 baselines).`);
  return { irIds, irSlugs, repoSet };
}

function buildDesignCatalog(all, irIds, irSlugs, repoSet, snapshotDate) {
  const catalog = [];
  for (const s of all) {
    const idLow = String(s.id || "").toLowerCase();
    const slugLow = String(s.slug || "").toLowerCase();
    if (irIds.has(idLow) || (slugLow && irSlugs.has(slugLow))) continue;
    const rk = repoKeyFromGh(s.gh);
    if (rk) repoSet.set(rk.toLowerCase(), rk);
    catalog.push({
      id: s.id,
      name: s.name || s.id,
      slug: s.slug || s.id,
      domain: "design",
      category: s.group || null,
      tier: s.tier || null,
      installs: typeof s.installs === "number" && Number.isFinite(s.installs) ? s.installs : null,
      installsText: s.installsText || null,
      summary: s.summary || null,
      tags: Array.isArray(s.tags) ? s.tags : [],
      url: s.url || null,
      gh: s.gh || null,
      install: s.install || null,
      snapshotDate,
    });
  }
  return catalog;
}

function fetchStarsViaGraphQL(repoEntries) {
  const stars = Object.create(null);
  const batchSize = 45;
  let missing = 0;
  for (let i = 0; i < repoEntries.length; i += batchSize) {
    const chunk = repoEntries.slice(i, i + batchSize);
    const fields = chunk.map(([, full], idx) => {
      const [owner, name] = full.split("/");
      return `r${idx}: repository(owner: ${JSON.stringify(owner)}, name: ${JSON.stringify(name)}) { stargazerCount }`;
    });
    const query = `query {\n${fields.join("\n")}\n}`;
    const res = spawnSync("gh", ["api", "graphql", "-f", `query=${query}`], {
      encoding: "utf-8",
      maxBuffer: 16 * 1024 * 1024,
    });
    if (!res.stdout || !res.stdout.trim()) {
      console.warn(`[sync] batch ${i / batchSize + 1} returned empty stdout: ${res.stderr}`);
      continue;
    }
    let parsed;
    try {
      parsed = JSON.parse(res.stdout);
    } catch (e) {
      console.warn(`[sync] batch ${i / batchSize + 1} invalid JSON: ${e.message}`);
      continue;
    }
    const data = parsed.data || {};
    chunk.forEach(([lowKey], idx) => {
      const node = data[`r${idx}`];
      if (node && typeof node.stargazerCount === "number") {
        stars[lowKey] = node.stargazerCount;
      } else {
        missing++;
      }
    });
  }
  const sorted = Object.create(null);
  for (const k of Object.keys(stars).sort()) sorted[k] = stars[k];
  console.log(`[sync] fetched GitHub Stars for ${Object.keys(sorted).length} / ${repoEntries.length} repos (${missing} unavailable/renamed).`);
  return sorted;
}

if (!existsSync(designSkillsJs)) {
  throw new Error(`design-skills data not found at ${designSkillsJs}`);
}
mkdirSync(catalogDir, { recursive: true });

const { byId, all, snapshotDate } = loadDesignSkills(designSkillsJs);
const { irIds, irSlugs, repoSet } = syncCanonicalIrNames(byId);
const catalog = buildDesignCatalog(all, irIds, irSlugs, repoSet, snapshotDate);

const catalogPath = join(catalogDir, "design-catalog.json");
writeFileSync(catalogPath, JSON.stringify(catalog, null, 2) + "\n", "utf-8");
console.log(`[sync] wrote ${catalog.length} non-IR design catalog entries -> ${catalogPath}`);

if (!process.argv.includes("--skip-stars")) {
  const repoEntries = [...repoSet.entries()].sort((a, b) => a[0].localeCompare(b[0]));
  const repos = fetchStarsViaGraphQL(repoEntries);
  const starsPath = join(catalogDir, "github-stars.json");
  const payload = {
    updatedAt: new Date().toISOString().slice(0, 10),
    count: Object.keys(repos).length,
    repos,
  };
  writeFileSync(starsPath, JSON.stringify(payload, null, 2) + "\n", "utf-8");
  console.log(`[sync] wrote GitHub Stars cache (${payload.count} repos) -> ${starsPath}`);
}
