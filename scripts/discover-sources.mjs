// 4-source automated skill discovery for PaintSkills-Atlas (7 domains: design, video, office, writing, decision, gamedev, engineering):
//   1. skills_sh     : https://skills.sh/ Top 600 + https://skills.sh/api/search?q=... (install counts + official flags)
//   2. github_search : GitHub Search API (`gh search repos` or public REST fallback, >= minStars, SKILL.md verified)
//   3. org_repos     : official/flagship multi-skill repository discovery (via `gh api` or skills.sh/official index)
//   4. local_curated : read-only scan of F:\ai_videos open-source skill registries
//                      (strictly ignores 02_素材与作品 personal videos & local-only private skills)
//
// Strictly excludes cloud/infra/devops, marketing/SEO/finance, scientific/academic research, and offensive cyber/red-team.
// Outputs: catalog/discovered-skills.json (curated, deduplicated, GitHub-star verified).
// Usage: node scripts/discover-sources.mjs [--skip-cli] [--skip-gh-search] [--skip-org]
import { readFileSync, writeFileSync, existsSync } from "node:fs";
import { join, resolve } from "node:path";
import { execFile } from "node:child_process";

const repoRoot = resolve(import.meta.dirname, "..");
const catalogDir = join(repoRoot, "catalog");
const sourcesPath = join(catalogDir, "sources.json");
const starsPath = join(catalogDir, "github-stars.json");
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

function formatInstalls(n) {
  if (typeof n !== "number" || !Number.isFinite(n)) return null;
  if (n >= 1_000_000) return `${(n / 1_000_000).toFixed(1).replace(/\.0$/, "")}M`;
  if (n >= 1_000) return `${(n / 1_000).toFixed(1).replace(/\.0$/, "")}K`;
  return String(Math.round(n));
}

function repoFromUrl(u) {
  const m = String(u || "").match(/github\.com\/([A-Za-z0-9_.-]+\/[A-Za-z0-9_.-]+)/i);
  return m ? m[1].replace(/\.git$/i, "") : "";
}

// Strict domain-exclusion guard: drops cloud/infra/devops, marketing/SEO/finance, scientific/academic research, and offensive security
const EXCLUDED_DOMAIN_RE = /(azure-|aws-|cloudflare|wrangler|workers-best-practices|durable-objects|firebase|terraform|kubernetes|k8s|docker|helm|datadog|launchdarkly|axiomhq|dash0|sentry-for-ai|neon-postgres|claimable-postgres|convex-|deploy-to-vercel|appinsights|entra-|airunway|cloud-migrate|cloud-infra|seo-audit|programmatic-seo|ai-seo|\bseo\b|cold-email|ad-creative|marketing-psychology|community-marketing|churn-prevention|lead-magnets|lead-gen|sales-enablement|conversion-audit|growth-hacking|amazon-product|financial-services|equity-research|earnings-analysis|dcf-model|comps-analysis|fixed-income|macro-rates|coinbase|send-usdc|pay-for-service|monetize-service|stripe-best-practices|upgrade-stripe|stripe-projects|scientific-|academic-humanizer|aiscientists|orchestra-research|research-ideas|bioinformatics|nature-skills|pubmed|arxiv|clinical-trial|academic-research|reverse-skill|bughunter|cybersecurity|mitre-att|pentest|penetration|exploit|fingerprint-audit|playwright-stealth|solana-dev|crypto-trading|blockchain|defi|aave)/i;

// Keep discovery focused on our 7 domains: design, video, office, writing, decision, gamedev, engineering
const RELEVANT_RE = /(video|motion|remotion|hyperframes|ffmpeg|manim|storyboard|sound|foley|audio|music|subtitle|srt|caption|clip|cut|edit|reel|mv|movie|film|cinema|explainroo|explainer|shotcraft|onetake|opus|dashi|huashu|bang-motion|map-motion|tracking|gsap|lottie|animate|animation|transition|gesture|ui|ux|design|css|tailwind|shadcn|frontend|web|landing|mobile|ios|android|flutter|swiftui|figma|penpot|wireframe|prototype|stitch|typo|font|color|palette|theme|dark-mode|brand|logo|poster|zine|print|packaging|canvas|illustrat|image|banana|art|threejs|blender|3d|shader|floorplan|spatial|teardown|chart|diagram|infographic|kpi|dashboard|dataviz|archify|a11y|accessibility|wcag|audit|critique|heuristic|taste|unslop|impeccable|slide|pptx|presentation|keynote|marp|deck|office|pdf|docx|xlsx|doc-coauthoring|copywriting|copy-edit|ux-writing|humanizer|technical-writ|documentation|docs-writer|readme|obsidian|book-to-skill|i-have-adhd|grill|brainstorm|decision|nuwa|mental|teach|to-spec|to-prd|to-tickets|\bprd\b|planning|writing-plans|executing-plans|handoff|godot|unity|unreal|gamedev|game-dev|game-ai|game-feel|game-ui|game-asset|game-studio|meshy|sprite|tilemap|architecture|domain-model|codebase|refactor|ponytail|graphify|understand-anything|git-commit|worktree|turborepo|nx-workspace|react-best-practices|composition-patterns|next-best-practices|modern-web|typescript|expo|react-native|kotlin|fastify|graphql|apollo|prisma|supabase|postgres|code-review|gstack|simplifier|find-bugs|review-loop|security-review|tdd|debug|triage|playwright|webapp-testing|agent-browser|find-skills|skill-creator|mcp-builder|mcp-apps|caveman|karpathy|ecc|ai-sdk)/i;

const NOISE_NAME_RE = /^(internal-comms|slack-gif-creator|fix-dependabot|pr-name|update-version|make-pr|find-unplanned-issues|merge|release|checkout|formatting|issue|pr|pr-ready|version|add-bug|add-cli-option|add-new-package|update-chrome-binaries-test-region|update-stars|upgrade-caniuse|upgrade-mediabunny|upload-r2|deprecate-api|writing-tests|writing-docs|v5-breaking-changes|vercel|flake|nullable-new-params|issue-management|skill-locations|studio-config-option-lifecycle|update-from-upstream-main|homepage-video-assets|web-renderer-test|docs|docs-demo|player-example|add-expert|studio-css-reset|academy-guide|__proto__|setup-matt-pocock-skills|ask-matt|wayfinder|wizard)$/i;
const NOISE_REPO_RE = /^(remotion-dev\/remotion|godotengine\/godot|bevyengine\/bevy|ocornut\/imgui|fastapi\/fastapi)$/i;

function inferDomainCategory(repo, skillName, text, fallbackDomain = "engineering", fallbackCategory = "eng_arch") {
  const rLow = String(repo || "").toLowerCase();
  const nLow = String(skillName || "").toLowerCase();
  const hay = `${rLow} ${nLow} ${String(text || "").toLowerCase()}`;

  // Always drop excluded domains (allow pure copywriting/copy-editing even from marketingskills)
  const isPureCopywriting = /^(copywriting|copy-editing|taste-copywriting|antislop-copywriting|ux-writing|brand-voice)$/.test(nLow);
  if (!isPureCopywriting && EXCLUDED_DOMAIN_RE.test(`${rLow} ${nLow}`)) {
    return null;
  }

  // Exact high-precision overrides for well-known repos/skills
  if (/^taste$/i.test(nLow)) return { domain: "design", category: "taste" };
  if (/^(pdf|docx|xlsx)$/.test(nLow) && /anthropics\/skills|openai\/skills/.test(rLow)) {
    return { domain: "office", category: "office_docs" };
  }
  if (/^(doc-coauthoring|documentation-writer|docs-writer|docs-changelog|documentation-and-adrs|technical-writing|create-readme|golang-documentation)$/.test(nLow)) {
    return { domain: "writing", category: "writing_docs" };
  }
  if (/(humanizer|i-have-adhd)/.test(`${rLow} ${nLow}`)) {
    return { domain: "writing", category: "writing_humanize" };
  }
  if (/(obsidian|book-to-skill)/.test(`${rLow} ${nLow}`)) {
    return { domain: "writing", category: "writing_pkm" };
  }
  if (/(ux-writing|brand-voice)/.test(`${rLow} ${nLow}`)) {
    return { domain: "writing", category: "copy_brand" };
  }
  if (isPureCopywriting) {
    return { domain: "writing", category: "copy_content" };
  }

  // Decision domain
  if (/(grilling|grill-me|grill-with-docs|brainstorming|idea-refine)/.test(nLow)) {
    return { domain: "decision", category: "dec_grill" };
  }
  if (/(nuwa-skill|decision-mapping|recording-decisions|^teach$)/.test(`${rLow} ${nLow}`)) {
    return { domain: "decision", category: "dec_mental" };
  }
  if (/(to-spec|to-prd|to-tickets|^prd$|breakdown-feature-prd|pm-skills|spec-driven-development)/.test(`${rLow} ${nLow}`)) {
    return { domain: "decision", category: "dec_spec" };
  }
  if (/(planning-with-files|writing-plans|executing-plans|planning-and-task-breakdown|^handoff$|task-management)/.test(`${rLow} ${nLow}`)) {
    return { domain: "decision", category: "dec_plan" };
  }

  // GameDev domain
  if (/(game-ui-ux|godot-ui-control)/.test(nLow)) {
    return { domain: "gamedev", category: "game_ui" };
  }
  if (/(game-feel|godot-shaders|shader-programming|threejs-shaders)/.test(nLow)) {
    return { domain: "gamedev", category: "game_feel_shader" };
  }
  if (/(game-ai|gameplay-systems)/.test(nLow)) {
    return { domain: "gamedev", category: "game_systems" };
  }
  if (/(create-game-assets|blender-modeling|blender-materials|blender-animation|blender-core|blender-mcp|meshyai|game-assets)/.test(`${rLow} ${nLow}`)) {
    return { domain: "gamedev", category: "game_assets_3d" };
  }
  if (/(godot|\bunity-|game-studios|gamedev|game-development|threejs-fundamentals|threejs-geometry|threejs-interaction|threejs-materials)/.test(`${rLow} ${nLow}`)) {
    return { domain: "gamedev", category: "game_engine" };
  }

  // Video domain
  if (/(sound-design|foley|music-supervision|scoring|video2srt|subtitle|srt|music-mv|audio-craft|sfx|bgm|real-sound|sound-effects|openscreen-sound|remotion-captions|acestep)/.test(hay)) {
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
  if (/(video-shotcraft|onetake|guizang-product-video|brand-launch-video|brand-promo-video|product-launch|promo|mg-video|mg-styles|lemo-opuscar|xilo-opus-video|bang-motion|motionmaxxing|huashu-motion|code-video|stageshow|hyperframes-creative|openmotion-production|video-production|video-creator|motion-graphics|animation-video)/.test(hay)) {
    return { domain: "video", category: "video_promo" };
  }

  // Office domain
  if (/(slide|pptx|presentation|keynote|marp|deck)/.test(hay)) {
    return { domain: "office", category: /(html|web|slidev|marp)/.test(hay) ? "slides_web" : "slides_deck" };
  }

  // Engineering domain
  if (/(find-skills|skill-creator|writing-skills|mcp-builder|mcp-apps|caveman|andrej-karpathy|subagent-driven-development|dispatching-parallel-agents|ai-sdk|claude-md-improver|context-engineering)/.test(`${rLow} ${nLow}`)) {
    return { domain: "engineering", category: "eng_agent_dev" };
  }
  if (/(code-review|requesting-code-review|receiving-code-review|open-code-review|code-simplifier|find-bugs|review-loop|gstack|security-review|coderabbit)/.test(`${rLow} ${nLow}`)) {
    return { domain: "engineering", category: "eng_review" };
  }
  if (/(^tdd$|tdd-workflow|test-driven-development|systematic-debugging|diagnosing-bugs|debugging-and-error-recovery|^triage$|verification-before-completion|webapp-testing|playwright|agent-browser|browser-use)/.test(`${rLow} ${nLow}`)) {
    return { domain: "engineering", category: "eng_test_debug" };
  }
  if (/(git-commit|git-guardrails|using-git-worktrees|finishing-a-development-branch|gh-cli|gh-fix-ci|turborepo|nx-workspace|git-workflow|pr-writer)/.test(`${rLow} ${nLow}`)) {
    return { domain: "engineering", category: "eng_git" };
  }
  if (/(improve-codebase-architecture|domain-modeling|codebase-design|ponytail|graphify|understand-anything|api-and-interface-design|architecture-decision-records|safe-refactor)/.test(`${rLow} ${nLow}`)) {
    return { domain: "engineering", category: "eng_arch" };
  }
  if (/(vercel-react-best-practices|vercel-composition-patterns|vercel-react-view-transitions|next-best-practices|next-cache-components|modern-web-guidance|typescript-advanced-types|performance-optimization)/.test(`${rLow} ${nLow}`)) {
    return { domain: "engineering", category: "eng_frontend" };
  }
  if (/(flutter-apply-architecture|flutter-building-layouts|flutter-architecting-apps|flutter-managing-state|expo-dev-client|expo-module|expo-cicd|building-native-ui|vercel-react-native-skills|react-native-best-practices|kotlin-)/.test(`${rLow} ${nLow}`)) {
    return { domain: "engineering", category: "eng_mobile" };
  }
  if (/(fastify-best-practices|apollo-client|graphql-schema|rust-best-practices|prisma-client-api|prisma-database-setup|prisma-cli|supabase-postgres-best-practices|fastapi-templates|shopify-dev|wp-plugin-development)/.test(`${rLow} ${nLow}`)) {
    return { domain: "engineering", category: "eng_backend" };
  }

  // Design domain
  if (/(gsap|lottie|motion|animate|gesture|transition)/.test(hay)) return { domain: "design", category: "motion" };
  if (/(threejs|blender|3d|shader|floorplan|spatial|teardown)/.test(hay)) return { domain: "design", category: "spatial" };
  if (/(chart|diagram|infographic|kpi|dashboard|dataviz|archify|anatomy|mermaid)/.test(hay)) return { domain: "design", category: "dataviz" };
  if (/(a11y|accessibility|wcag|audit|critique|review|heuristic)/.test(hay)) return { domain: "design", category: "critique" };
  if (/(typography|font|color|palette|dark-mode|theme)/.test(hay)) return { domain: "design", category: "typecolor" };
  if (/(logo|brand)/.test(hay)) return { domain: "design", category: "brand" };
  if (/(poster|zine|packaging|print|canvas-design)/.test(hay)) return { domain: "design", category: "print" };
  if (/(figma|penpot|wireframe|prototype|stitch)/.test(hay)) return { domain: "design", category: "tools" };
  if (/(ios|android|flutter|expo|swiftui|mobile)/.test(hay)) return { domain: "design", category: "mobile" };
  if (/(design-system|tokens|tailwind|shadcn)/.test(hay)) return { domain: "design", category: "systems" };
  if (/(image-gen|imagegen|illustration|gpt-image|banana|algorithmic-art|image-edit)/.test(hay)) return { domain: "design", category: "image" };
  if (/(taste|unslop|aesthetic|impeccable|hallmark)/.test(hay)) return { domain: "design", category: "taste" };
  return { domain: fallbackDomain, category: fallbackCategory };
}

const candidates = new Map();

function upsertCandidate(entry) {
  if (!entry.repo || !entry.name) return;
  if (/[\s()（）+]/.test(entry.name)) return;
  const repoLow = entry.repo.toLowerCase();
  const nameLow = entry.name.toLowerCase();
  if (excludeRepos.has(repoLow) || excludeNames.has(nameLow) || NOISE_NAME_RE.test(nameLow) || NOISE_REPO_RE.test(repoLow)) return;
  if (!entry.domain || !entry.category) return;
  if (!entry.curated && entry.source !== "local_curated" && !RELEVANT_RE.test(`${entry.repo} ${entry.name}`)) return;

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
      installsText: entry.installsText || formatInstalls(entry.installs),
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
      prev.installsText = entry.installsText || formatInstalls(entry.installs);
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

function extractJsonArrayAfter(str, marker) {
  const idx = str.indexOf(marker);
  if (idx < 0) return null;
  const start = str.indexOf("[", idx + marker.length);
  if (start < 0) return null;
  let depth = 0, inStr = false, esc = false;
  for (let j = start; j < str.length; j++) {
    const ch = str[j];
    if (inStr) {
      if (esc) esc = false;
      else if (ch === "\\") esc = true;
      else if (ch === '"') inStr = false;
    } else {
      if (ch === '"') inStr = true;
      else if (ch === "[") depth++;
      else if (ch === "]") {
        depth--;
        if (depth === 0) return JSON.parse(str.slice(start, j + 1));
      }
    }
  }
  return null;
}

// ---- Source 1: skills.sh Top 600 leaderboard + /api/search queries ----
async function runSkillsShDiscovery() {
  let hitCount = 0;
  try {
    const res = await fetch("https://skills.sh/", { headers: { "User-Agent": "Mozilla/5.0 PaintSkills-Atlas" } });
    if (res.ok) {
      const html = await res.text();
      const chunks = [];
      const pushRe = /self\.__next_f\.push\(\[1,"([\s\S]*?)"\]\)/g;
      let pm;
      while ((pm = pushRe.exec(html)) !== null) {
        try { chunks.push(JSON.parse(`"${pm[1]}"`)); } catch { chunks.push(pm[1]); }
      }
      const arr = extractJsonArrayAfter(chunks.join("\n"), '"initialSkills":') || [];
      for (const it of arr) {
        if (!it?.source || !it?.skillId) continue;
        const dc = inferDomainCategory(it.source, it.skillId, it.name || "", null, null);
        if (!dc) continue;
        upsertCandidate({
          repo: it.source,
          name: it.skillId,
          domain: dc.domain,
          category: dc.category,
          installs: typeof it.installs === "number" ? it.installs : null,
          url: `https://skills.sh/${it.source}/${it.skillId}`,
          source: "skills_sh_cli",
          tags: it.isOfficial ? ["official"] : [],
        });
        hitCount++;
      }
    }
  } catch (e) {
    console.warn(`[discover:skills.sh] leaderboard fetch failed: ${e.message}`);
  }

  await mapLimit(cfg.skillsShQueries || [], 6, async (item) => {
    try {
      const r = await fetch(`https://skills.sh/api/search?q=${encodeURIComponent(item.query)}&limit=18`, {
        headers: { "User-Agent": "Mozilla/5.0 PaintSkills-Atlas" },
      });
      if (!r.ok) return;
      const j = await r.json();
      for (const it of j.skills || []) {
        if (!it?.source || !it?.skillId) continue;
        const dc = inferDomainCategory(it.source, it.skillId, item.query, item.defaultDomain, item.defaultCategory);
        if (!dc) continue;
        upsertCandidate({
          repo: it.source,
          name: it.skillId,
          domain: dc.domain,
          category: dc.category,
          installs: typeof it.installs === "number" ? it.installs : null,
          url: `https://skills.sh/${it.source}/${it.skillId}`,
          source: "skills_sh_cli",
          tags: [item.query],
        });
        hitCount++;
      }
    } catch {}
  });
  console.log(`[discover:skills.sh] parsed ${hitCount} live results from leaderboard + ${(cfg.skillsShQueries || []).length} search queries.`);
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
      if (!dc) continue;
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

// ---- Source 3: Official / Flagship Org Repo Discovery (skills.sh/official + gh tree fallback) ----
async function runOrgRepoDiscovery() {
  const officialByRepo = new Map();
  try {
    const r = await fetch("https://skills.sh/official", { headers: { "User-Agent": "Mozilla/5.0 PaintSkills-Atlas" } });
    if (r.ok) {
      const html = await r.text();
      const chunks = [];
      const pushRe = /self\.__next_f\.push\(\[1,"([\s\S]*?)"\]\)/g;
      let pm;
      while ((pm = pushRe.exec(html)) !== null) {
        try { chunks.push(JSON.parse(`"${pm[1]}"`)); } catch { chunks.push(pm[1]); }
      }
      const owners = extractJsonArrayAfter(chunks.join("\n"), '"owners":') || [];
      for (const o of owners) {
        for (const rep of o.repos || []) {
          if (rep?.repo) officialByRepo.set(rep.repo.toLowerCase(), rep.skills || []);
        }
      }
    }
  } catch {}

  let added = 0;
  await mapLimit(cfg.orgRepos || [], 5, async (org) => {
    const low = org.repo.toLowerCase();
    const offSkills = officialByRepo.get(low);
    if (Array.isArray(offSkills) && offSkills.length > 0) {
      for (const sk of offSkills.slice(0, 25)) {
        const dc = inferDomainCategory(org.repo, sk.name, sk.name, org.domain, org.category);
        if (!dc) continue;
        upsertCandidate({
          repo: org.repo,
          name: sk.name,
          domain: dc.domain,
          category: dc.category,
          installs: typeof sk.installs === "number" ? sk.installs : null,
          url: `https://skills.sh/${org.repo}/${sk.name}`,
          source: "org_repos",
        });
        added++;
      }
      return;
    }
    const skillPaths = await listRepoSkillPaths(org.repo, 40);
    for (const sp of skillPaths) {
      const parts = sp.split("/");
      const skillName = parts.length >= 2 ? parts[parts.length - 2] : org.repo.split("/")[1];
      const dc = inferDomainCategory(org.repo, skillName, sp, org.domain, org.category);
      if (!dc) continue;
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
  console.log(`[discover:org_repos] scanned ${(cfg.orgRepos || []).length} flagship repos -> ${added} entries.`);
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
          if (!dc) continue;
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
      if (!dc) continue;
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
      if (!dc) continue;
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
  const result = new Map();
  // Seed from existing github-stars.json cache first (protects against expired gh CLI token)
  if (existsSync(starsPath)) {
    try {
      const cached = JSON.parse(readFileSync(starsPath, "utf-8"));
      const repos = cached.repos || {};
      const health = cached.repoHealth || {};
      for (const [low] of repoMap.entries()) {
        if (typeof repos[low] === "number") {
          result.set(low, {
            stars: repos[low],
            forks: health[low]?.forks ?? null,
            pushedAt: health[low]?.pushedAt ?? null,
            archived: Boolean(health[low]?.archived),
            description: null,
            license: health[low]?.license ?? null,
          });
        }
      }
    } catch {}
  }

  const entries = [...repoMap.entries()].sort((a, b) => a[0].localeCompare(b[0]));
  const batchSize = 40;
  const batches = [];
  for (let i = 0; i < entries.length; i += batchSize) batches.push(entries.slice(i, i + batchSize));
  let graphqlOk = 0;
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
        graphqlOk++;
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

  // Fallback for any repo still missing stars: fetch GitHub repo page HTML ("stargazerCount")
  const missing = entries.filter(([low]) => !result.has(low));
  if (missing.length > 0) {
    let htmlOk = 0;
    await mapLimit(missing, 8, async ([low, full]) => {
      try {
        const r = await fetch(`https://github.com/${full}`, {
          headers: { "User-Agent": "Mozilla/5.0 PaintSkills-Atlas" },
        });
        if (!r.ok) return;
        const html = await r.text();
        const sm = html.match(/"stargazerCount":(\d+)/);
        if (!sm) return;
        const fm = html.match(/"forksCount":(\d+)/);
        const am = html.match(/"isArchived":(true|false)/);
        const dm = html.match(/<meta\s+name="description"\s+content="([^"]*)"/i);
        htmlOk++;
        result.set(low, {
          stars: Number(sm[1]),
          forks: fm ? Number(fm[1]) : null,
          pushedAt: null,
          archived: am ? am[1] === "true" : false,
          description: dm ? dm[1].replace(/\s*-\s*[^-]+$/, "").trim() : null,
          license: null,
        });
      } catch {}
    });
    console.log(`[discover:html-fallback] verified ${htmlOk} / ${missing.length} uncached GitHub repos.`);
  }
  console.log(`[discover:stars] verified ${result.size} / ${entries.length} unique GitHub repos (graphql=${graphqlOk}).`);
  return result;
}

runLocalAiVideosDiscovery();
// Seed curated high-signal community skills across writing/decision/gamedev/engineering
for (const item of cfg.curatedCommunitySkills || []) {
  upsertCandidate({
    repo: item.repo,
    name: item.name,
    domain: item.domain,
    category: item.category,
    summary: item.summary || null,
    url: `https://github.com/${item.repo}`,
    source: "github_search",
    curated: true,
  });
}
if (!skipCli) await runSkillsShDiscovery();
if (!skipOrg) await runOrgRepoDiscovery();
if (!skipGhSearch) await runGitHubSearchDiscovery();

const repoMap = new Map();
for (const c of candidates.values()) {
  repoMap.set(c.repo.toLowerCase(), c.repo);
}
const ghMeta = await fetchRepoStarsAndHealth(repoMap);

const minStars = cfg.minStars || 500;
const kept = [];
let droppedLow = 0;
let droppedArchived = 0;
let keptCuratedAllowlist = 0;

// Reuse previously cached summaries from discovered-skills.json
const prevSummaries = new Map();
if (existsSync(outPath)) {
  try {
    const prev = JSON.parse(readFileSync(outPath, "utf-8"));
    for (const it of Array.isArray(prev.items) ? prev.items : []) {
      if (it.id && (it.skillSummary || it.summary)) {
        prevSummaries.set(it.id, { summary: it.skillSummary || it.summary, skillPath: it.skillPath || null });
      }
    }
  } catch {}
}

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
  const prevHit = prevSummaries.get(c.id);
  kept.push({
    id: c.id,
    name: c.name,
    slug: c.slug,
    domain: c.domain,
    category: c.category,
    stars: meta.stars,
    installs: c.installs,
    installsText: c.installsText,
    summary: c.summary || prevHit?.summary || meta.description || null,
    tags: c.tags,
    url: c.url,
    gh: c.gh,
    install: c.install,
    skillPath: c.skillPath || prevHit?.skillPath || null,
    license: meta.license,
    pushedAt: meta.pushedAt,
    discoverySources: [...c.sources].sort(),
    curatedAllowlisted: isAllow,
    localNeutralDemo: c.localNeutralDemo,
  });
}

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
