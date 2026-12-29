/**
 * scripts/lib/chrome.js — the one source for the parts every page shares:
 * the cache key, the font and stylesheet links, the header, the footer and the
 * account scripts. Used by gen-exam-pages.js, sync-header.js and retheme.js.
 */
const VERSION = '138'; // the ?v= cache key of every .css / .js link on the site

const FONT_HREF = 'https://fonts.googleapis.com/css2?family=Hanken+Grotesk:wght@400..700&family=JetBrains+Mono:wght@400;600&display=swap';
const FONT_LINK = `<link rel="stylesheet" href="${FONT_HREF}" />`;
const SITE_CSS = `<link rel="stylesheet" href="/src/styles/site.css?v=${VERSION}" />`;

// Four items only. Everything else lives in the drawer (src/menu.js) and the footer.
const NAV = [
  { href: '/stories/', label: 'Stories', match: /^\/(stories|news\/(facebook-bgp|gitlab-database|aws-s3-outage|left-pad))/ },
  { href: '/daily/', label: 'Daily five', match: /^\/daily\// },
  { href: '/password/', label: 'Password test', match: /^\/password\// },
  { href: '/certifications/', label: 'Practice exams', match: /^\/(certifications|exams|exam-changes|learning)\// },
];

const FOOTER_LINKS = [
  ['Read and play', [
    ['/stories/', 'All stories'],
    ['/daily/', 'Daily five'],
    ['/password/', 'Password test'],
    ['/news/', 'Tips for everyday work'],
  ]],
  ['Practice exams', [
    ['/certifications/', 'All exams'],
    ['/exam-changes/', 'Exam changes'],
    ['/learning/', 'Courses'],
    ['/cheatsheets/', 'Cheatsheets'],
    ['/study-planner/', 'Study planner'],
  ]],
  ['Choose', [
    ['/career-quiz/', 'Which exam first?'],
    ['/careers/', 'Careers'],
    ['/compare/', 'Compare exams'],
  ]],
  ['CertQuests', [
    ['/about/', 'About'],
    ['/profile.html', 'My progress'],
    ['/contact.html', 'Contact'],
    ['/privacy-policy.html', 'Privacy'],
    ['https://play.google.com/store/apps/details?id=com.certquest.app', 'Android app'],
  ]],
];

function header(urlPath) {
  const links = NAV.map((n) => `      <a href="${n.href}"${n.match.test(urlPath) ? ' aria-current="page"' : ''}>${n.label}</a>`).join('\n');
  return `  <header class="web-header" id="cq-header">
    <a href="/" class="web-header-logo">
      <img src="/src/assets/icons/favicon-96.png?v=4" alt="" class="web-header-bolt" width="32" height="32">
      <span>CertQuests</span>
    </a>
    <nav class="web-header-links" aria-label="Main navigation">
${links}
    </nav>
  </header>`;
}

/** `extra` is HTML put above the links; such a footer is marked data-custom so sync-header.js leaves it. */
function footer({ extra = '' } = {}) {
  const cols = FOOTER_LINKS.map(([title, links]) => `      <div class="cq-footer-col">
        <p class="cq-footer-title">${title}</p>
        <ul>
${links.map(([href, label]) => `          <li><a href="${href}"${href.startsWith('http') ? ' target="_blank" rel="noopener" data-hide-in-app' : ''}>${label}</a></li>`).join('\n')}
        </ul>
      </div>`).join('\n');
  return `  <footer class="web-footer" id="cq-footer"${extra ? ' data-custom' : ''}>
${extra}    <nav class="cq-footer-cols" aria-label="Footer">
${cols}
    </nav>
    <p class="cq-footer-note">CertQuests is independent. It is not affiliated with or endorsed by the exam vendors. Exam names and codes belong to their owners.</p>
  </footer>`;
}

const ACCOUNT_SCRIPTS = `  <script src="/src/cq-core.js?v=${VERSION}" defer></script>
  <script type="module" src="/src/auth.js?v=${VERSION}"></script>
  <script src="/src/auth-ui.js?v=${VERSION}" defer></script>
  <script src="/src/sync.js?v=${VERSION}" defer></script>`;

const ICONS = `  <link rel="icon" href="/favicon.ico?v=4" sizes="any" />
  <link rel="icon" type="image/png" sizes="32x32" href="/src/assets/icons/favicon-32.png?v=4" />
  <link rel="icon" type="image/png" sizes="192x192" href="/src/assets/icons/favicon-192.png?v=4" />
  <link rel="apple-touch-icon" sizes="180x180" href="/src/assets/icons/favicon-180.png?v=4" />
  <link rel="manifest" href="/manifest.json" />`;

const FONTS = `  <link rel="preconnect" href="https://fonts.googleapis.com" />
  <link rel="preconnect" href="https://fonts.gstatic.com" crossorigin />
  ${FONT_LINK}`;

const esc = (s) => String(s == null ? '' : s)
  .replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');

/**
 * Moves the opening of a page (breadcrumb, h1, lede, main buttons, exam finder) into the dark
 * band that every page starts with. A `main` that does not open with .wrap and an h1 is left alone.
 */
const HEAD_RE = /^(\s*)<div class="wrap( reading)?">\n((?:\s*<nav class="crumbs"[^\n]*\n)?\s*<h1\b[^\n]*(?:\n\s*<p class="lede"[^\n]*)?(?:\n\s*<p(?: class="actions")?><a class="btn"[^\n]*)?(?:\n\s*<form class="finder"[\s\S]*?<\/form>)?)/;
function withHead(main) {
  const out = main.replace(HEAD_RE, (_, pad, reading = '', head) => `${pad}<section class="page-head"><div class="wrap">\n${head}\n${pad}</div></section>\n${pad}<div class="wrap${reading}">`);
  return out.replace(/(<\/div><\/section>\n)\s*<div class="wrap(?: reading)?">\s*<\/div>\n?/, '$1');
}

/**
 * A complete light page that loads only site.css. `main` is the inner HTML of <main>.
 * `sea` gives the page its own shade of deep blue (stories: the colour behind the picture).
 */
function page({ urlPath, title, description, index = true, main, ld = [], scripts = '', head = '', foot = footer(), ogImage = '/src/assets/og/og-default.png?v=1', ogType = 'website', sea = '' }) {
  const body = withHead(main);
  const url = `https://certquests.com${urlPath}`;
  return `<!DOCTYPE html>
<html lang="en" class="cq-light"${sea ? ` style="--sea:${sea}"` : ''}>
<head>
  <meta charset="UTF-8" />
  <meta name="viewport" content="width=device-width, initial-scale=1.0, viewport-fit=cover" />
  <meta name="theme-color" content="${sea || (/class="(page-head|hero)[" ]/.test(body) ? '#08263A' : '#FFFFFF')}" />
  <title>${esc(title)}</title>
  <meta name="description" content="${esc(description)}" />
  <meta name="robots" content="${index ? 'index, follow, max-snippet:-1, max-image-preview:large' : 'noindex, follow'}" />
  <link rel="canonical" href="${url}" />
  <meta property="og:type" content="${ogType}" />
  <meta property="og:site_name" content="CertQuests" />
  <meta property="og:url" content="${url}" />
  <meta property="og:title" content="${esc(title)}" />
  <meta property="og:description" content="${esc(description)}" />
  <meta property="og:image" content="https://certquests.com${ogImage}" />
  <meta name="twitter:card" content="summary_large_image" />
${ICONS}
${FONTS}
  ${SITE_CSS}
${head}${ld.map((o) => `  <script type="application/ld+json">${JSON.stringify(o).replace(/</g, '\\u003c')}</script>\n`).join('')}</head>
<body>
  <a href="#main-content" class="skip-to-main">Skip to main content</a>
${header(urlPath)}

  <main id="main-content" tabindex="-1">
${body}
  </main>

${foot}

${scripts}${ACCOUNT_SCRIPTS}
</body>
</html>
`;
}

/** Instant redirect. Canonical to the target, one visible link, no noindex. */
function redirectStub(target, label) {
  return `<!DOCTYPE html>
<html lang="en">
<head>
  <meta charset="UTF-8" />
  <meta name="viewport" content="width=device-width, initial-scale=1.0" />
  <title>${esc(label)} | CertQuests</title>
  <meta http-equiv="refresh" content="0; url=${target}" />
  <link rel="canonical" href="https://certquests.com${target}" />
</head>
<body>
  <p>This page has moved: <a href="${target}">${esc(label)}</a></p>
</body>
</html>
`;
}

module.exports = { VERSION, FONT_HREF, FONT_LINK, FONTS, SITE_CSS, ICONS, NAV, ACCOUNT_SCRIPTS, header, footer, page, redirectStub, esc };
