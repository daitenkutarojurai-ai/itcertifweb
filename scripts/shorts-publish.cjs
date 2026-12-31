/**
 * Publishes the videos rendered by scripts/shorts-video.cjs as Reels on the "Zero Day Stories" Facebook page and
 * Instagram @zerodaystoriescom (same secrets as social-weekly: FB_ACCESS_TOKEN = page token, FB_PAGE_ID, IG_USER_ID).
 *
 *   node scripts/shorts-publish.cjs --dir shorts-out [--dry-run] [--only fb|ig] [--fb-video <id>] [--allow-silent]
 *   node scripts/shorts-publish.cjs --check          # token rights only, nothing is published
 *
 * Direct file upload (Graph API resumable upload): no public URL to host. Caption: the
 * "Instagram Reels / Facebook" section of each video's .txt. Not published: a video whose link did not answer
 * 200 at render time (manifest.linkOk = false), a video without voice (unless --allow-silent), and on
 * Facebook a video longer than 90 s (Reels API limit). Locally .env.local is read if present.
 *
 * Safety (added 2026-12-01 after the same reel went out three times on Facebook and Instagram refused the repeats):
 * - a platform is skipped when one of its 30 latest posts already has the same caption, so late, repeated or
 *   manual runs never publish twice;
 * - Instagram gets a strictly in-spec copy (yuv420p limited range, AAC 128 kbps 48 kHz, no edit list, faststart),
 *   a second direct attempt with a fresh container, then the Facebook copy as a last resort.
 * - Instagram first fetches the video from a public URL (video_url) when there is one (2026-12-13, Linear HQ-6):
 *   the direct (rupload) upload answers "400 ProcessingFailedError" for most videos longer than ~45 s on these
 *   accounts and the bytes never arrive, while video_url takes the same 53 s and 88 s files. The URL is the
 *   manifest's videoUrl (pre-rendered reels: their release asset) or, in GitHub Actions, the Instagram copy put
 *   for a moment on the "ig-staging" release (needs GH_TOKEN with contents: write), removed after publishing.
 */
const fs = require("fs");
const path = require("path");
const { execFileSync } = require("child_process");

const ROOT = process.cwd();
const GRAPH = "https://graph.facebook.com/v21.0";
const args = process.argv.slice(2);
const arg = (n) => {
  const i = args.indexOf(`--${n}`);
  return i >= 0 ? args[i + 1] : undefined;
};
const DRY = args.includes("--dry-run");
const ONLY = arg("only");

if (fs.existsSync(path.join(ROOT, ".env.local"))) {
  for (const line of fs.readFileSync(path.join(ROOT, ".env.local"), "utf8").split(/\r?\n/)) {
    const m = line.match(/^([A-Z_]+)=(.*)$/);
    if (m && !process.env[m[1]]) process.env[m[1]] = m[2].trim();
  }
}
const token = process.env.FB_ACCESS_TOKEN || "";
const page = process.env.FB_PAGE_ID || "";
const ig = process.env.IG_USER_ID || "";

async function graph(p, params, method = "POST") {
  const body = new URLSearchParams({ ...params, access_token: token });
  const res = method === "GET" ? await fetch(`${GRAPH}/${p}?${body}`) : await fetch(`${GRAPH}/${p}`, { method, body });
  const j = await res.json();
  if (!res.ok || j.error) throw new Error(`Graph ${p}: ${JSON.stringify(j.error || j).slice(0, 400)}`);
  return j;
}

async function upload(url, file) {
  const res = await fetch(url, {
    method: "POST",
    headers: { Authorization: `OAuth ${token}`, offset: "0", file_size: String(fs.statSync(file).size) },
    body: fs.readFileSync(file),
  });
  const j = await res.json().catch(() => ({}));
  if (!res.ok || j.error) throw new Error(`upload ${res.status}: ${JSON.stringify(j).slice(0, 300)}`);
}

let lastFbVideo = arg("fb-video") || null;
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

// ─── Already published? ───────────────────────────────────────────────────────
const norm = (s) => String(s || "").replace(/\s+/g, " ").trim().slice(0, 300);
async function alreadyPublished(key, cap) {
  const want = norm(cap);
  try {
    const r =
      key === "fb"
        ? await graph(`${page}/video_reels`, { fields: "description", limit: "30" }, "GET")
        : await graph(`${ig}/media`, { fields: "caption", limit: "30" }, "GET");
    return (r.data || []).some((x) => norm(key === "fb" ? x.description : x.caption) === want);
  } catch (e) {
    console.warn(`duplicate check unavailable on ${key} (${String(e).slice(0, 160)}): publishing anyway`);
    return false;
  }
}

// ─── Instagram-safe copy ──────────────────────────────────────────────────────
function igSafeCopy(file) {
  const out = file.replace(/\.mp4$/, ".ig.mp4");
  try {
    execFileSync("ffmpeg", [
      "-v", "error", "-y", "-i", file,
      "-c:v", "libx264", "-preset", "medium", "-crf", "20", "-profile:v", "high", "-level", "4.1",
      "-pix_fmt", "yuv420p", "-color_range", "tv", "-colorspace", "bt709", "-color_primaries", "bt709", "-color_trc", "bt709",
      "-r", "30", "-g", "60", "-keyint_min", "60", "-sc_threshold", "0",
      "-c:a", "aac", "-b:a", "128k", "-ar", "48000", "-ac", "2",
      "-movflags", "+faststart", "-use_editlist", "0", out,
    ]);
    return out;
  } catch (e) {
    console.warn(`ffmpeg unavailable or failed (${String(e).slice(0, 120)}): uploading the original to Instagram`);
    return file;
  }
}

async function facebookReel(file, caption) {
  const start = await graph(`${page}/video_reels`, { upload_phase: "start" });
  await upload(start.upload_url || `https://rupload.facebook.com/video-upload/v21.0/${start.video_id}`, file);
  await graph(`${page}/video_reels`, { upload_phase: "finish", video_id: start.video_id, video_state: "PUBLISHED", description: caption });
  lastFbVideo = start.video_id;
  return `https://www.facebook.com/reel/${start.video_id}`;
}

// Public URL of the video hosted by Facebook (fallback source for Instagram).
async function fbVideoSource(id) {
  for (let i = 0; i < 60; i++) {
    const v = await graph(id, { fields: "source,status" }, "GET").catch(() => ({}));
    if (v.source) return v.source;
    await new Promise((r) => setTimeout(r, 5000));
  }
  throw new Error(`Facebook video ${id}: source never became available`);
}

async function igWait(id) {
  for (let i = 0; i < 72; i++) {
    const s = await graph(id, { fields: "status_code,status" }, "GET");
    if (s.status_code === "FINISHED") return;
    if (s.status_code === "ERROR" || s.status_code === "EXPIRED") throw new Error(`Instagram rejected the video: ${s.status}`);
    await new Promise((r) => setTimeout(r, 5000));
  }
  throw new Error("Instagram: processing took too long");
}

// Public URL for Instagram's video_url: the given one, else the file staged on the "ig-staging" release.
const STAGING = "ig-staging";
function stagePublic(file) {
  const repo = process.env.GITHUB_REPOSITORY;
  if (!repo || !(process.env.GH_TOKEN || process.env.GITHUB_TOKEN)) return null;
  try {
    try {
      execFileSync("gh", ["release", "view", STAGING, "-R", repo], { stdio: "ignore" });
    } catch {
      execFileSync("gh", ["release", "create", STAGING, "-R", repo, "--prerelease", "--title", "Instagram staging (temporary files)",
        "--notes", "Videos put here for a few minutes so Instagram can fetch them (video_url), then removed. See scripts/shorts-publish.cjs."]);
    }
    execFileSync("gh", ["release", "upload", STAGING, file, "--clobber", "-R", repo]);
    return `https://github.com/${repo}/releases/download/${STAGING}/${path.basename(file)}`;
  } catch (e) {
    console.warn(`could not stage ${path.basename(file)} on the ${STAGING} release (${String(e).slice(0, 160)})`);
    return null;
  }
}
function unstage(file) {
  try {
    execFileSync("gh", ["release", "delete-asset", STAGING, path.basename(file), "-y", "-R", process.env.GITHUB_REPOSITORY], { stdio: "ignore" });
  } catch {}
}

async function instagramReel(file, caption, v = {}) {
  const safe = igSafeCopy(file);
  const errors = [];
  let id;
  const staged = v.videoUrl ? null : stagePublic(safe);
  const url = v.videoUrl || staged;
  if (url) {
    try {
      const c = await graph(`${ig}/media`, { media_type: "REELS", video_url: url, caption, share_to_feed: "true", thumb_offset: "1500" });
      await igWait(c.id);
      id = c.id;
    } catch (e) {
      errors.push(`video_url: ${String(e).slice(0, 160)}`);
      console.warn(`Instagram video_url upload failed (${String(e).slice(0, 160)}), trying the direct upload`);
    }
  }
  if (staged) unstage(safe);
  // Two direct uploads, each with a fresh container (Meta's advice for unknown upload errors), then the copy
  // already published on Facebook (the sister project's direct upload answered ProcessingFailedError on 2026-11-26).
  for (let attempt = 1; attempt <= 2 && !id; attempt++) {
    try {
      const c = await graph(`${ig}/media`, { media_type: "REELS", upload_type: "resumable", caption, share_to_feed: "true", thumb_offset: "1500" });
      await upload(c.uri || `https://rupload.facebook.com/ig-api-upload/v21.0/${c.id}`, safe);
      await igWait(c.id);
      id = c.id;
    } catch (e) {
      errors.push(`direct #${attempt}: ${String(e).slice(0, 160)}`);
      console.warn(`Instagram direct upload #${attempt} failed (${String(e).slice(0, 160)})`);
      if (attempt === 1) await sleep(60000);
    }
  }
  if (!id && lastFbVideo) {
    try {
      console.warn(`falling back on Facebook video ${lastFbVideo}`);
      const c = await graph(`${ig}/media`, { media_type: "REELS", video_url: await fbVideoSource(lastFbVideo), caption, share_to_feed: "true", thumb_offset: "1500" });
      await igWait(c.id);
      id = c.id;
    } catch (e) {
      errors.push(`via Facebook: ${String(e).slice(0, 160)}`);
    }
  }
  if (!id) throw new Error(errors.join(" | "));
  const m = await graph(`${ig}/media_publish`, { creation_id: id });
  const info = await graph(m.id, { fields: "permalink" }, "GET");
  return info.permalink;
}

function caption(txt) {
  const m = txt.split("=== Instagram Reels / Facebook ===")[1];
  return (m || txt).trim().slice(0, 2150);
}

const summary = (s) => {
  console.log(s);
  if (process.env.GITHUB_STEP_SUMMARY) fs.appendFileSync(process.env.GITHUB_STEP_SUMMARY, s + "\n");
};

async function main() {
  if (!token || !page || !ig) throw new Error("FB_ACCESS_TOKEN, FB_PAGE_ID and IG_USER_ID are required");
  if (args.includes("--check")) {
    const p = await graph(page, { fields: "name,id" }, "GET");
    const a = await graph(ig, { fields: "username,id" }, "GET");
    summary(`Token OK: page "${p.name}" (${p.id}), Instagram @${a.username} (${a.id})`);
    return;
  }
  const dir = path.resolve(arg("dir") || "shorts-out");
  const manifest = JSON.parse(fs.readFileSync(path.join(dir, "manifest.json"), "utf8"));
  let failures = 0;
  for (const v of manifest) {
    const file = path.join(dir, v.file);
    const cap = caption(fs.readFileSync(file.replace(/\.mp4$/, ".txt"), "utf8"));
    if (!v.linkOk) {
      summary(`⏭ ${v.file}: link ${v.link} not verified at render time, not published`);
      continue;
    }
    if (!v.voice && !args.includes("--allow-silent")) {
      summary(`⏭ ${v.file}: rendered without voice, not published`);
      failures++;
      continue;
    }
    if (DRY) {
      summary(`dry-run ${v.file} (${(fs.statSync(file).size / 1e6).toFixed(1)} MB, ${v.seconds} s)\n\n${cap}\n`);
      continue;
    }
    summary(`## ${v.title}`);
    for (const [key, name, fn] of [["fb", "Facebook", facebookReel], ["ig", "Instagram", instagramReel]]) {
      if (ONLY && ONLY !== key) continue;
      if (key === "fb" && v.seconds > 90) {
        summary(`- Facebook: skipped (${v.seconds} s, Reels API limit is 90 s)`);
        continue;
      }
      if (await alreadyPublished(key, cap)) {
        summary(`- ${name}: already published with this caption, skipped`);
        continue;
      }
      try {
        summary(`- ${name}: ${await fn(file, cap, v)}`);
      } catch (e) {
        failures++;
        summary(`- ${name}: FAILED ${String(e).slice(0, 400)}`);
      }
    }
  }
  if (failures) process.exit(1);
}

main().catch((e) => {
  console.error(e);
  process.exit(1);
});
