/**
 * Weekly Facebook + Instagram post (page "Zero Day Stories", @zerodaystoriescom): one practice question.
 * Run by .github/workflows/social-weekly.yml; by hand:
 *   node scripts/social-weekly.cjs --dry-run [--week N] [--weeks N]
 *
 * --dry-run  writes the caption and the drawing (SVG) to social-out/. No network, no paid image,
 *            nothing is posted. --weeks N shows N weeks in a row.
 * --week N   uses ISO week N: this one, or the next time it comes round.
 *
 * The packs rotate week by week. An exam that is over, or not in data/index.json, is skipped:
 * status and dates come from data/exams.json. The link is the exam page when it may be indexed,
 * otherwise the practice test. Background: OpenAI picture with no text at all (image models
 * garble words); the question is drawn as SVG by sharp.
 *
 * Env: FB_ACCESS_TOKEN (page token), FB_PAGE_ID, IG_USER_ID, OPENAI_API_KEY.
 * Locally .env.local is read if present. Needs `sharp` to publish (the workflow installs it).
 */
const fs = require("fs");
const path = require("path");
const { loadModel, title } = require("./gen-exam-pages.js");
const { effectiveStatus } = require("./lib/exam-rules.js");
const { fileFor, isStub } = require("./lib/strict-audit.js");

const ROOT = path.resolve(__dirname, "..");
const SITE = "https://zerodaystories.com";
const GRAPH = "https://graph.facebook.com/v21.0";
const args = process.argv.slice(2);
const DRY = args.includes("--dry-run");
const num = (flag) => { const i = args.indexOf(flag); return i === -1 ? null : Number(args[i + 1]); };

if (!DRY && fs.existsSync(path.join(ROOT, ".env.local"))) {
  for (const line of fs.readFileSync(path.join(ROOT, ".env.local"), "utf8").split(/\r?\n/)) {
    const m = line.match(/^([A-Z_]+)=(.*)$/);
    if (m && !process.env[m[1]]) process.env[m[1]] = m[2].trim();
  }
}

// Biggest, most searched banks first; question posts rotate through them.
const QUESTION_PACKS = ["aws-clf-c02", "az-900", "aws-saa-c03", "ccna", "comptia-security-plus", "sc-900", "cka", "az-104", "gcp-ace", "comptia-network-plus", "az-305", "ccnp-encor"];

const esc = (s) => String(s).replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;");
const tag = (s) => "#" + s.replace(/[^A-Za-z0-9]/g, "");

function isoWeek(d) {
  const t = thursday(d);
  const y0 = new Date(Date.UTC(t.getUTCFullYear(), 0, 1));
  return Math.ceil(((t - y0) / DAY + 1) / 7);
}

function wrap(text, max) {
  const lines = [];
  let cur = "";
  for (const w of text.split(/\s+/)) {
    if ((cur + " " + w).trim().length > max) { if (cur) lines.push(cur); cur = w; } else cur = (cur + " " + w).trim();
  }
  if (cur) lines.push(cur);
  return lines;
}

async function urlOk(url) {
  try { return (await fetch(url, { method: "HEAD", redirect: "follow" })).ok; } catch { return false; }
}

/** Does the link lead to a real page of this repo (not a stub), and does its pack exist? */
function linkProblem(link, model) {
  const u = new URL(link);
  const f = fileFor(ROOT, u.pathname);
  if (!f) return `no page at ${u.pathname}`;
  if (isStub(fs.readFileSync(path.join(ROOT, f), "utf8"))) return `${u.pathname} is a redirect`;
  const pack = u.searchParams.get("pack");
  return pack && !model.byPack.has(pack) ? `unknown pack ${pack}` : null;
}

const DAY = 86400000;
const iso = (d) => d.toISOString().slice(0, 10);
/** Thursday of the ISO week of `d`, in UTC. The workflow posts on Thursdays. */
function thursday(d) {
  const t = new Date(Date.UTC(d.getUTCFullYear(), d.getUTCMonth(), d.getUTCDate()));
  t.setUTCDate(t.getUTCDate() + 4 - (t.getUTCDay() || 7));
  return t;
}
/** The Thursday to post for: this week, or the next week that has ISO number `week`. */
function postDate(week, now = new Date()) {
  let t = thursday(now);
  if (week === null) return t;
  for (let i = 0; i < 54 && isoWeek(t) !== week; i++) t = new Date(t.getTime() + 7 * DAY);
  if (isoWeek(t) !== week) throw new Error(`--week ${week}: no such week in the next year`);
  return t;
}
/** Weeks counted from 1970, so the rotation does not jump at the end of a year. */
const weekCount = (t) => Math.floor(t.getTime() / (7 * DAY));

const SANS = "DejaVu Sans, Segoe UI, Arial, sans-serif";
const W = 1080, H = 1350;
const frame = (badge, P) => `
  <defs>
    <linearGradient id="fade" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#06080f" stop-opacity="0"/><stop offset="1" stop-color="#06080f"/></linearGradient>
    <linearGradient id="brand" x1="0" y1="0" x2="1" y2="0"><stop offset="0" stop-color="#3b82f6"/><stop offset="0.5" stop-color="#a855f7"/><stop offset="1" stop-color="#fbbf24"/></linearGradient>
  </defs>
  <rect x="0" y="${H - P - 160}" width="${W}" height="160" fill="url(#fade)"/>
  <rect x="0" y="${H - P}" width="${W}" height="${P}" fill="#06080f"/>
  <rect x="0" y="${H - 14}" width="${W}" height="14" fill="url(#brand)"/>
  <rect x="64" y="64" rx="26" width="${badge.length * 17 + 56}" height="58" fill="#06080f" fill-opacity="0.85" stroke="#3b82f6" stroke-width="2"/>
  <text x="90" y="103" font-family="${SANS}" font-size="28" font-weight="700" fill="#93c5fd">${esc(badge)}</text>
  <text x="64" y="${H - 52}" font-family="${SANS}" font-size="38" font-weight="800" fill="#FFFFFF">zerodaystories.com</text>`;

/** The question for the week of `date`. An exam must still be bookable a week later. */
function questionPost(date, model) {
  const n = weekCount(date);
  const safe = iso(new Date(date.getTime() + 7 * DAY));
  // A pack that cannot be used is replaced by one five places further, not by next week's.
  for (let i = 0; i < QUESTION_PACKS.length; i++) {
    const pack = model.byPack.get(QUESTION_PACKS[(n + i * 5) % QUESTION_PACKS.length]);
    if (!pack || !["live", "changing"].includes(effectiveStatus(pack.rec, safe))) continue;
    const { rec } = pack;
    if (rec.bank_version && rec.bank_version !== rec.version) continue;
    const qs = pack.bank.filter((q) =>
      Array.isArray(q.options) && q.options.length === 4 && Number.isInteger(q.correct) && q.explanation &&
      q.question.length <= 240 && q.options.every((o) => o.length <= 70) && !/which of the following .* not/i.test(q.question));
    if (!qs.length) continue;
    const q = qs[(Math.floor(n / QUESTION_PACKS.length) * 7 + i) % qs.length];
    const L = "ABCD";
    const name = title(rec);
    const link = pack.exam && pack.exam.indexable ? `${SITE}${pack.exam.url}` : `${SITE}/train.html?pack=${pack.id}&mode=quick`;
    const problem = linkProblem(link, model);
    if (problem) { console.error(`${pack.id}: ${problem}, skipped`); continue; }
    const caption = `${name}: question of the week

${q.question}

${q.options.map((o, k) => `${L[k]}) ${o}`).join("\n")}

Your answer in the comments.
.
.
.
Answer: ${L[q.correct]}) ${q.options[q.correct]}
${q.explanation}

${pack.count} free practice questions, no account needed: ${link.replace("https://", "")}

${tag(rec.vendor || pack.id)} ${tag(pack.id)} #ITcertification #examprep #learnIT`;
    const qLines = wrap(q.question, 44);
    const P = 640;
    const top = H - P + 70;
    const svg = `<svg width="${W}" height="${H}" xmlns="http://www.w3.org/2000/svg">${frame("Question of the week", P)}
      <text x="64" y="${top}" font-family="${SANS}" font-size="30" font-weight="700" fill="#fbbf24">${esc(name)}</text>
      ${qLines.map((l, k) => `<text x="64" y="${top + 58 + k * 44}" font-family="${SANS}" font-size="36" font-weight="700" fill="#FFFFFF">${esc(l)}</text>`).join("")}
      ${q.options.map((o, k) => `<text x="64" y="${top + 82 + qLines.length * 44 + k * 52}" font-family="${SANS}" font-size="30" fill="#CBD5E1"><tspan font-weight="800" fill="#93c5fd">${L[k]}</tspan>  ${esc(o)}</text>`).join("")}
      <text x="${W - 64}" y="${H - 52}" text-anchor="end" font-family="${SANS}" font-size="28" fill="#94a3b8">Answer in the caption</text></svg>`;
    return { kind: "question", pack: pack.id, status: effectiveStatus(rec, safe), caption, link, svg, P, prompt: `Abstract futuristic illustration of cloud computing and networking: glowing server racks, network nodes and data streams connected by light, dark navy background with electric blue, violet and gold accents, cinematic depth, clean modern digital art. Absolutely no text, no letters, no numbers, no logos, no screens with writing.` };
  }
  return null;
}

async function makeImage(post, outDir) {
  const sharp = require("sharp");
  const res = await fetch("https://api.openai.com/v1/images/generations", {
    method: "POST",
    headers: { Authorization: `Bearer ${process.env.OPENAI_API_KEY}`, "Content-Type": "application/json" },
    body: JSON.stringify({ model: "gpt-image-2", prompt: post.prompt, size: "1024x1536", quality: "high", n: 1 }),
  });
  const j = await res.json();
  if (!res.ok) throw new Error(`OpenAI: ${JSON.stringify(j.error || j)}`);
  const bg = await sharp(Buffer.from(j.data[0].b64_json, "base64")).resize(W, H - post.P + 120, { fit: "cover", position: "top" }).toBuffer();
  const file = path.join(outDir, `${post.kind}.jpg`);
  await sharp({ create: { width: W, height: H, channels: 3, background: "#06080f" } })
    .composite([{ input: bg, top: 0, left: 0 }, { input: Buffer.from(post.svg), top: 0, left: 0 }])
    .jpeg({ quality: 90 })
    .toFile(file);
  return file;
}

async function graph(p, body) {
  const res = await fetch(`${GRAPH}/${p}`, { method: "POST", body });
  const j = await res.json();
  if (!res.ok || j.error) throw new Error(`Graph ${p}: ${JSON.stringify(j.error || j)}`);
  return j;
}

async function publish(post, file) {
  const token = process.env.FB_ACCESS_TOKEN, page = process.env.FB_PAGE_ID, ig = process.env.IG_USER_ID;
  const fd = new FormData();
  fd.append("source", new Blob([fs.readFileSync(file)], { type: "image/jpeg" }), "post.jpg");
  fd.append("message", post.caption);
  fd.append("access_token", token);
  const photo = await graph(`${page}/photos`, fd);
  const info = await (await fetch(`${GRAPH}/${photo.id}?fields=images&access_token=${token}`)).json();
  const imageUrl = info.images.sort((a, b) => b.width - a.width)[0].source;
  const container = await graph(`${ig}/media`, new URLSearchParams({ image_url: imageUrl, caption: post.caption, access_token: token }));
  for (let i = 0; i < 30; i++) {
    const s = await (await fetch(`${GRAPH}/${container.id}?fields=status_code&access_token=${token}`)).json();
    if (s.status_code === "FINISHED") break;
    if (s.status_code === "ERROR") throw new Error("Instagram rejected the image");
    await new Promise((r) => setTimeout(r, 3000));
  }
  const media = await graph(`${ig}/media_publish`, new URLSearchParams({ creation_id: container.id, access_token: token }));
  const igInfo = await (await fetch(`${GRAPH}/${media.id}?fields=permalink&access_token=${token}`)).json();
  return { facebook: `https://www.facebook.com/${(photo.post_id || photo.id).replace("_", "/posts/")}`, instagram: igInfo.permalink };
}

async function main() {
  const model = loadModel();
  const outDir = path.join(ROOT, "social-out");
  const start = postDate(num("--week"));
  fs.mkdirSync(outDir, { recursive: true });

  if (DRY) {
    for (let i = 0; i < (num("--weeks") || 1); i++) {
      const date = new Date(start.getTime() + i * 7 * DAY);
      const post = questionPost(date, model);
      if (!post) throw new Error(`no valid post for ${iso(date)}`);
      const base = path.join(outDir, `${iso(date)}-${post.pack}`);
      fs.writeFileSync(`${base}.txt`, post.caption);
      fs.writeFileSync(`${base}.svg`, post.svg);
      console.log(`week ${isoWeek(date)} (${iso(date)}) · ${post.pack} · ${post.status} · ${post.link}\n\n${post.caption}\n`);
    }
    console.log("dry-run: nothing published, no picture made");
    return;
  }

  const week = isoWeek(start);
  const post = questionPost(start, model);
  if (!post) throw new Error("no valid post for this week");
  if (!(await urlOk(post.link))) throw new Error(`${post.link} does not answer`);
  const file = await makeImage(post, outDir);
  fs.writeFileSync(path.join(outDir, `${post.kind}.txt`), post.caption);
  const r = await publish(post, file);
  const result = `Facebook: ${r.facebook}\nInstagram: ${r.instagram}`;
  console.log(`week ${week} · ${post.pack} · ${post.link}\n\n${post.caption}\n\n${result}`);
  if (process.env.GITHUB_STEP_SUMMARY) {
    fs.appendFileSync(process.env.GITHUB_STEP_SUMMARY, `## Week ${week} post (${post.pack})\n\n${result.replace(/\n/g, "  \n")}\n\n\`\`\`\n${post.caption}\n\`\`\`\n`);
  }
}

module.exports = { QUESTION_PACKS, questionPost, postDate, isoWeek, linkProblem };
if (require.main === module) main().catch((e) => { console.error(e.message || e); process.exit(1); });
