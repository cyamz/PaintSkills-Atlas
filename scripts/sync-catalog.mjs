// Read-only sync from ../design-skills/data/skills.js + catalog/curation.json + GitHub GraphQL Star & health metadata.
// NEVER writes to design-skills. Outputs:
//   1. Updates meta.name / meta.slug / meta.gh / meta.url / meta.install on v1.1 skills in skills-ir/
//      to canonical original skill names (leaves frozen v1.0 baselines untouched).
//   2. Writes catalog/github-stars.json with live GitHub stargazerCount + repoHealth for all unique owner/repo pairs.
//   3. Writes catalog/design-catalog.json with curated >= minStars (default 500) non-IR skills (hasManual: false entries),
//      excluding pure mirrors/stubs and applying 3-layer domain/category reclassification + summary polish.
import { readFileSync, writeFileSync, readdirSync, existsSync, mkdirSync } from "node:fs";
import { join, resolve } from "node:path";
import { spawnSync } from "node:child_process";

const repoRoot = resolve(import.meta.dirname, "..");
const designSkillsJs = resolve(process.env.DESIGN_SKILLS_JS || join(repoRoot, "..", "design-skills", "data", "skills.js"));
const irRoot = join(repoRoot, "skills-ir");
const catalogDir = join(repoRoot, "catalog");
const curationPath = join(catalogDir, "curation.json");
const starsPath = join(catalogDir, "github-stars.json");
const discoveredPath = join(catalogDir, "discovered-skills.json");

function repoKeyFromGh(gh) {
  if (typeof gh !== "string") return "";
  const m = gh.trim().match(/github\.com\/([^/?#]+\/[^/?#]+)/i);
  if (!m) return "";
  return m[1].replace(/\.git$/i, "");
}

function loadCuration() {
  if (!existsSync(curationPath)) {
    return { minStars: 500, sitePublishedAllowlist: [], curatedVideoAllowlistRepos: [], excludeIds: [], reclassify: {} };
  }
  const raw = JSON.parse(readFileSync(curationPath, "utf-8"));
  return {
    minStars: typeof raw.minStars === "number" ? raw.minStars : 500,
    sitePublishedAllowlist: Array.isArray(raw.sitePublishedAllowlist) ? raw.sitePublishedAllowlist : [],
    curatedVideoAllowlistRepos: Array.isArray(raw.curatedVideoAllowlistRepos) ? raw.curatedVideoAllowlistRepos : [],
    excludeIds: Array.isArray(raw.excludeIds) ? raw.excludeIds : [],
    reclassify: raw.reclassify && typeof raw.reclassify === "object" ? raw.reclassify : {},
  };
}

function loadDiscoveredSkills() {
  if (!existsSync(discoveredPath)) return [];
  try {
    const raw = JSON.parse(readFileSync(discoveredPath, "utf-8"));
    return Array.isArray(raw.items) ? raw.items : [];
  } catch {
    return [];
  }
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
  const irRepoCounts = new Map(); // lower owner/repo -> compiled manual count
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

    if (ir.schema_version !== "1.1" && ir.schema_version !== "1.2") {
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
    if (rk) {
      const rkLow = rk.toLowerCase();
      repoSet.set(rkLow, rk);
      irRepoCounts.set(rkLow, (irRepoCounts.get(rkLow) || 0) + 1);
    }

    // Also include variant GitHub repos in GraphQL star fetch
    for (const v of Array.isArray(ir.variants) ? ir.variants : []) {
      const vrk = repoKeyFromGh(v?.gh);
      if (vrk) repoSet.set(vrk.toLowerCase(), vrk);
    }

    if (dirty) {
      ir.meta = meta;
      writeFileSync(irPath, JSON.stringify(ir, null, 2) + "\n", "utf-8");
      updated++;
    }
  }

  console.log(`[sync] canonical names synced on ${updated} IRs (skipped ${skippedV10} frozen v1.0 baselines).`);
  return { irIds, irSlugs, irRepoCounts, repoSet };
}

function fetchStarsViaGraphQL(repoEntries) {
  const stars = Object.create(null);
  const health = Object.create(null);
  const batchSize = 40;
  let missing = 0;
  for (let i = 0; i < repoEntries.length; i += batchSize) {
    const chunk = repoEntries.slice(i, i + batchSize);
    const fields = chunk.map(([, full], idx) => {
      const [owner, name] = full.split("/");
      return `r${idx}: repository(owner: ${JSON.stringify(owner)}, name: ${JSON.stringify(name)}) { stargazerCount forkCount pushedAt isArchived licenseInfo { spdxId } }`;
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
        health[lowKey] = {
          forks: typeof node.forkCount === "number" ? node.forkCount : null,
          pushedAt: typeof node.pushedAt === "string" ? node.pushedAt.slice(0, 10) : null,
          archived: Boolean(node.isArchived),
          license: node.licenseInfo?.spdxId || null,
        };
      } else {
        missing++;
      }
    });
  }
  const sortedStars = Object.create(null);
  const sortedHealth = Object.create(null);
  for (const k of Object.keys(stars).sort()) {
    sortedStars[k] = stars[k];
    if (health[k]) sortedHealth[k] = health[k];
  }
  console.log(`[sync] fetched GitHub Stars & health for ${Object.keys(sortedStars).length} / ${repoEntries.length} repos (${missing} unavailable/renamed).`);
  return { repos: sortedStars, repoHealth: sortedHealth };
}

function buildCuratedCatalog(all, discovered, irIds, irSlugs, irRepoCounts, starMap, curation, snapshotDate) {
  const excluded = new Set(curation.excludeIds.map((x) => String(x).toLowerCase()));
  const allowVideoRepos = new Set(curation.curatedVideoAllowlistRepos.map((x) => String(x).toLowerCase()));
  const seenIds = new Set([...irIds]);
  const seenSlugs = new Set([...irSlugs]);
  const catalog = [];
  let droppedLowStar = 0;
  let droppedMirror = 0;

  for (const s of all) {
    const idLow = String(s.id || "").toLowerCase();
    const slugLow = String(s.slug || "").toLowerCase();
    if (seenIds.has(idLow) || (slugLow && seenSlugs.has(slugLow))) continue;
    if (excluded.has(idLow)) {
      droppedMirror++;
      continue;
    }
    const rk = repoKeyFromGh(s.gh).toLowerCase();
    const stars = rk && typeof starMap[rk] === "number" ? starMap[rk] : null;
    if (stars === null || stars < curation.minStars) {
      droppedLowStar++;
      continue;
    }
    const override = curation.reclassify[s.id] || {};
    seenIds.add(idLow);
    if (slugLow) seenSlugs.add(slugLow);
    catalog.push({
      id: s.id,
      name: s.name || s.id,
      slug: s.slug || s.id,
      domain: override.domain || "design",
      category: override.category || s.group || null,
      tier: s.tier || null,
      stars,
      installs: typeof s.installs === "number" && Number.isFinite(s.installs) ? s.installs : null,
      installsText: s.installsText || null,
      summary: override.summary || s.summary || null,
      tags: Array.isArray(s.tags) ? s.tags : [],
      url: s.url || null,
      gh: s.gh || null,
      install: s.install || null,
      snapshotDate,
    });
  }

  // Merge high-signal entries from 4-source discovery (catalog/discovered-skills.json)
  let addedDiscovered = 0;
  const perRepoCap = new Map(irRepoCounts);
  const NEW_DOMAINS = new Set(["writing", "decision", "gamedev", "engineering"]);
  for (const d of discovered) {
    const idLow = String(d.id || "").toLowerCase();
    const slugLow = String(d.slug || "").toLowerCase();
    if (!idLow || seenIds.has(idLow) || (slugLow && seenSlugs.has(slugLow))) continue;
    if (excluded.has(idLow)) continue;
    const rk = repoKeyFromGh(d.gh).toLowerCase();
    const stars = rk && typeof starMap[rk] === "number" ? starMap[rk] : (typeof d.stars === "number" ? d.stars : null);
    const override = curation.reclassify[d.id] || {};
    const finalDomain = override.domain || d.domain || "video";
    const finalCategory = override.category || d.category || "video_code";
    const isAllowVideo = finalDomain === "video" && (d.curatedAllowlisted || allowVideoRepos.has(rk));
    const isLocalCurated = Array.isArray(d.discoverySources) && d.discoverySources.includes("local_curated");
    const isExplicitCurated = Boolean(curation.reclassify[d.id]);
    const isHighSignalVideo = finalDomain === "video" && stars >= curation.minStars && ((d.installs || 0) >= 1500 || stars >= 3000);
    const isHighSignalDesign = finalDomain === "design" && stars >= 10000 && (d.installs || 0) >= 5000;
    const isHighSignalOffice = finalDomain === "office" && stars >= curation.minStars && ((d.installs || 0) >= 5000 || stars >= 10000);
    const isHighSignalNewDomain = NEW_DOMAINS.has(finalDomain) && stars >= curation.minStars && ((d.installs || 0) >= 3000 || stars >= 5000);
    if (!(isLocalCurated && (stars >= curation.minStars || isAllowVideo)) && !isExplicitCurated && !isHighSignalVideo && !isHighSignalDesign && !isHighSignalOffice && !isHighSignalNewDomain) continue;
    // Avoid flooding catalog with dozens of sub-skills from a single mega-repo unless curated explicitly
    if (!isLocalCurated && !isExplicitCurated) {
      const cap = NEW_DOMAINS.has(finalDomain) ? 5 : 4;
      const cnt = perRepoCap.get(rk) || 0;
      if (cnt >= cap) continue;
      perRepoCap.set(rk, cnt + 1);
    }
    seenIds.add(idLow);
    if (slugLow) seenSlugs.add(slugLow);
    const SOURCE_ALIAS = { skills_sh_cli: "skills_sh", local_curated: "video_curated" };
    const normSources = [...new Set((Array.isArray(d.discoverySources) ? d.discoverySources : []).map((s) => SOURCE_ALIAS[s] || s).filter(Boolean))];
    if (typeof d.url === "string" && d.url.includes("skills.sh") && !normSources.includes("skills_sh")) {
      normSources.push("skills_sh");
    }
    catalog.push({
      id: d.id,
      name: d.name || d.id,
      slug: d.slug || d.id,
      domain: finalDomain,
      category: finalCategory,
      tier: stars >= 5000 ? "recommended" : null,
      stars,
      installs: typeof d.installs === "number" && Number.isFinite(d.installs) ? d.installs : null,
      installsText: d.installsText || null,
      summary: override.summary || d.summary || null,
      tags: Array.isArray(d.tags) ? d.tags : [],
      url: d.url || null,
      gh: d.gh || null,
      install: d.install || null,
      snapshotDate: d.pushedAt || snapshotDate,
      sources: normSources,
    });
    addedDiscovered++;
  }

  console.log(`[sync] catalog filter (minStars=${curation.minStars}): kept ${catalog.length} (incl. ${addedDiscovered} from multi-source discovery), dropped ${droppedLowStar} (<${curation.minStars}★/null) + ${droppedMirror} mirrors/excluded.`);
  return catalog;
}

if (!existsSync(designSkillsJs)) {
  throw new Error(`design-skills data not found at ${designSkillsJs}`);
}
mkdirSync(catalogDir, { recursive: true });

const curation = loadCuration();
const { byId, all, snapshotDate } = loadDesignSkills(designSkillsJs);
const discovered = loadDiscoveredSkills();
const { irIds, irSlugs, irRepoCounts, repoSet } = syncCanonicalIrNames(byId);

for (const s of all) {
  const rk = repoKeyFromGh(s.gh);
  if (rk) repoSet.set(rk.toLowerCase(), rk);
}
for (const d of discovered) {
  const rk = repoKeyFromGh(d.gh);
  if (rk) repoSet.set(rk.toLowerCase(), rk);
}

let starMap = Object.create(null);
let prevHealth = Object.create(null);
if (existsSync(starsPath)) {
  const cached = JSON.parse(readFileSync(starsPath, "utf-8"));
  Object.assign(starMap, cached.repos || {});
  Object.assign(prevHealth, cached.repoHealth || {});
}
for (const d of discovered) {
  const rk = repoKeyFromGh(d.gh).toLowerCase();
  if (rk && typeof d.stars === "number" && !starMap[rk]) starMap[rk] = d.stars;
}

if (!process.argv.includes("--skip-stars")) {
  const repoEntries = [...repoSet.entries()].sort((a, b) => a[0].localeCompare(b[0]));
  const { repos, repoHealth } = fetchStarsViaGraphQL(repoEntries);
  starMap = { ...starMap, ...repos };
  const mergedHealth = { ...prevHealth, ...repoHealth };
  const sortedStars = Object.create(null);
  const sortedHealth = Object.create(null);
  for (const k of Object.keys(starMap).sort()) {
    sortedStars[k] = starMap[k];
    if (mergedHealth[k]) sortedHealth[k] = mergedHealth[k];
  }
  const payload = {
    updatedAt: new Date().toISOString().slice(0, 10),
    count: Object.keys(sortedStars).length,
    repos: sortedStars,
    repoHealth: sortedHealth,
  };
  writeFileSync(starsPath, JSON.stringify(payload, null, 2) + "\n", "utf-8");
  console.log(`[sync] wrote GitHub Stars & health cache (${payload.count} repos) -> ${starsPath}`);
}

const catalog = buildCuratedCatalog(all, discovered, irIds, irSlugs, irRepoCounts, starMap, curation, snapshotDate);
const catalogPath = join(catalogDir, "design-catalog.json");
writeFileSync(catalogPath, JSON.stringify(catalog, null, 2) + "\n", "utf-8");
console.log(`[sync] wrote ${catalog.length} curated >=${curation.minStars}★ catalog entries -> ${catalogPath}`);
