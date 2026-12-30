#!/usr/bin/env node
/**
 * scripts/wire-content.mjs
 *
 * Repairs the wiring that `npm run audit-content` refuses to deploy without.
 *
 * WHY THIS EXISTS
 * The audit gates the GitHub Pages deploy, and it is right to: a pack with no
 * learning path, a news page absent from the feed or a page missing from the
 * sitemap are all invisible-to-the-user content. But the content agents create
 * files and forget the index, over and over — that pattern froze the live site
 * from 2026-07-05 to 2026-08-10, and it came back within a day of being fixed.
 * The gaps are mechanical, so repairing them should be mechanical too.
 *
 *   node scripts/wire-content.mjs            # repair in place, report what changed
 *   node scripts/wire-content.mjs --check    # report only, exit 1 if repairs are needed
 *
 * It never invents facts. Titles, excerpts and dates are read from the page
 * that already exists; exam and vendor pages come from scripts/gen-exam-pages.js,
 * which prints only what data/index.json and data/exams.json hold.
 */
import { readFileSync, writeFileSync, existsSync, readdirSync } from "node:fs";
import { execFileSync } from "node:child_process";
import path from "node:path";
import { createRequire } from "node:module";
import { fileURLToPath } from "node:url";

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const r = (p) => path.join(ROOT, p);
const read = (p) => readFileSync(r(p), "utf8");
const CHECK_ONLY = process.argv.includes("--check");
const changes = [];
const manual = [];

const dirsWithIndex = (base) =>
  existsSync(r(base))
    ? readdirSync(r(base)).filter((d) => existsSync(r(`${base}/${d}/index.html`)))
    : [];

// Redirect stubs and noindex pages are left out of feeds and sitemaps on purpose (same rule as the audit).
const { isStub, isNoindex } = createRequire(import.meta.url)("./lib/strict-audit.js");
const isExempt = (file) => { const html = read(file); return isStub(html) || isNoindex(html); };

const idx = JSON.parse(read("data/index.json"));
const availablePacks = idx.brands.flatMap((b) =>
  (b.packs || []).filter((p) => p.available !== false).map((p) => ({ ...p, brand: b })),
);

/* ---------- 1. packs without a learning path ---------- */
{
  const skipped = new Set(
    (JSON.parse(read("data/paths/_skipped.json")).reasons || []).map((x) => x.packId),
  );
  const havePath = new Set(
    readdirSync(r("data/paths"))
      .filter((f) => f.endsWith(".json") && !f.startsWith("_"))
      .map((f) => f.replace(".json", "")),
  );
  const basename = (p) => p.file.replace("free/", "").replace(".json", "");
  const missing = availablePacks.filter(
    (p) => !havePath.has(basename(p)) && !skipped.has(basename(p)),
  );
  if (missing.length) {
    changes.push(`learning paths regenerated for ${missing.length} pack(s): ${missing.map((p) => p.id).join(", ")}`);
    if (!CHECK_ONLY) execFileSync("node", [r("scripts/gen-paths.js")], { stdio: "ignore" });
  }
}

/* ---------- 2. news pages absent from the feed ---------- */
// The feed entry is derived from the page itself, so the headline and date on
// the card are the ones the page publishes — no second source of truth.
const CATEGORIES = [
  [/\b(security|cybersecurity|soc|siem|pentest|ciss?p|threat)\b/i, ["security", "Security"]],
  [/\b(kubernetes|k8s|cka|ckad|cks)\b/i, ["kubernetes", "Kubernetes"]],
  [/\b(devops|terraform|ansible|vault|docker|ci\/cd|kafka|jenkins)\b/i, ["devops", "DevOps"]],
  [/\b(network|routing|switching|ccna|ccnp|encor)\b/i, ["networking", "Networking"]],
  [/\b(ai|machine learning|genai|llm)\b/i, ["ai", "AI & Machine Learning"]],
  [/\b(aws|azure|gcp|google cloud|cloud)\b/i, ["cloud", "Cloud"]],
];
{
  const feedPath = "data/news.json";
  const feed = JSON.parse(read(feedPath));
  const have = new Set(feed.articles.map((a) => a.url.replace(/^\/news\//, "").replace(/\/$/, "")));
  const missing = dirsWithIndex("news").filter((d) => !have.has(d) && !isExempt(`news/${d}/index.html`));
  for (const slug of missing) {
    const html = read(`news/${slug}/index.html`);
    const title = (html.match(/<title>([^<]*)<\/title>/i)?.[1] ?? slug)
      .replace(/\s*\|\s*Zero Day Stories\s*$/i, "")
      .trim();
    const excerpt = (html.match(/<meta name="description" content="([^"]*)"/i)?.[1] ?? "").trim();
    const date =
      html.match(/"datePublished":\s*"(\d{4}-\d{2}-\d{2})/)?.[1] ??
      new Date().toISOString().slice(0, 10);
    const hay = `${title} ${excerpt}`;
    const [category, categoryLabel] =
      CATEGORIES.find(([re]) => re.test(hay))?.[1] ?? ["certs", "Certification Update"];
    const pack = availablePacks.find((p) => slug.includes(p.id))?.id;
    const entry = {
      id: slug,
      title,
      excerpt,
      category,
      categoryLabel,
      date,
      featured: false,
      url: `/news/${slug}/`,
      ...(pack ? { pack } : {}),
    };
    const at = feed.articles.findIndex((a) => a.date < date);
    feed.articles.splice(at === -1 ? feed.articles.length : at, 0, entry);
    changes.push(`news feed entry added: ${slug} (${category}, ${date})`);
  }
  if (missing.length && !CHECK_ONLY) {
    feed.lastUpdated = feed.articles.reduce((m, a) => (a.date > m ? a.date : m), feed.lastUpdated);
    writeFileSync(r(feedPath), JSON.stringify(feed, null, 2) + "\n");
  }
}

/* ---------- 3. exam pages: hub, vendor pages, /exams/, /exam-changes/ ---------- */
// All of them come from data/index.json and data/exams.json through one generator.
{
  const gen = r("scripts/gen-exam-pages.js");
  let stale = false;
  try {
    execFileSync("node", [gen, "--check"], { stdio: "ignore" });
  } catch {
    stale = true;
  }
  if (stale) {
    changes.push("exam pages, vendor pages and sitemap-exams.xml regenerated from the data");
    if (!CHECK_ONLY) execFileSync("node", [gen], { stdio: "inherit" });
  }
}

/* ---------- 4. pages absent from the sitemap ---------- */
{
  const sitemapPath = "sitemap.xml";
  const sitemap = read(sitemapPath);
  const listed = sitemap + (existsSync(r("sitemap-exams.xml")) ? read("sitemap-exams.xml") : "");
  const SKIP = new Set(["node_modules", "test", "scripts", "src", "functions", ".git", "data", ".github"]);
  const missing = [];
  const walk = (dir) => {
    for (const e of readdirSync(r(dir), { withFileTypes: true })) {
      if (!e.isDirectory()) continue;
      const rel = dir === "." ? e.name : `${dir}/${e.name}`;
      if (SKIP.has(e.name) || e.name.startsWith(".")) continue;
      if (existsSync(r(`${rel}/index.html`)) && !rel.startsWith("exams") && !listed.includes(`/${rel}/</loc>`) && !isExempt(`${rel}/index.html`)) missing.push(rel);
      walk(rel);
    }
  };
  walk(".");
  // brand pages are files, not directories — the audit ignores them, but a page
  // nobody links and nobody lists is a page nobody reads.
  for (const brand of idx.brands) {
    const p = `certifications/${brand.id}.html`;
    if (existsSync(r(p)) && !listed.includes(`/${p}`) && !isExempt(p)) missing.push(p);
  }
  const today = new Date().toISOString().slice(0, 10);
  const blocks = missing.map((rel) => {
    const html = existsSync(r(`${rel}/index.html`)) ? read(`${rel}/index.html`) : "";
    const lastmod = html.match(/"date(?:Published|Modified)":\s*"(\d{4}-\d{2}-\d{2})/)?.[1] ?? today;
    const priority = rel.startsWith("careers/") ? 0.85 : rel.startsWith("news/") ? 0.7 : 0.8;
    const loc = rel.endsWith(".html") ? `/${rel}` : `/${rel}/`;
    changes.push(`sitemap entry added: ${loc}`);
    return `  <url>\n    <loc>https://zerodaystories.com${loc}</loc>\n    <lastmod>${lastmod}</lastmod>\n    <changefreq>monthly</changefreq>\n    <priority>${priority}</priority>\n  </url>\n`;
  });
  if (blocks.length && !CHECK_ONLY) {
    writeFileSync(r(sitemapPath), sitemap.replace("</urlset>", blocks.join("") + "</urlset>"));
  }
}

/* ---------- report ---------- */
if (!changes.length) {
  console.log("Wiring already complete — nothing to repair.");
  process.exit(0);
}
console.log(`${CHECK_ONLY ? "Wiring repairs needed" : "Wiring repaired"} (${changes.length}):`);
for (const c of changes) console.log(`  - ${c}`);
if (manual.length) {
  console.log("\nGenerated from data, worth a human pass:");
  for (const m of manual) console.log(`  - ${m}`);
}
process.exit(CHECK_ONLY ? 1 : 0);
