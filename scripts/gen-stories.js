#!/usr/bin/env node
/**
 * scripts/gen-stories.js — writes everything about the stories from data/stories.json:
 * /stories/ (hub, one page per story, RSS feed), the four older stories under /news/, /daily/, /password/ and /how-long/.
 *
 *   node scripts/gen-stories.js [--check]     (npm run gen-stories)
 *
 * Afterwards: npm run gen-exams (homepage) and npm run gen-sitemap. Share pictures: scripts/og-stories.js.
 */
const fs = require('fs');
const path = require('path');
const P = require('./lib/story-pages.js');
const { howLongPage } = require('./lib/how-long.js');

function files() {
  const data = P.load();
  const videos = P.read('data/videos.json').videos;
  const now = new Date().toISOString();
  const out = new Map();
  for (const s of data.stories) out.set(`${P.urlOf(s).slice(1)}index.html`, P.storyPage(s, data, videos, now));
  out.set('stories/index.html', P.hubPage(data));
  out.set('stories/feed.xml', P.feed(data));
  out.set('daily/index.html', P.dailyPage(data));
  out.set('password/index.html', P.passwordPage());
  out.set('how-long/index.html', howLongPage(data));
  return out;
}

module.exports = { files };
if (require.main === module) {
  const check = process.argv.includes('--check');
  let old = 0;
  for (const [f, html] of files()) {
    const abs = path.join(P.ROOT, f);
    if (fs.existsSync(abs) && fs.readFileSync(abs, 'utf8') === html) continue;
    old++;
    if (check) { console.log(`out of date: ${f}`); continue; }
    fs.mkdirSync(path.dirname(abs), { recursive: true });
    fs.writeFileSync(abs, html);
  }
  console.log(`gen-stories: ${files().size} files, ${old} ${check ? 'out of date' : 'written'}`);
  if (check && old) process.exit(1);
}
