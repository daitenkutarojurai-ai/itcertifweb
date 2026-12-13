/**
 * Pre-rendered Reels (made outside this repo, e.g. the Remotion pixel-art videos) published on their scheduled day.
 * Schedule: data/shorts/scheduled-reels.json (date = UTC day; video = URL of the MP4, usually a release asset).
 * A reel is due on its date and the day after (catch-up for late runs; already-published reels are skipped).
 *
 *   node scripts/reels-scheduled.cjs --count [--date YYYY-MM-DD]   # how many reels are due (due=<n>)
 *   node scripts/reels-scheduled.cjs --out shorts-out [--date ...] # download them + write manifest.json and captions
 *
 * The output folder has the same layout as scripts/shorts-video.cjs (manifest.json, <file>.mp4, <file>.txt), so
 * scripts/shorts-publish.cjs publishes it unchanged. Needs ffprobe (duration + audio check) for --out.
 */
const fs = require("fs");
const path = require("path");
const { execFileSync } = require("child_process");

const args = process.argv.slice(2);
const arg = (n) => {
  const i = args.indexOf(`--${n}`);
  return i >= 0 ? args[i + 1] : undefined;
};
const DATE = arg("date") || new Date().toISOString().slice(0, 10);
if (!/^\d{4}-\d{2}-\d{2}$/.test(DATE)) throw new Error(`--date must be YYYY-MM-DD, got "${DATE}"`);

const schedule = JSON.parse(fs.readFileSync(path.join(__dirname, "..", "data/shorts/scheduled-reels.json"), "utf8"));
// Due: today's reels, plus yesterday's in case GitHub started the 16:00 run after midnight (it has started runs
// 6-14 h late). shorts-publish.cjs skips anything already published, so the catch-up never posts twice.
const yesterday = new Date(Date.parse(`${DATE}T00:00:00Z`) - 86400000).toISOString().slice(0, 10);
const due = schedule.reels.filter((r) => r.date === DATE || r.date === yesterday);

const output = (k, v) => {
  console.log(`${k}=${v}`);
  if (process.env.GITHUB_OUTPUT) fs.appendFileSync(process.env.GITHUB_OUTPUT, `${k}=${v}\n`);
};

async function urlOk(url) {
  try {
    return (await fetch(url, { method: "HEAD", redirect: "follow" })).ok;
  } catch {
    return false;
  }
}

const probe = (file, entries, extra = []) =>
  execFileSync("ffprobe", ["-v", "error", ...extra, "-show_entries", entries, "-of", "csv=p=0", file]).toString().trim();

async function main() {
  output("due", due.length);
  if (args.includes("--count") || !due.length) return;

  const out = path.resolve(arg("out") || "shorts-out");
  fs.mkdirSync(out, { recursive: true });
  const manifest = [];
  for (const r of due) {
    for (const k of ["file", "video", "title", "link", "caption"]) if (!r[k]) throw new Error(`${r.file || "?"}: "${k}" is missing`);
    if (r.caption.length > 2150) throw new Error(`${r.file}: caption is ${r.caption.length} chars (max 2150)`);

    const file = path.join(out, `${r.file}.mp4`);
    const res = await fetch(r.video, { redirect: "follow" });
    if (!res.ok) throw new Error(`${r.file}: download ${r.video} answered ${res.status}`);
    fs.writeFileSync(file, Buffer.from(await res.arrayBuffer()));
    fs.writeFileSync(file.replace(/\.mp4$/, ".txt"), `=== Instagram Reels / Facebook ===\n${r.caption}\n`);

    const seconds = Math.round(parseFloat(probe(file, "format=duration")) * 10) / 10;
    const voice = probe(file, "stream=index", ["-select_streams", "a"]) !== "";
    const linkOk = await urlOk(r.link);
    manifest.push({ file: `${r.file}.mp4`, slot: r.date, format: "prerendered", videoUrl: r.video, link: r.link, seconds, title: r.title, linkOk, voice });
    console.log(`✓ ${r.file}.mp4 (${(fs.statSync(file).size / 1e6).toFixed(1)} MB, ${seconds} s, audio: ${voice}, link ok: ${linkOk})`);
  }
  fs.writeFileSync(path.join(out, "manifest.json"), JSON.stringify(manifest, null, 2) + "\n");
}

main().catch((e) => {
  console.error(e);
  process.exit(1);
});
