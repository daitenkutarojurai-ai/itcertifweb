# Zero Day Stories — Claude Project Brief

True stories of hacks, outages and bugs with playable demos, and free practice
tests for IT certifications (AWS, Azure, Cisco, CompTIA, GCP, Kubernetes, etc.). Static HTML/CSS/vanilla-JS, deployed to GitHub Pages by
`.github/workflows/static.yml`. The only server-side surface is Supabase (auth +
per-user data) — everything else is shipped as static assets.

> **Name (owner, 2026-12-30):** CertQuests became **Zero Day Stories**, https://zerodaystories.com. Stories only:
> no new exam content, no exam posts on the networks. The exam pages stay online as the "exam archive", linked
> from the footer. `certquests.com` redirects here. Kept on purpose: the repository name, `com.certquest.app`,
> the localStorage keys, the Supabase project and the `@certquests.com` ids inside calendar files.

## Site rules since the reshape (2026-12-22)

**Purpose (changed 2026-12-29):** true stories of hacks, outages and bugs that started with something
small, each with the mistake to try yourself. The practice exams stay online as an archive (see the name note above).
Reason: almost nobody found the exam pages, while the outage and hack videos did best.

- **Stories:** `data/stories.json` is the only source. `npm run gen-stories` writes `/stories/<slug>/`,
  the four older ones under `/news/<slug>/` (videos link there, so they keep that address), `/stories/`,
  its feed, `/daily/` and `/password/`. Never edit those pages by hand; a test compares them.
  A new story needs: a sourced report for every fact, `small` + `big` that read as one sentence, a
  still-life picture (one object, charcoal background, FLUX.2) in `src/assets/stories/` as `<slug>.webp` 1344 x 1088
  and `<slug>-640.webp`, its edge colour in `sea`, a demo in `src/story-demos.js` or `src/story-demos-2.js`
  (the second file is loaded only on the pages that use it), and
  `node scripts/og-stories.js` for the sharing picture. Invented names or numbers in a demo are said to be invented.
- **Daily five:** `src/daily-five.js` picks from every story date plus `extra` in `data/stories.json`.
  Adding an event changes the games to come, so add several at once. A story whose `when` is only a year stays out of the game.
- **Kinds:** hack, outage, bug and idea (shown as "Breakthroughs", for a good idea and not a mistake).
- **How long (`/how-long/`):** the chart of how fast failures happen and how long they last. Times and sources in
  `data/how-long.json`, page in `scripts/lib/how-long.js`, written by `npm run gen-stories`; then
  `node scripts/how-long-pictures.js` for the chart to download and the sharing picture.
- **Password test:** `src/password-score.js`, no dependency, nothing leaves the browser.
- **Homepage:** `scripts/lib/home-page.js`, written by `npm run gen-exams`. Stories only since 30 December 2026.
  The dominoes at the top are a Blender scene: `scripts/blender/hero-dominoes.py` (the fall is calculated
  there), then `scripts/blender/hero-files.sh`. Files in `src/assets/hero/`, player in `src/home.js`; `HIT` there
  is the second the giant lands (`LANDS` / 30). The film plays only when a visitor pushes the small one.
- **Pictures:** the objects are AI pictures and the dominoes are 3D; `/about/` says so and a test checks it.
  The About text is in `scripts/lib/tool-pages.js`: a change in `about/index.html` itself is lost at the next `gen-exams`.

- **Data first.** `data/exams.json` holds the status, dates, facts, sources and static
  question ids of each exam. `node scripts/gen-exam-pages.js` (`npm run gen-exams`) writes
  `exams/`, `exam-changes/`, `certifications/` and `sitemap-exams.xml` from it. Never edit
  those files by hand: the strict audit fails when they differ from the data.
- **Nothing is guessed.** A value we do not have is `null` and shows as "Not confirmed yet".
  Every fact needs a vendor `source_url` and a `checked_on` date. Say nothing about who wrote
  or reviewed the questions.
- **Planner topics:** every pack needs a path, `domains`, or `plan_topics` in `data/exams.json`. `plan_topics` comes
  from our own questions and is only for a pack whose vendor guide cannot be read; never show it as official.
- **Index rule** (`scripts/lib/exam-rules.js`): an `/exams/` page may be indexed only when the
  exam is live on a vendor page, the bank has 40+ questions, 20+ static questions each have an
  official source and a date, and none of them gives its answer away. Otherwise it is noindex
  and stays out of the sitemap.
- **Removed and merged pages:** `data/redirects.json` lists every old address and its target;
  `npm run gen-redirects` writes the stub pages (meta refresh, canonical, one link). Never delete a
  published page without a line there, never link to a stub, never point a stub at a stub.
- **Sitemap:** `npm run gen-sitemap` rebuilds `sitemap.xml` from the pages: no stub, no noindex
  page, no `/exams/` address. Run it last, after any page is added, removed or set to noindex.
- **Careers and compare:** text in `data/careers.json`, `data/careers-interview.json` and
  `data/comparisons/*.json`; `npm run gen-careers` and `npm run gen-compare` write the pages and
  take status and dates from `data/exams.json`. No salary, pass rate or market figure without a
  linked source.
- **Tips (`/news/`):** short guides. No exam guides: exam facts live on `/exams/`. Only indexed pages
  are in `data/news.json` (the four outages stay in it); the hub comes from `npm run gen-news-index`. Older articles that nobody has checked again are noindex with a notice.
- **Look (30 December 2026):** `src/styles/site.css`. Night, white paper, one yellow button: only the small
  thing is lit. Charcoal `#1B1E24` page heads, white content, signal yellow `#FFC53D` with dark ink for the
  main action and for the small mistake in a demo, red only for a failure. `<html class="cq-light">` for reading
  pages (new pages load only this file), `<html class="cq-dark">` for the quiz, path, profile and other practice
  pages. Colours are the `--cq-*` tokens (`-deep`, `-aqua` and `-coral` are old names); `.hero` and `.page-head`
  switch them to the dark values and `.on-paper` switches them back inside a dark area. Font: Hanken Grotesk, with
  JetBrains Mono for commands only. Cards have a 16 to 24px radius and a thin line; a soft shadow is for things that
  lift. No colour gradients, glows or vendor colours; no small capital labels; no text under 12.5px; statuses are
  tinted pills and always carry a word.
- **Logo and brand pictures:** made by `~/CertQuests/assets/zero-day-stories/make.py` (a tear-off calendar page with
  a slashed zero). `calendar-wall.webp`, behind the page heads, shows the days of real stories.
- **Older blue pictures** were turned into the night with `grade.py` in the same folder. The dominoes keep that look
  through `scripts/blender/night.cube`, which `hero-files.sh` applies. A new story picture is made on a charcoal
  background (`#1B1E24` to `#2A2D35`), one object, no blue.
- **Page head:** `page()` in `scripts/lib/chrome.js` moves the breadcrumb, title, lede, buttons and
  finder of a generated page into the dark `.page-head` by itself (`withHead`). The pages behind it are
  `src/assets/calendar-wall.webp`.
- **Header, footer, cache key:** one source, `scripts/lib/chrome.js`. Apply it with
  `node scripts/sync-header.js <folders or files>`. A footer marked `data-custom` is kept.
- **Old dark pages:** `node scripts/retheme.js <folders or files>` moves them to light and
  prints the colours it does not know. Then check contrast in a browser.
- **Before a deploy:** `npm test` and `npm run audit-content:strict` (the workflow runs both).

> ## Scope of this repo: web + responsive mobile web only
>
> This repo IS the **web product** — desktop browser and responsive mobile
> browser. Every surface lives at a URL: marketing pages, content templates
> (exams, courses, careers, comparators, stories), the quiz
> runtime (`train.html`), the learning-path map (`path.html`), the player
> profile (`profile.html`), Supabase-backed accounts, the gamification layer
> (avatar / hearts / cosmetics / daily / mascot / HUD) — all of it runs in a
> normal browser.
>
> The **Android app lives in a separate repo** and wraps a build of this
> static bundle inside Capacitor. A few small in-page hooks remain so the
> bundle behaves sensibly when loaded by that wrapper — most visibly the
> `is-app` body-class system (`src/app-mode.js` + CSS rules in `main.css`)
> and the Capacitor-aware branches in `src/auth.js`. **Treat these as
> compatibility shims, not active surfaces.** Native-only stubs like
> `src/engine/notifications.js` (local notifications) and
> `src/engine/ads.js` (AdMob) sit dormant until the wrapper activates them
> — do not develop app-shell features here.
>
> **Rules of engagement:**
> 1. Work the web — pages, responsive CSS, in-browser JS, Supabase, static
>    content. If a request needs a true native capability (push, in-app
>    purchase, store listing), it's the wrong repo.
> 2. Responsive verification is mandatory: walk every chrome / HUD / modal
>    change through 360 × 800 (phone), 768 × 1024 (tablet), 1440 × 900
>    (desktop) before reporting done.
> 3. The compatibility shims (`app-mode.js`, the `is-app` CSS rules, the
>    Capacitor branches in `auth.js`) stay in place — bump them only when
>    they break something on the web side.

## Top-level layout

```
index.html                Marketing landing — SEO entry point, install CTA
                          (heavy inline <style>, ~5000 lines).
path.html                 Duolingo-style learning-path map.
profile.html              Player profile: stats / hats / laurels / share PNG
                          + Account section (sign-out, delete-account, edit username).
train.html                Quiz runtime. ?pack=<id> alone starts the quick quiz (5 questions);
                          &mode=quick|full|study|diagnostic starts that mode;
                          &autostart= opens the mode picker; &qids= runs those questions;
                          ?brand=<id> opens the catalogue at that vendor.
reset-password.html       Supabase recovery callback page.
404.html, contact.html, privacy-policy.html, stats.html (deprecated redirect)

stories/, daily/, password/, news/,
exams/, exam-changes/, certifications/, careers/, compare/, learning/,
cheatsheets/, study-planner/, career-quiz/, leaderboard/
                          Content + tools, most produced by `scripts/gen-*.js`.
Every other folder with an index.html (old salary, tool and story sections)
                          Redirect stubs only, written from data/redirects.json.

data/free/<pack>.json     Question banks (~47 certs after CISSP expansion).
data/paths/<pack>.json    Auto-generated path definitions (40 paths).
data/paths/_index.json    Path discovery index (for /path.html grid).
data/paths/_skipped.json  Structured report: WHY each pack was skipped.
data/cosmetics.json       Hat catalog (13 hats — chapter rewards + level gates).
data/concept-library.json Hand-authored teaching primers keyed by tag
                          (45 entries — covers ~87% of concept nodes).
data/stories.json, data/index.json, data/exams.json, data/courses.json, data/comparisons/*,
data/careers.json, data/careers-interview.json, data/news.json, data/redirects.json
                          Content datasets driving the generated surfaces.
data/labs/*, data/jobs/*, data/interview/*
                          Kept for the practice code; their old pages are stubs now.

src/
  cq-core.js              BUNDLED — built from the modules below; loaded once
                          per page so chrome + auth + stats are universal.
  app-mode.js             Capacitor / standalone-PWA detection; sets
                          <html class="is-app|is-standalone|is-ios|is-android">
                          before any other module runs. Kept as a compat
                          shim for the Android wrapper (separate repo).
  a11y.js                 Focus-trap helper; auto-attaches to [role="dialog"].
  stats.js                Practice-stats reducer (XP / level / streak);
                          schema versioned (_v:1) + migrate() on load;
                          exposes window.cqDbg for gated debug logging;
                          Node-compatible: exports CommonJS in test mode.
  avatar.js               Header avatar chip, only when signed in or XP > 0.
  hearts.js               5-heart lives system, 30-min regen.
  cosmetics.js            Hat unlocks + worn-hat overlay.
  daily.js                Daily quest banner ("clear 1 node → +20 XP"),
                          on the /path.html index only.
  hud.js                  In-session quest HUD box.
  mascot-cheer.js         Floating cheer toast on level-up / unlock events.
  menu.js                 Hamburger drawer (mobile).
  mascot.js               Floating tip squid, on /path.html and /profile.html only.
  exam.js                 Exam pages: answer buttons, today line, exam finder.
  mascot-loader.js        Lazy-loads mascot.js on first interaction / 8s idle.
  path.js                 Path-map renderer + walker + confetti + chest opener;
                          Yes/No mini-game (replaces TF + match);
                          fires cq:path-progress-changed on inline completion.
  path-progress.js        Pure helper for path progress math (CJS + browser).
  yesno-prompt.js         Pure helper that synthesises Yes/No drill prompts.
  profile.js              /profile.html renderer + canvas share PNG +
                          Account section (sign-out, delete, username edit).
  onboarding.js           Goal-picker on homepage + cert search.
  app.js                  SPA shell for the quiz/training flow.
  pack-picker.js          /certifications/ pack tile renderer.

  /* Supabase accounts (loaded on path/profile/train/index) */
  auth.js                 ES module. Loads @supabase/supabase-js from
                          pinned esm.sh; exposes window.cqAuth (signUp,
                          signInWithPassword, signInWithProvider, signOut,
                          requestPasswordReset, updatePassword, etc.);
                          Capacitor-aware redirect (capacitor://localhost)
                          for the Android wrapper.
  auth-ui.js              Self-injecting header chip + tabbed sign-in/up
                          modal + Google OAuth button + account menu.
  sync.js                 Bridges localStorage ↔ Supabase tables.
                          Bootstrap (push-if-cloud-empty, pull-otherwise);
                          event-driven write-through on cq:*-changed.
  reset-password.js       Page-only — handles the /reset-password.html
                          callback: detects recovery session, posts new pw.

  /* Compat shims for the Android wrapper (separate repo). Dormant in web. */
  engine/notifications.js Local notifications (Capacitor stub).
  engine/ads.js           AdMob (Capacitor stub).

  screens/
    home.js, quiz.js, results.js
  engine/
    quizEngine.js, achievements.js, …
  styles/
    site.css              Shared look (tokens, header, drawer, footer, sign-in, exam pages).
    main.css              Mobile-shell base + auth modal/chip + reset page.
    desktop.css           Web overrides + global mobile responsive.
    onboarding.css        Goal-picker styles.
    path.css              Learning-path map + chest + Yes/No minigame.
    profile.css           Profile page + Account section + empty-state.

scripts/
  gen-paths.js            Generates data/paths/*.json from question banks.
                          Consults data/concept-library.json; falls back to
                          secondary-tag matching, then auto-derived.
  build-core.js           Concatenates cq-core.js modules. app-mode.js
                          stays at index 0 so the env flag lands early.
  gen-exam-pages.js       Exam pages, vendor pages, hub, /exam-changes/, sitemap-exams.xml.
  sync-header.js          Shared header + footer + site.css on the given pages (idempotent).
  retheme.js              Dark inline colours → light tokens on the given pages.
  audit-content.js        Wiring audit; --strict also checks sitemaps, links, exam pages.
  lib/                    chrome.js (header, footer, version), exam-rules.js, strict-audit.js.
  cert-pack-ctas.js       Only runs gen-exam-pages.js now.
  gen-compare-pages.js    /compare/ pages.
  gen-career-pages.js     /careers/ hub, roadmaps, interview pages.
  gen-news-index.js       /news/ hub (Tips); the deploy workflow runs it too.
  gen-stories.js          /stories/, /daily/, /password/ and the four outages in /news/ (--check).
  blender/                The 3D dominoes of the homepage (needs Blender 5 and ffmpeg).
  og-stories.js           Sharing pictures of the stories; needs google-chrome and ffmpeg.
  gen-redirects.js        Stub pages from data/redirects.json (--check only compares).
  gen-sitemap.js          sitemap.xml from the indexable pages (--check only compares).
  social-weekly.cjs       Weekly practice question for Facebook and Instagram; --dry-run --weeks 8
                          shows the next weeks without network, picture or post.
  audit-mobile.js         Cache-version + mobile-shell sanity check.
  …                       Other one-shot scripts (mostly content generators).

test/
  stats.test.js           33 unit tests via `node --test`.
  quizEngine.test.js      25 unit tests for the quiz engine.
  redirects.test.js       Old addresses, stubs, sitemaps, careers, compare, weekly post.

sw.js                     Service worker; bump CACHE_VERSION on deploys.
                          Stale-while-revalidate for own-origin JS/CSS
                          (versioned ?v= keys self-invalidate).
package.json              npm test / npm run gen-paths / npm run build-core
```

## Phase status (see TODO.md for details)

- **Phase 1 — Mascot 🦑** SHIPPED. Floating squid, actionable tips, lazy-load.
- **Phase 2 — Player avatar (header chip)** SHIPPED.
  - Conic-gradient XP ring, 30 stage emojis (egg → phoenix), level badge
  - Auto level-up burst animation
- **Phase 3A — Learning paths** SHIPPED. 40 paths now (CISSP unlocked).
- **Phase 3B — Game feel** SHIPPED. Mini-game reworked from broken TF/match
  into a single "Yes/No quick drill" that works with any MCQ bank.
- **Phase 3C — Profile page** SHIPPED. Plus Account section (Phase 3D R4).
- **Phase 3D — Supabase accounts** SHIPPED in 5 rounds.
  - R1: schema + RLS on 7 tables + magic-link sign-in
  - R2: email/password + Google OAuth + Capacitor detection
  - R3: localStorage ↔ Supabase sync (push-on-claim, pull-on-hydrate,
    event-driven write-through)
  - R4: profile-page Account section, username edit, GDPR self-delete
  - R5: password reset flow with `/reset-password.html` callback
- **Phase 3E — Custom SVG avatars** DEFERRED (need designer pass).
- **Phase 4 (mini-game rework + audit follow-ups)** SHIPPED — 8 rounds:
  qids wire, overflow clip, XSS escape, Yes/No drill, walker pin, confetti
  cap, schema versioning, .cta-* unification, touch targets ≥44px, etc.
- **Content** SHIPPED: concept-library (45 authored tags, 87% coverage),
  +15 CISSP scenario Qs (path unlocked), gen-paths secondary-tag matcher.
- **Quality pass** SHIPPED: a11y focus-traps, SEO on /path.html, offline
  caching, 58 unit tests (stats + quizEngine), lazy mascot, 7-module bundle.
- **Phase 4.3.2 — inline quiz engine** SHIPPED (2026-05-13). Quiz / sub-boss /
  final-boss execute inline in the bottom-sheet (`renderQuizInline()` in
  `src/path.js`) — no more `train.html` redirect.
- **Phase 4.3.6 — path-progress tests** SHIPPED (2026-05-13). Extracted
  `src/path-progress.js` (pure, Node-CommonJS + browser-global dual export),
  rewired `path.js` to delegate, +25 unit tests → 83/83 passing.
- **Phase 5 — Web polish + game-feel + IA cleanup** SHIPPED (2026-05-15).
  Canonical top-bar across all pages, stats→profile redirect, mascot
  centering, health bar with damage flash + cooldown gate (path-mode
  writes, train-mode read-only), in-session HUD on /path.html and the
  quiz runtime, IA collapse (`/train.html` bare → `/certifications/`
  with dual CTAs per pack), responsive path bottom-sheet at desktop
  sizes, chest reward stack, Yes/No drill declarative rewriter,
  per-node audit pass (incl. multi-correct quiz fix), training
  mode-picker desktop grid. The shipped batch is archived in git
  history — see commits on/around 2026-05-15.
- **Phase 6 — Authority + tools layer** MOSTLY SHIPPED (2026-05-15).
  Mostly REMOVED in the reshape of 2026-12: only the comparator, the study planner and the
  leaderboard are left, the rest are redirect stubs. History:
  13-feature batch targeting SEO + lead-gen + retention. Three
  calculators (InfraCost, Career Paths, Study Planner — client-side JS),
  eight content templates (Salary by cert/country, Cert Comparator,
  Fail Analysis, Reality Check, DevStack, PromptDungeon, ToolRadar,
  FailBase), and two engagement extensions (Streaks/Leaderboards +
  share). Introduced Cloudflare Pages Functions for live AWS pricing
  fetch + leaderboard refresh. 6.13 (Exam Radar) deferred until a
  data-collection pipeline exists. See `TODO.md` Phase 6 for the
  per-feature spec and shipped checklists.

## Critical conventions

- **ALWAYS verify on phone AND desktop** before marking a UI change done.
  Phase 4 → 5 transition was triggered by header bugs that survived a
  desktop-only pass. Default verification matrix: 360 × 800 (phone),
  768 × 1024 (tablet), 1440 × 900 (desktop). Header / footer / HUD /
  modal changes must be screenshot-checked at all three.
- **Heavy inline `<style>` in index.html** — CSS link is in `<head>` but
  inline `<style>` blocks come AFTER it in source order, so inline rules
  override external CSS via cascade. To force a global override, append
  to inline `<style id="mobile-v10-override">` at end of body.
- **`overflow-x: hidden` on html/body breaks `position: sticky`** in
  WebKit. Use `overflow-x: clip` instead (Safari 16+). Already fixed
  in `desktop.css` head.
- **Cache busting**: bump every `?v=N` in HTML + `sw.js` `PRECACHE_URLS` +
  `audit-mobile.js` `EXPECTED_VERSION` + `mascot-loader.js` `SRC` const.
  Service worker uses **stale-while-revalidate** for own-origin JS/CSS
  (safe because versioned URLs are unique cache keys per deploy). One
  source of truth — `VERSION` in `scripts/lib/chrome.js` (`139` since the dominoes).
  ```
  grep -rlE '\.(css|js)\?v=N' --include="*.html" . | \
    xargs -r sed -i -E 's#(\.(css|js))\?v=N#\1?v=N+1#g'
  sed -i -E 's/\?v=N/?v=N+1/g' sw.js src/mascot-loader.js
  sed -i "s/EXPECTED_VERSION = 'N'/EXPECTED_VERSION = 'N+1'/" scripts/audit-mobile.js
  # bump sw.js CACHE_VERSION manually with a meaningful suffix
  ```
- **One bundle, many modules**: edit individual modules in `src/*.js`,
  then run `npm run build-core` to regenerate `src/cq-core.js`. The
  build script is `scripts/build-core.js`. Bundle is checked in so
  deploys don't need a Node toolchain.
- **`cq-core.js`** is loaded once per page before page-specific scripts
  (`path.js`, `profile.js`). Order matters: a11y → stats → avatar →
  hearts → cosmetics → daily → menu. Concatenation preserves it.
- **`mascot-loader.js`** is separate from the bundle on purpose — lazy.
- **Don't break existing `::after` arrows on `.pack-tile-cta`** —
  brand subpages (comptia, servicenow) use this pseudo for their `→` glyph.
- **Button system**: `.cta-primary` / `.cta-secondary` are canonical. The
  legacy `.btn-primary` / `.btn-secondary` were removed in Round 7.
- **Auth secrets**: only the project URL + anon JWT live in browser code
  (`src/auth.js`). The `service_role` and SMTP API keys must NEVER appear
  in any shipped JS / HTML / config — they're Supabase-side only.

## Event bus (window-level CustomEvents)

```
cq:session-complete         { packId, secondsSpent, questionsAnswered,
                              correct, mode, bonusXp? }  ← quiz.js,
                              path.js inline nodes, daily.js reward
   ↓ stats.js
cq:stats-changed            { stats, leveledUp, prevLevel, hydrated? }
cq:level-up                 { stats, prevLevel, newLevel,
                              newStageEmoji, newStageName }
cq:cosmetic-unlock          { key }                      ← external trigger
cq:cosmetic-changed         { unlocked, wearing, hydrated? }
cq:heart-lost               { hearts }
cq:daily-changed            { date, progress, claimed, hydrated? }
cq:laurel-earned            { packId, score? }           ← path.js
cq:path-progress-changed    { packId, nodeId, score }    ← stats.js handshake
                                                           + path.js markComplete
cq:a11y-escape              ← a11y.js — modal owner handles close.

/* Phase 3D events */
cq:auth-changed             { session, event? }          ← auth.js
                              event ∈ SIGNED_IN | SIGNED_OUT |
                              PASSWORD_RECOVERY | TOKEN_REFRESHED | …
cq:sync-claimed             { user_id }                  ← sync.js on first sign-in
cq:sync-hydrated            { user_id }                  ← sync.js on subsequent sign-in
```

**`hydrated: true`** on the three local-state events is the sync.js
back-channel: when sync re-fires those events after a cloud pull, push
handlers must skip them to avoid an infinite round-trip.

Quiz screens dispatch `cq:session-complete` from `finishQuiz()` in
`src/screens/quiz.js`. Path-inline nodes (concept, minigame, chest)
dispatch the same event with `mode: 'path-concept' | 'path-minigame' |
'path-chest'`. Daily quest fires synthetic `cq:session-complete` with
`mode: 'daily-quest-reward'` (excluded from re-bumping the bar).

## localStorage keys

```
cq-stats-v1             { _v:1, totalSeconds, questionsAnswered, correctAnswered,
                          sessionsCount, streakDays, lastSessionDate,
                          sessionDates[60], perPack{}, bonusXp, xp, level }
                          Schema-versioned; src/stats.js migrate() runs on load.
cq-cosmetics-v1         { unlocked: string[], wearing: string|null }
cq-hearts-v1            { hearts: 0..5, lastLostAt: ms }
cq-path-progress-v1     { [packId]: { [nodeId]: { completed, completedAt, score } } }
cq-path-pending         { packId, nodeId, at } — handshake from train.html
cq-laurels-v1           [ { packId, earnedAt, score } ]
cq-daily-v1             { date, progress, claimed }
cq-profile-username     string — cached username pulled from profiles table
                          by sync.js; used by header chip + profile hero
cq-debug                '1' to enable [cq-*] console.warn output in stats.js,
                          path.js, sync.js, etc. (off in production)
cq-mobile-prompt-dismissed-at
cq-mascot-dismissed-at, cq-mascot-tip-idx
cq-sync-backlog-v1      [ { id, table, payload, conflictKeys } ] — queued
                          cloud writes that failed offline; sync.js flushes
                          them on `online` / next sign-in (capped at 300).
```

When the user is signed in, every `cq-*` key listed above (except the
ephemeral handshake / dismissal ones) is also mirrored to Supabase via
`src/sync.js`. See "Supabase schema" below.

## Supabase schema (project `certquests` / `zhxnteqtiyqnyidfkivj`)

> **Cross-repo constraint:** The native Android app (`~/certquestapp/`) uses this **same Supabase project**. Never migrate this project's schema without coordinating with `certquestapp/CLAUDE.md`. The native app added 3 tables in v0.14 (`user_spaced_repetition`, `user_active_session`, `user_settings`) that extend the 7 listed below. The web uses `cq-*` localStorage keys; the native app uses `cqn_*` — keep them separate.

Tables — all RLS-enabled, all gated by `auth.uid() = user_id`:

```
public.profiles        ↔ cq-profile-username (also auth.users metadata)
public.stats           ↔ cq-stats-v1 (full jsonb blob)
public.path_progress   ↔ cq-path-progress-v1 (one row per pack × node)
public.laurels         ↔ cq-laurels-v1 (one row per pack)
public.cosmetics       ↔ cq-cosmetics-v1
public.hearts          ↔ cq-hearts-v1
public.daily           ↔ cq-daily-v1 (one row per local day)
```

Every public.* table has `user_id uuid` referencing `auth.users(id)
ON DELETE CASCADE` — so a single delete on the auth row cleans up all
seven application tables atomically (used by `delete_my_account()`).

RPCs (SECURITY DEFINER with internal `auth.uid()` guard, executable only
by `authenticated`):

```
delete_my_account()                       → wipes all user data + auth row
update_my_username(new_username text)     → keeps profiles + metadata in sync
```

Triggers:
- `auth.users` insert → `public.handle_new_user()` → inserts `profiles` row
- `public.*` update → `public.set_updated_at()` → bumps `updated_at`

## Where to look first

- **Stats/avatar logic** → `src/stats.js`, `src/avatar.js`
- **Path generation** → `scripts/gen-paths.js`, output in `data/paths/`
- **Path UI** → `src/path.js`, `src/styles/path.css`, `path.html`
- **Profile page** → `src/profile.js`, `src/styles/profile.css`, `profile.html`
- **Quiz flow** → `src/screens/quiz.js` (the event source for stats)
- **Mobile CSS** — `src/styles/desktop.css` (despite the name, this
  is the web/desktop CSS with `@media` blocks for mobile overrides)
- **Auth** → `src/auth.js` (Supabase client + cqAuth API),
  `src/auth-ui.js` (modal + header chip), `src/sync.js` (cloud sync),
  `src/reset-password.js` + `reset-password.html` (recovery page)
- **Concept content** → `data/concept-library.json` (45 hand-authored
  tag entries). Update + `npm run gen-paths` to apply.
- **Bundle** → `src/cq-core.js` (generated; edit modules + `npm run build-core`)
- **Tests** — `npm test` (58 tests: stats + quizEngine)
- **TODO.md** — full roadmap with shipped vs. pending tickets

## Before committing

```bash
# Rebuild bundle if you edited any module in src/
npm run build-core

# Bump CSS cache version in HTML + sw.js + audit-mobile.js (single ?v=N value throughout)
grep -rlE '\.(css|js)\?v=[0-9]+' --include="*.html" . | head -3  # find the current N

# Run tests
npm test
```
