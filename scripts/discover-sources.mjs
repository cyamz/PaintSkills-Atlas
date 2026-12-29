// 4-source automated skill discovery for PaintSkills-Atlas:
//   1. skills_sh_cli : `npx skills find <query>` (skills.sh leaderboard/index + install counts)
//   2. github_search : `gh search repos` (>= minStars, verified SKILL.md presence)
//   3. org_repos     : flagship multi-skill repository tree discovery via `gh api`
//   4. local_curated : read-only scan of F:\ai_videos open-source skill registries
//                      (strictly ignores 02_素材与作品 personal videos & local-only private skills)
//
// Outputs: catalog/discovered-skills.json (curated, deduplicated, GitHub-star verified).
// Usage: node scripts/discover-sources.mjs [--skip-cli] [--skip-gh-search] [--skip-org]
import { readFileSync, writeFileSync, existsSync } from "node:fs";
import { join, resolve } from "node:path";
import { execFile } from "node:child_process";

const repoRoot = resolve(import.meta.dirname, "..");
const catalogDir = join(repoRoot, "catalog");
const sourcesPath = join(catalogDir, "sources.json");
const outPath = join(catalogDir, "discovered-skills.json");

const cfg = JSON.parse(readFileSync(sourcesPath, "utf-8"));
const skipCli = process.argv.includes("--skip-cli");
const skipGhSearch = process.argv.includes("--skip-gh-search");
const skipOrg = process.argv.includes("--skip-org");

const allowRepos = new Set((cfg.curatedVideoAllowlistRepos || []).map((x) => x.toLowerCase()));
const excludeRepos = new Set((cfg.excludeRepos || []).map((x) => x.toLowerCase()));
const excludeNames = new Set((cfg.excludeSkillNames || []).map((x) => x.toLowerCase()));

function execAsync(cmd, args, opts = {}) {
  return new Promise((resolveDone) => {
    execFile(cmd, args, {
      encoding: "utf-8",
      timeout: opts.timeout || 25000,
      maxBuffer: 16 * 1024 * 1024,
      windowsHide: true,
      shell: Boolean(opts.shell),
    }, (err, stdout, stderr) => {
      resolveDone({ ok: !err, stdout: stdout || "", stderr: stderr || "" });
    });
  });
}

async function mapLimit(items, limit, fn) {
  const results = new Array(items.length);
  let next = 0;
  async function worker() {
    while (true) {
      const idx = next++;
      if (idx >= items.length) return;
      results[idx] = await fn(items[idx], idx);
    }
  }
  await Promise.all(Array.from({ length: Math.min(limit, items.length) }, () => worker()));
  return results;
}

function slugify(s) {
  return String(s || "")
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "");
}

function makeId(repo, skillName) {
  return `${slugify(repo)}-${slugify(skillName)}`;
}

function parseInstalls(str) {
  if (!str) return { num: null, text: null };
  const s = String(str).trim().toUpperCase();
  const m = s.match(/^([\d.]+)\s*([KM])?$/);
  if (!m) return { num: null, text: s };
  const n = parseFloat(m[1]);
  const mult = m[2] === "M" ? 1_000_000 : m[2] === "K" ? 1_000 : 1;
  return { num: Math.round(n * mult), text: s };
}

function repoFromUrl(u) {
  const m = String(u || "").match(/github\.com\/([A-Za-z0-9_.-]+\/[A-Za-z0-9_.-]+)/i);
  return m ? m[1].replace(/\.git$/i, "") : "";
}

// Keep discovery focused on our 3 visual/creative domains (design, video, office slides/docs)
const RELEVANT_RE = /(video|motion|remotion|hyperframes|ffmpeg|manim|storyboard|sound|foley|audio|music|subtitle|srt|caption|clip|cut|edit|reel|mv|movie|film|cinema|explainroo|explainer|shotcraft|onetake|opus|dashi|huashu|bang-motion|map-motion|tracking|gsap|lottie|animate|animation|transition|gesture|ui|ux|design|css|tailwind|shadcn|frontend|web|landing|mobile|ios|android|flutter|swiftui|figma|penpot|wireframe|prototype|stitch|typo|font|color|palette|theme|dark-mode|brand|logo|poster|zine|print|ad-creative|packaging|canvas|illustrat|image|banana|art|threejs|blender|3d|shader|floorplan|spatial|teardown|chart|diagram|infographic|kpi|dashboard|dataviz|archify|a11y|accessibility|wcag|audit|critique|heuristic|taste|unslop|impeccable|slide|pptx|presentation|keynote|marp|deck|office)/i;

const NOISE_NAME_RE = /^(mcp-builder|skill-creator|find-skills|pdf|docx|xlsx|internal-comms|doc-coauthoring|slack-gif-creator|webapp-testing|vercel-react-best-practices|vercel-composition-patterns|vercel-react-native-skills|next-best-practices|supabase|postgres|stripe|docker|kubernetes|terraform|security-review|tdd|git-commit|code-review|pr-review|deploy-to-vercel|claude-api|gemini-api-dev|gemini-api-cli|gemini-embeddings-rag|gemini-live-api-dev|genie-4-live-world|fix-dependabot|pr-name|update-version|make-pr|find-unplanned-issues|merge|release|checkout|formatting|issue|pr|pr-ready|version|add-bug|add-cli-option|add-new-package|update-chrome-binaries-test-region|update-stars|upgrade-caniuse|upgrade-mediabunny|upload-r2|deprecate-api|writing-tests|writing-docs|v5-breaking-changes|vercel|flake|nullable-new-params|issue-management|skill-locations|studio-config-option-lifecycle|update-from-upstream-main|homepage-video-assets|web-renderer-test|docs|docs-demo|player-example|add-expert|studio-css-reset|academy-guide)$/i;
const NOISE_REPO_RE = /^(remotion-dev\/remotion)$/i;

function inferDomainCategory(repo, skillName, text, fallbackDomain = "video", fallbackCategory = "video_promo") {
  const hay = `${repo} ${skillName} ${text || ""}`.toLowerCase();
  if (/^taste$/i.test(skillName)) return { domain: "design", category: "taste" };
  if (/(sound-design|foley|music-supervision|scoring|video2srt|subtitle|srt|music-mv|audio-craft|sfx|bgm|real-sound|sound-effects|openscreen-sound|remotion-captions|game-audio|acestep)/.test(hay)) {
    return { domain: "video", category: "video_audio" };
  }
  if (/(storyboard|motion-prompt|scripting-and-storyboarding|drama-skills|shot-list|camera-move|seedance|novel-storyboard|novel-art|short-drama)/.test(hay)) {
    return { domain: "video", category: "video_storyboard" };
  }
  if (/(video-use|ffmpeg|chatcut|video-editing|videocut|auto-editor|cut-silences|cut-mistakes|edit-video|capcut-edit|openfilm|media-use|qwen-edit|reel-export|blender-video-editing)/.test(hay)) {
    return { domain: "video", category: "video_edit" };
  }
  if (/(explainroo|wallstreet-explainer|anything2explainer|knowledge-video|dashi-animation|huashu-art-motion|manim|vox-explainer|explainer-high-energy|stickman-video|papercraft-stop-motion|cinematic-film)/.test(hay)) {
    return { domain: "video", category: "video_explainer" };
  }
  if (/(spotlight-render|earth-render|motion-effects|title-sequence|object-separation|motion-broll|animated-chart|map-motion|remotion-maps|liquid-bg-hero|logo-outro)/.test(hay)) {
    return { domain: "video", category: "video_vfx" };
  }
  if (/(remotion|hyperframes|openmotion|moviepy|motion-doctrine|css-animations|waapi)/.test(hay) && !/(hyperframes-creative|openmotion-production)/.test(hay)) {
    return { domain: "video", category: "video_engine" };
  }
  if (/(video-shotcraft|onetake|guizang-product-video|brand-launch-video|brand-promo-video|product-launch|promo|mg-video|mg-styles|lemo-opuscar|xilo-opus-video|bang-motion|motionmaxxing|huashu-motion|code-video|stageshow|hyperframes-creative|openmotion-production|video-production|video-creator|motion-graphics|animation-video|video)/.test(hay)) {
    return { domain: "video", category: "video_promo" };
  }
  if (/(slide|pptx|presentation|keynote|marp|deck)/.test(hay)) {
    return { domain: "office", category: /(html|web|slidev|marp)/.test(hay) ? "slides_web" : "slides_deck" };
  }
  if (/(gsap|lottie|motion|animate|gesture|transition)/.test(hay)) return { domain: "design", category: "motion" };
  if (/(threejs|blender|3d|shader|floorplan|spatial|teardown)/.test(hay)) return { domain: "design", category: "spatial" };
  if (/(chart|diagram|infographic|kpi|dashboard|dataviz|archify|explainer)/.test(hay)) return { domain: "design", category: "dataviz" };
  if (/(a11y|accessibility|wcag|audit|critique|review|heuristic)/.test(hay)) return { domain: "design", category: "critique" };
  if (/(typography|font|color|palette|dark-mode|theme)/.test(hay)) return { domain: "design", category: "typecolor" };
  if (/(logo|brand)/.test(hay)) return { domain: "design", category: "brand" };
  if (/(poster|zine|ad-creative|packaging|print|canvas-design)/.test(hay)) return { domain: "design", category: "print" };
  if (/(figma|penpot|wireframe|prototype|stitch)/.test(hay)) return { domain: "design", category: "tools" };
  if (/(ios|android|flutter|expo|swiftui|mobile)/.test(hay)) return { domain: "design", category: "mobile" };
  if (/(design-system|tokens|tailwind|shadcn)/.test(hay)) return { domain: "design", category: "systems" };
  if (/(image-gen|imagegen|illustration|gpt-image|banana|algorithmic-art|image-edit)/.test(hay)) return { domain: "design", category: "image" };
  if (/(taste|unslop|aesthetic|impeccable)/.test(hay)) return { domain: "design", category: "taste" };
  return { domain: fallbackDomain, category: fallbackCategory };
}

const candidates = new Map();

function upsertCandidate(entry) {
  if (!entry.repo || !entry.name) return;
  if (/[\s()（）+]/.test(entry.name)) return; // skip composite display labels like "hyperframes (10件套)"
  const repoLow = entry.repo.toLowerCase();
  const nameLow = entry.name.toLowerCase();
  if (excludeRepos.has(repoLow) || excludeNames.has(nameLow) || NOISE_NAME_RE.test(nameLow) || NOISE_REPO_RE.test(repoLow)) return;
  if (entry.source !== "local_curated" && !RELEVANT_RE.test(`${entry.repo} ${entry.name}`)) return;

  const key = `${repoLow}@${nameLow}`;
  const prev = candidates.get(key);
  if (!prev) {
    candidates.set(key, {
      id: makeId(entry.repo, entry.name),
      name: entry.name,
      repo: entry.repo,
      slug: `${entry.repo}@${entry.name}`,
      domain: entry.domain,
      category: entry.category,
      summary: entry.summary || null,
      tags: Array.isArray(entry.tags) ? [...new Set(entry.tags)] : [],
      installs: entry.installs ?? null,
      installsText: entry.installsText || null,
      url: entry.url || `https://github.com/${entry.repo}`,
      gh: `https://github.com/${entry.repo}`,
      install: entry.install || `npx skills add ${entry.repo}@${entry.name} -a pi --copy -y`,
      skillPath: entry.skillPath || null,
      sources: new Set(entry.source ? [entry.source] : []),
      localNeutralDemo: entry.localNeutralDemo || null,
      curatedAllowlisted: allowRepos.has(repoLow),
    });
  } else {
    if (entry.source) prev.sources.add(entry.source);
    if (entry.summary && (!prev.summary || entry.source === "local_curated")) prev.summary = entry.summary;
    if (entry.installs != null && (prev.installs == null || entry.installs > prev.installs)) {
      prev.installs = entry.installs;
      prev.installsText = entry.installsText;
    }
    if (entry.url && entry.url.includes("skills.sh")) prev.url = entry.url;
    if (entry.skillPath && !prev.skillPath) prev.skillPath = entry.skillPath;
    if (entry.localNeutralDemo && !prev.localNeutralDemo) prev.localNeutralDemo = entry.localNeutralDemo;
    if (Array.isArray(entry.tags)) prev.tags = [...new Set([...prev.tags, ...entry.tags])];
    if (entry.source === "local_curated" && entry.domain && entry.category) {
      prev.domain = entry.domain;
      prev.category = entry.category;
    }
  }
}

async function listRepoSkillPaths(fullName, maxPaths = 40) {
  for (const ref of ["HEAD", "main", "master"]) {
    const res = await execAsync("gh", ["api", `repos/${fullName}/git/trees/${ref}?recursive=1`], { timeout: 15000 });
    if (!res.ok || !res.stdout.trim()) continue;
    try {
      const parsed = JSON.parse(res.stdout);
      if (!Array.isArray(parsed.tree)) continue;
      return parsed.tree
        .filter((t) => t.type === "blob" && /(^|\/)SKILL\.md$/i.test(t.path))
        .map((t) => t.path)
        .filter((p) => !/(\.test|__fixtures__|evals|template|example|node_modules|^docs\/[a-z]{2}-[A-Z]{2}\/)/i.test(p))
        .slice(0, maxPaths);
    } catch {
      continue;
    }
  }
  return [];
}

// ---- Source 1: npx skills find (skills.sh CLI, parallel 5) ----
async function runSkillsShDiscovery() {
  let hitCount = 0;
  const cmd = process.platform === "win32" ? "npx.cmd" : "npx";
  await mapLimit(cfg.skillsShQueries || [], 5, async (item) => {
    const res = await execAsync(cmd, ["--yes", "skills", "find", item.query], {
      shell: process.platform === "win32",
      timeout: 22000,
    });
    const out = res.stdout + "\n" + res.stderr;
    const lines = out.split(/\r?\n/);
    for (let i = 0; i < lines.length; i++) {
      const clean = lines[i].replace(/\x1b\[[0-9;]*m/g, "").trim();
      const m = clean.match(/^([A-Za-z0-9_.-]+\/[A-Za-z0-9_.-]+)@([A-Za-z0-9_.-]+)\s+([\d.]+[KM]?)\s+installs/i);
      if (!m) continue;
      const [, repo, name, instRaw] = m;
      const nextLine = (lines[i + 1] || "").replace(/\x1b\[[0-9;]*m/g, "").trim();
      const urlMatch = nextLine.match(/https:\/\/skills\.sh\/\S+/);
      const { num, text } = parseInstalls(instRaw);
      const dc = inferDomainCategory(repo, name, item.query, item.defaultDomain, item.defaultCategory);
      upsertCandidate({
        repo,
        name,
        domain: dc.domain,
        category: dc.category,
        installs: num,
        installsText: text,
        url: urlMatch ? urlMatch[0] : `https://skills.sh/${repo}/${name}`,
        source: "skills_sh_cli",
        tags: [item.query],
      });
      hitCount++;
    }
  });
  console.log(`[discover:skills.sh] parsed ${hitCount} CLI results from ${(cfg.skillsShQueries || []).length} queries.`);
}

// ---- Source 2: GitHub Search API (gh search repos) ----
async function runGitHubSearchDiscovery() {
  const uniqueRepos = new Map();
  await mapLimit(cfg.githubSearchQueries || [], 3, async (item) => {
    const res = await execAsync("gh", [
      "search", "repos", `${item.query} stars:>=${cfg.minStars || 500} archived:false`,
      "--limit", "12",
      "--json", "fullName,description,stargazersCount,url",
    ], { timeout: 20000 });
    if (!res.stdout.trim()) return;
    let repos;
    try { repos = JSON.parse(res.stdout); } catch { return; }
    for (const r of repos) {
      if (!r.fullName || excludeRepos.has(r.fullName.toLowerCase())) continue;
      const low = r.fullName.toLowerCase();
      if (!uniqueRepos.has(low)) uniqueRepos.set(low, { ...r, item });
    }
  });
  let added = 0;
  await mapLimit([...uniqueRepos.values()], 6, async ({ fullName, description, item }) => {
    const skillPaths = await listRepoSkillPaths(fullName, 6);
    for (const sp of skillPaths) {
      const parts = sp.split("/");
      const skillName = parts.length >= 2 ? parts[parts.length - 2] : fullName.split("/")[1];
      const dc = inferDomainCategory(fullName, skillName, description || item.query, item.defaultDomain, item.defaultCategory);
      upsertCandidate({
        repo: fullName,
        name: skillName,
        domain: dc.domain,
        category: dc.category,
        summary: description || null,
        skillPath: sp,
        source: "github_search",
      });
      added++;
    }
  });
  console.log(`[discover:github_search] probed ${uniqueRepos.size} repos -> verified ${added} SKILL.md entries.`);
}

// ---- Source 3: Official / Flagship Org Repo Tree Scan ----
async function runOrgRepoDiscovery() {
  let added = 0;
  await mapLimit(cfg.orgRepos || [], 5, async (org) => {
    const skillPaths = await listRepoSkillPaths(org.repo, 40);
    for (const sp of skillPaths) {
      const parts = sp.split("/");
      const skillName = parts.length >= 2 ? parts[parts.length - 2] : org.repo.split("/")[1];
      const dc = inferDomainCategory(org.repo, skillName, sp, org.domain, org.category);
      upsertCandidate({
        repo: org.repo,
        name: skillName,
        domain: dc.domain,
        category: dc.category,
        skillPath: sp,
        source: "org_repos",
      });
      added++;
    }
  });
  console.log(`[discover:org_repos] scanned ${(cfg.orgRepos || []).length} flagship repos -> ${added} SKILL.md entries.`);
}

// ---- Source 4: Read-only Local Curated F:\ai_videos ----
function runLocalAiVideosDiscovery() {
  const root = cfg.localAiVideosRoot;
  if (!root || !existsSync(root)) {
    console.log("[discover:local_ai_videos] skipped (path not present).");
    return;
  }
  let added = 0;
  const demosHtmlPath = join(root, "01_剪辑技能", "skills", "demos", "demos.html");
  if (existsSync(demosHtmlPath)) {
    const html = readFileSync(demosHtmlPath, "utf-8");
    const m = html.match(/const SKILLS = (\[[\s\S]*?\]);\s*\n/);
    if (m) {
      try {
        const list = JSON.parse(m[1]);
        for (const s of list) {
          const repo = repoFromUrl(s.repoUrl) || (s.repo && s.repo.includes("/") ? s.repo : "");
          if (!repo) continue;
          const dc = inferDomainCategory(repo, s.name, `${s.cnTitle || ""} ${s.summary || ""}`, "video", "video_code");
          const neutralVid = (s.videos || []).find((v) => typeof v.src === "string" && v.src.startsWith("out/"));
          upsertCandidate({
            repo,
            name: s.name,
            domain: dc.domain,
            category: dc.category,
            summary: s.summary || s.cnTitle || null,
            tags: [s.categoryLabel, s.styleBadge].filter(Boolean),
            localNeutralDemo: neutralVid ? `01_剪辑技能/skills/demos/${neutralVid.src}` : null,
            source: "local_curated",
          });
          added++;
        }
      } catch (e) {
        console.warn(`[discover:local_ai_videos] failed parsing demos.html SKILLS: ${e.message}`);
      }
    }
  }

  const lockPath = join(root, "skills-lock.json");
  if (existsSync(lockPath)) {
    const lock = JSON.parse(readFileSync(lockPath, "utf-8"));
    for (const [name, info] of Object.entries(lock.skills || {})) {
      if (!info || !info.source) continue;
      const dc = inferDomainCategory(info.source, name, info.skillPath || "", "video", "video_storyboard");
      upsertCandidate({
        repo: info.source,
        name,
        domain: dc.domain,
        category: dc.category,
        skillPath: info.skillPath || null,
        source: "local_curated",
      });
      added++;
    }
  }

  const cat69Path = join(root, "01_剪辑技能", "ai-video-skills", "docs", "catalog.json");
  if (existsSync(cat69Path)) {
    const raw = JSON.parse(readFileSync(cat69Path, "utf-8"));
    const items = Array.isArray(raw) ? raw : (raw.skills || raw.items || []);
    for (const it of items) {
      const repo = repoFromUrl(it.github || it.url || it.repoUrl) || (it.upstream && it.upstream.includes("/") ? it.upstream : "") || (it.repo && it.repo.includes("/") ? it.repo : "");
      const name = it.skill || it.name || it.id;
      if (!repo || !name) continue;
      const dc = inferDomainCategory(repo, name, `${it.summary || it.one_liner || it.desc || ""}`, "video", "video_code");
      upsertCandidate({
        repo,
        name,
        domain: dc.domain,
        category: dc.category,
        summary: it.summary || it.one_liner || it.desc || null,
        source: "local_curated",
      });
      added++;
    }
  }
  console.log(`[discover:local_ai_videos] loaded ${added} curated open-source records (zero personal videos).`);
}

async function fetchRepoStarsAndHealth(repoMap) {
  const entries = [...repoMap.entries()].sort((a, b) => a[0].localeCompare(b[0]));
  const result = new Map();
  const batchSize = 40;
  const batches = [];
  for (let i = 0; i < entries.length; i += batchSize) batches.push(entries.slice(i, i + batchSize));
  await mapLimit(batches, 4, async (chunk) => {
    const fields = chunk.map(([, full], idx) => {
      const [owner, name] = full.split("/");
      return `r${idx}: repository(owner: ${JSON.stringify(owner)}, name: ${JSON.stringify(name)}) { stargazerCount forkCount pushedAt isArchived description licenseInfo { spdxId } }`;
    });
    const res = await execAsync("gh", ["api", "graphql", "-f", `query=query {\n${fields.join("\n")}\n}`], { timeout: 25000 });
    if (!res.stdout.trim()) return;
    let parsed;
    try { parsed = JSON.parse(res.stdout); } catch { return; }
    const data = parsed.data || {};
    chunk.forEach(([low], idx) => {
      const node = data[`r${idx}`];
      if (node && typeof node.stargazerCount === "number") {
        result.set(low, {
          stars: node.stargazerCount,
          forks: node.forkCount ?? null,
          pushedAt: node.pushedAt ? node.pushedAt.slice(0, 10) : null,
          archived: Boolean(node.isArchived),
          description: node.description || null,
          license: node.licenseInfo?.spdxId || null,
        });
      }
    });
  });
  console.log(`[discover:graphql] verified ${result.size} / ${entries.length} unique GitHub repos.`);
  return result;
}

runLocalAiVideosDiscovery();
if (!skipCli) await runSkillsShDiscovery();
if (!skipOrg) await runOrgRepoDiscovery();
if (!skipGhSearch) await runGitHubSearchDiscovery();

const repoMap = new Map();
for (const c of candidates.values()) {
  repoMap.set(c.repo.toLowerCase(), c.repo);
}
const ghMeta = await fetchRepoStarsAndHealth(repoMap);

function parseFrontmatterDescription(md) {
  if (!md || typeof md !== "string") return null;
  const fm = md.match(/^---\r?\n([\s\S]*?)\r?\n---/);
  if (!fm) return null;
  const body = fm[1];
  const m = body.match(/^description:\s*(?:([|>][-+]?)\s*\r?\n((?:[ \t]+[^\r\n]*\r?\n?)+)|([^\r\n]+))/m);
  if (!m) return null;
  let desc = m[2] ? m[2].replace(/^[ \t]+/gm, "").replace(/\r?\n+/g, " ") : (m[3] || "");
  desc = desc.trim().replace(/^["']|["']$/g, "").replace(/\s+/g, " ").trim();
  return desc.length >= 12 ? desc.slice(0, 260) : null;
}

async function fetchPerSkillDescriptions(items) {
  // Reuse previously cached per-skill descriptions to keep runs fast & quota-friendly
  const prevCache = new Map();
  if (existsSync(outPath)) {
    try {
      const prev = JSON.parse(readFileSync(outPath, "utf-8"));
      for (const it of Array.isArray(prev.items) ? prev.items : []) {
        if (it.id && it.skillSummary) prevCache.set(it.id, { summary: it.skillSummary, skillPath: it.skillPath || null });
      }
    } catch {}
  }
  const repoFreq = new Map();
  for (const it of items) {
    const k = it.repo.toLowerCase();
    repoFreq.set(k, (repoFreq.get(k) || 0) + 1);
  }
  const need = [];
  for (const it of items) {
    if (it._hasOwnSummary) continue;
    const hit = prevCache.get(it.id);
    if (hit) {
      it.summary = hit.summary;
      it.skillSummary = hit.summary;
      if (!it.skillPath && hit.skillPath) it.skillPath = hit.skillPath;
      it._hasOwnSummary = true;
      continue;
    }
    const isHighSignal = (it.domain === "video" && ((it.installs || 0) >= 1500 || it.stars >= 3000))
      || (it.domain === "design" && it.stars >= 10000 && (it.installs || 0) >= 5000)
      || (repoFreq.get(it.repo.toLowerCase()) || 0) > 1 && it.stars >= 3000;
    if (isHighSignal) need.push(it);
  }
  if (!need.length) return;
  const byRepo = new Map();
  for (const it of need) {
    const k = it.repo.toLowerCase();
    if (!byRepo.has(k)) byRepo.set(k, { repo: it.repo, items: [] });
    byRepo.get(k).items.push(it);
  }
  let filled = 0;
  await mapLimit([...byRepo.values()], 8, async ({ repo, items: repoItems }) => {
    let treePaths = null;
    for (const it of repoItems.slice(0, 8)) {
      let sp = it.skillPath;
      if (!sp) {
        if (!treePaths) treePaths = await listRepoSkillPaths(repo, 120);
        const low = it.name.toLowerCase();
        sp = treePaths.find((p) => {
          const parts = p.toLowerCase().split("/");
          return parts.length >= 2 && parts[parts.length - 2] === low;
        }) || (treePaths.length === 1 ? treePaths[0] : null);
        if (sp) it.skillPath = sp;
      }
      if (!sp) continue;
      const res = await execAsync("gh", ["api", `repos/${repo}/contents/${sp}`, "--jq", ".content"], { timeout: 10000 });
      if (!res.ok || !res.stdout.trim()) continue;
      try {
        const md = Buffer.from(res.stdout.replace(/\s+/g, ""), "base64").toString("utf-8");
        const desc = parseFrontmatterDescription(md);
        if (desc) {
          it.summary = desc;
          it.skillSummary = desc;
          it._hasOwnSummary = true;
          filled++;
        }
      } catch {
        continue;
      }
    }
  });
  console.log(`[discover:frontmatter] fetched unique SKILL.md descriptions for ${filled} / ${need.length} high-signal entries.`);
}

const minStars = cfg.minStars || 500;
const kept = [];
let droppedLow = 0;
let droppedArchived = 0;
let keptCuratedAllowlist = 0;

for (const c of candidates.values()) {
  const meta = ghMeta.get(c.repo.toLowerCase());
  if (!meta) { droppedLow++; continue; }
  if (meta.archived) { droppedArchived++; continue; }
  const isAllow = c.curatedAllowlisted && c.domain === "video";
  if (meta.stars < minStars && !isAllow) {
    droppedLow++;
    continue;
  }
  if (meta.stars < minStars && isAllow) keptCuratedAllowlist++;
  kept.push({
    id: c.id,
    name: c.name,
    repo: c.repo,
    slug: c.slug,
    domain: c.domain,
    category: c.category,
    stars: meta.stars,
    installs: c.installs,
    installsText: c.installsText,
    summary: c.summary || meta.description || null,
    _hasOwnSummary: Boolean(c.summary),
    tags: c.tags,
    url: c.url,
    gh: c.gh,
    install: c.install,
    skillPath: c.skillPath,
    license: meta.license,
    pushedAt: meta.pushedAt,
    discoverySources: [...c.sources].sort(),
    curatedAllowlisted: isAllow,
    localNeutralDemo: c.localNeutralDemo,
  });
}

await fetchPerSkillDescriptions(kept);
for (const it of kept) { delete it._hasOwnSummary; delete it.repo; }

kept.sort((a, b) => (b.stars - a.stars) || ((b.installs || 0) - (a.installs || 0)) || a.id.localeCompare(b.id));

const payload = {
  updatedAt: new Date().toISOString().slice(0, 10),
  minStars,
  totalCandidates: candidates.size,
  keptCount: kept.length,
  curatedVideoAllowlistKept: keptCuratedAllowlist,
  droppedLowOrMissing: droppedLow,
  droppedArchived,
  items: kept,
};

writeFileSync(outPath, JSON.stringify(payload, null, 2) + "\n", "utf-8");
console.log(`[discover] total raw=${candidates.size}, kept=${kept.length} (incl. ${keptCuratedAllowlist} curated video allowlist), dropped=${droppedLow} (<${minStars}★) + ${droppedArchived} archived -> ${outPath}`);
