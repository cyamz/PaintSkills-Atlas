// 逐个样例核对实战包引用的文件都在磁盘上（零依赖）。
// 核对范围：live-case.json 里 cases[].artifact 的 html_src / images / slides / files / video / poster /
// thumb / pdf、cases[].baseline.html_src、process_parts[].html_src、hero_preview.thumb；再对每个被引用的
// .html（含 v1.0 样例内联的 real.html 与 real.parts[].html）读出它里面 src / href / poster 指向的
// 同目录或子目录下的相对路径，一并核对。指向站点外（http、data 等）的不算。
// 任一缺失即列出来并非零退出。
// usage: node scripts/check-assets.mjs [skillsRoot]    缺省 skills-ir/
import { readdirSync, readFileSync, existsSync, statSync } from "node:fs";
import { join, dirname, resolve as resolvePath, relative, isAbsolute, sep } from "node:path";

const repoRoot = resolvePath(import.meta.dirname, "..");
const skillsRoot = resolvePath(process.argv[2] || join(repoRoot, "skills-ir"));
const isExternal = (v) => /^(?:[a-z][a-z0-9+.-]*:|\/\/|#)/i.test(v);
const stripSuffix = (v) => v.split(/[?#]/)[0];
const safeDecode = (v) => { try { return decodeURIComponent(v); } catch { return v; } };

// live-case.json 里指向文件的字段（值是相对样例目录的路径）
const collectRefs = (lc) => {
  const refs = [];
  const add = (v, why) => {
    if (typeof v === "string") { if (v.trim()) refs.push({ value: v.trim(), why }); return; }
    if (Array.isArray(v)) v.forEach((x, i) => add(x, `${why}[${i}]`));
  };
  for (const c of lc.cases || []) {
    const a = c.artifact || {};
    const at = `cases[${c.id}]`;
    for (const k of ["html_src", "video", "poster", "thumb", "pdf"]) add(a[k], `${at}.artifact.${k}`);
    for (const k of ["images", "slides"]) add(a[k], `${at}.artifact.${k}`);
    (a.files || []).forEach((f, i) => add(f && typeof f === "object" ? f.href : f, `${at}.artifact.files[${i}].href`));
    add(c.baseline && c.baseline.html_src, `${at}.baseline.html_src`);
    (c.process_parts || []).forEach((p, i) => add(p.html_src, `${at}.process_parts[${i}].html_src`));
  }
  add(lc.hero_preview && lc.hero_preview.thumb, "hero_preview.thumb");
  // v1.0：整份案例内联在 real 里
  const real = lc.real;
  if (real && typeof real === "object") { add(real.images, "real.images"); add(real.files, "real.files"); }
  return refs;
};

const attrRe = /\b(?:src|href|poster)\s*=\s*(?:"([^"]*)"|'([^']*)'|([^\s>"']+))/gi;
// 读一份 html 里指向本地文件的属性；baseDir 是这份 html 所在目录。
// 脚本、样式与注释里的 `x.src = …` 是运行时拼出来的，不是静态引用，先去掉再读
const skipRe = /<script\b[\s\S]*?<\/script\s*>|<style\b[\s\S]*?<\/style\s*>|<!--[\s\S]*?-->/gi;
const scanHtml = (html, baseDir, sampleDir, why, missing, stats) => {
  for (const m of html.replace(skipRe, "").matchAll(attrRe)) {
    const raw = (m[1] ?? m[2] ?? m[3] ?? "").trim();
    if (!raw || isExternal(raw)) continue;
    stats.refs += 1;
    const target = resolvePath(baseDir, safeDecode(stripSuffix(raw)));
    checkTarget(target, sampleDir, `${why} -> ${raw}`, missing);
  }
};
const checkTarget = (target, sampleDir, why, missing) => {
  const rel = relative(sampleDir, target);
  if (rel.startsWith("..") || isAbsolute(rel)) missing.push(`${why}: points outside the sample (${rel.split(sep).join("/")})`);
  else if (!existsSync(target)) missing.push(`${why}: missing ${rel.split(sep).join("/")}`);
};

const ids = readdirSync(skillsRoot).filter((name) => statSync(join(skillsRoot, name)).isDirectory()).sort();
let bad = 0;
for (const id of ids) {
  const dir = join(skillsRoot, id);
  const casePath = join(dir, "live-case.json");
  if (!existsSync(casePath)) { console.log(`[check-assets] ${id}: no live-case.json, nothing to check`); continue; }
  const lc = JSON.parse(readFileSync(casePath, "utf-8"));
  const missing = [];
  const stats = { refs: 0, html: 0 };
  const htmlBases = [];
  for (const r of collectRefs(lc)) {
    stats.refs += 1;
    const target = resolvePath(dir, safeDecode(stripSuffix(r.value)));
    checkTarget(target, dir, r.why, missing);
    if (/\.(?:html?|svg)$/i.test(r.value) && existsSync(target)) htmlBases.push({ file: target, why: r.why });
  }
  const real = lc.real;
  if (real && typeof real === "object") {
    if (typeof real.html === "string") { stats.html += 1; scanHtml(real.html, dir, dir, "real.html", missing, stats); }
    (real.parts || []).forEach((p, i) => { if (typeof p.html === "string") { stats.html += 1; scanHtml(p.html, dir, dir, `real.parts[${i}].html`, missing, stats); } });
  }
  for (const h of htmlBases) { stats.html += 1; scanHtml(readFileSync(h.file, "utf-8"), dirname(h.file), dir, h.why, missing, stats); }
  if (missing.length) {
    bad += 1;
    console.error(`[check-assets] ${id}: ${missing.length} missing`);
    for (const m of missing) console.error(`  ${m}`);
  } else console.log(`[check-assets] ${id}: ok (${stats.refs} refs, ${stats.html} html page(s) scanned)`);
}
if (bad > 0) {
  console.error(`[check-assets] ${bad} of ${ids.length} samples have missing files`);
  process.exit(1);
}
console.log(`[check-assets] all ${ids.length} samples ok`);
