/**
 * scripts/lib/tool-pages.js — /about/, /career-quiz/, /study-planner/ and /cheatsheets/, built by
 * gen-exam-pages.js. Text lives here; the four index.html files are never edited by hand.
 * Each page is readable without JavaScript. The scripts are src/career-quiz.js, src/planner.js
 * and src/cheatsheets.js.
 */
const { VERSION, page, esc } = require('./chrome.js');

const js = (f) => `  <script src="/src/${f}.js?v=${VERSION}" defer></script>\n`;

/* ── Which exam first? ───────────────────────────────────────────────── */
const FIELDS = [
  ['cloud', 'Cloud: servers and services at AWS, Azure or Google'],
  ['network', 'Networks: routers, switches and connections'],
  ['linux', 'Linux: servers and the command line'],
  ['security', 'Security: protecting systems'],
  ['devops', 'DevOps: containers and automation'],
];
// field, level: [heading, first exam, other exam, careers page, its link text]
const STARTS = {
  'cloud-new': ['Cloud, new to IT', 'aws-cloud-practitioner', 'az-900', '/careers/helpdesk-to-cloud-engineer-roadmap-2026/', 'From help desk to cloud engineer'],
  'cloud-it': ['Cloud, already in IT', 'aws-saa', 'az-104', '/careers/windows-sysadmin-to-cloud-roadmap-2026/', 'From Windows administrator to cloud'],
  'network-new': ['Networks, new to IT', 'network-plus', 'ccna', '/careers/network-engineer/', 'Network engineer'],
  'network-it': ['Networks, already in IT', 'ccna', 'ccnp-encor', '/careers/network-engineer-to-security-roadmap-2026/', 'From network engineer to security'],
  'linux-new': ['Linux, new to IT', 'rhcsa', null, '/careers/sysadmin-to-sre-roadmap-2026/', 'From system administrator to SRE'],
  'linux-it': ['Linux, already in IT', 'rhcsa', 'cka', '/careers/sysadmin-to-sre-roadmap-2026/', 'From system administrator to SRE'],
  'security-new': ['Security, new to IT', 'security-plus', 'sc-900', '/careers/helpdesk-to-soc-analyst-roadmap-2026/', 'From help desk to SOC analyst'],
  'security-it': ['Security, already in IT', 'security-plus', 'ccnp-security', '/careers/network-engineer-to-security-roadmap-2026/', 'From network engineer to security'],
  'devops-new': ['DevOps, new to IT', 'docker-dca', 'terraform-associate', '/careers/qa-to-devops-roadmap-2026/', 'From software testing to DevOps'],
  'devops-it': ['DevOps, already in IT', 'terraform-associate', 'cka', '/careers/junior-to-senior-devops-roadmap-2026/', 'From junior to senior in DevOps'],
};

function quizPage(m, g) {
  const exam = new Map(m.exams.map((e) => [e.slug, e]));
  const starts = Object.entries(STARTS).filter(([, s]) => exam.has(s[1]));
  const block = ([id, [head, first, other, path, pathName]]) => {
    const e = exam.get(first), o = exam.get(other);
    const facts = new Map((e.rec.facts || []).filter((f) => f.value).map((f) => [f.key, f.value]));
    const line = [facts.get('time') && `Time: ${facts.get('time')}`, facts.get('price') && `price: ${facts.get('price')}`].filter(Boolean).join(', ');
    const domains = (e.rec.domains || []).map((d) => d.name);
    return `        <section class="start" id="start-${id}" data-start="${id}">
          <h3>${head}</h3>
          <p class="start-exam"><a href="${e.url}">${g.codes(g.title(e.rec))}</a> <span class="st st-${e.status}">${g.STATUS[e.status]}</span></p>
${e.rec.last_day && e.status === 'changing' ? `          <p>The last day for this version is ${g.time(e.rec.last_day)}. <a href="${e.url}">See what changes</a>.</p>\n` : ''}${domains.length ? `          <p>Official topics: ${esc(domains.join('; '))}.</p>\n` : ''}${line ? `          <p>${esc(line)}. <a href="${e.url}">Sources</a></p>\n` : ''}          <p class="actions"><a class="btn" href="${e.url}">Try the questions</a> <a class="btn btn-2" data-plan href="/study-planner/?pack=${encodeURIComponent(e.pack.id)}">Plan your study time</a></p>
          <p>${o ? `Other choice: <a href="${o.url}">${g.codes(g.title(o.rec))}</a>. ` : ''}Career path: <a href="${path}">${pathName}</a>.</p>
        </section>`;
  };
  const radios = (name, legend, opts) => `        <fieldset class="ask">
          <legend>${legend}</legend>
${opts.map(([v, t]) => `          <label class="pick"><input type="radio" name="${name}" value="${v}" required /> <span>${t}</span></label>`).join('\n')}
        </fieldset>`;
  const main = `    <div class="wrap reading">
      <h1>Which exam first?</h1>
      <p class="lede">One exam to start with for your field and experience, and another choice.</p>
      <form id="quiz" hidden>
${radios('field', '1. What do you want to work on?', FIELDS)}
${radios('level', '2. Where are you now?', [['new', 'New to IT'], ['it', 'Already working in IT']])}
${radios('hours', '3. How many hours a week can you study?', [['5', 'About 5'], ['10', 'About 10'], ['20', 'About 20']])}
        <p class="actions"><button class="btn" type="submit">Show my exam</button></p>
      </form>
      <section id="starts" aria-labelledby="h-starts">
        <h2 id="h-starts" tabindex="-1">A first exam for each field</h2>
        <p id="starts-note">These are our suggestions, based on the official topics of each exam. They are not vendor advice.</p>
${starts.map(block).join('\n')}
        <p class="actions" id="again" hidden><button class="btn btn-2" type="button">Change my answers</button></p>
      </section>
      <p>Not in this list? <a href="/certifications/">See all exams</a> or <a href="/compare/">compare two exams</a>.</p>
    </div>`;
  return page({
    urlPath: '/career-quiz/',
    title: 'Which IT exam first? Three questions | Zero Day Stories',
    description: 'Three questions to find a first IT certification exam in cloud, networks, Linux, security or DevOps, with the official topics, time and price of each one.',
    main,
    ld: [g.breadcrumb([['Home', '/'], ['Which exam first?', '/career-quiz/']])],
    scripts: js('career-quiz'),
  });
}

/* ── Study planner ───────────────────────────────────────────────────── */
function plannerPage(m, g) {
  const hours = new Map(m.index.brands.flatMap((b) => b.packs || []).map((p) => [p.id, p.est_hours || 0]));
  // Official topics with their weight. An exam without a weight for each topic counts them equally.
  const topics = (p) => {
    // A pack too small for a path has no other list: use its official topics, or the plan_topics from its own questions.
    const own = p.rec && !p.pathId ? (p.rec.domains.length ? p.rec.domains : (p.rec.plan_topics || []).map((name) => ({ name }))) : [];
    const d = (p.status !== 'retired' && p.exam && p.exam.rec.domains) || own;
    if (!d.length) return '';
    const w = d.map((x) => parseFloat(String(x.weight).replace("~", "")));
    const all = w.every((x) => x > 0);
    return ` data-topics="${esc(JSON.stringify(d.map((x, i) => [x.name, all ? w[i] : 1])))}"`;
  };
  const option = (p) => `              <option value="${esc(p.id)}"${p.id === 'ccna' ? ' selected' : ''} data-hours="${hours.get(p.id)}"${p.pathId ? ` data-path="${esc(p.pathId)}"` : ''}${p.exam ? ` data-url="${p.exam.url}"` : ''}${topics(p)}${p.rec && p.rec.last_day ? ` data-last="${p.rec.last_day}"` : ''}${p.status === 'retired' ? ' data-over' : ''}>${esc(p.rec ? g.title(p.rec) : p.name)}</option>`;
  const groups = m.vendors.map((v) => [v, v.packs.filter((p) => p.status !== 'retired')]).filter((x) => x[1].length);
  const over = m.packs.filter((p) => p.status === 'retired');
  const main = `    <div class="wrap">
      <h1>Study planner</h1>
      <p class="lede">Choose an exam and a date. You get a plan for each week, and a file for your calendar.</p>
    </div>
    <div class="wrap exam-cols">
      <form id="plan-form" class="exam-side plan-form" hidden>
        <div class="field">
          <label for="p-exam">Exam</label>
          <select id="p-exam">
${groups.map(([v, ps]) => `            <optgroup label="${esc(v.name)}">\n${ps.map(option).join('\n')}\n            </optgroup>`).join('\n')}
${over.length ? `            <optgroup label="Exams that are over">\n${over.map(option).join('\n')}\n            </optgroup>\n` : ''}          </select>
        </div>
        <div class="field"><label for="p-start">Start date</label><input id="p-start" type="date" required /></div>
        <div class="field"><label for="p-end">Exam date</label><input id="p-end" type="date" required /></div>
        <div class="field"><label for="p-hours">Hours a week</label><input id="p-hours" type="number" inputmode="numeric" min="1" max="60" step="1" value="10" required /></div>
        <div class="field">
          <label for="p-level">What you know already</label>
          <select id="p-level">
            <option value="beginner">Little or nothing</option>
            <option value="intermediate" selected>The basics</option>
            <option value="advanced">Most of it</option>
          </select>
        </div>
        <button class="btn" type="submit">Make my plan</button>
      </form>
      <div class="exam-main">
        <noscript><p class="notice">The planner needs JavaScript. The method below works on paper too.</p></noscript>
        <section id="plan" aria-live="polite" hidden></section>
        <section aria-labelledby="h-how">
          <h2 id="h-how">How the plan is made</h2>
          <ol>
            <li>Count the weeks until your exam.</li>
            <li>Keep the last two weeks for review and full practice exams. With fewer than four weeks, keep one.</li>
            <li>Spread the topics over the other weeks. A topic with a higher weight gets more time.</li>
            <li>Compare your hours with the total we suggest. That total is our own rough estimate, not a vendor figure.</li>
          </ol>
          <p>For an exam with its own page, the topics are the official ones. For the others, they come from our <a href="/path.html">step-by-step paths</a>, the official exam guide or our practice questions. Your plan stays in your browser and in the link you copy. We do not store it.</p>
        </section>
      </div>
    </div>`;
  return page({
    urlPath: '/study-planner/',
    title: 'Study planner for IT exams | Zero Day Stories',
    description: 'Make a week-by-week study plan for your IT exam from your exam date and hours a week, and add it to your calendar. Free, no signup.',
    main,
    ld: [g.breadcrumb([['Home', '/'], ['Study planner', '/study-planner/']])],
    head: `  <link rel="stylesheet" href="/learning/course-modules.css?v=${VERSION}" />\n`,
    scripts: js('planner'),
  });
}

/* ── Cheatsheets ─────────────────────────────────────────────────────── */
function cheatPage(sheets, g) {
  const topics = sheets.categories.map((c) => [c, sheets.entries.filter((e) => e.cat === c.id)]);
  const main = `    <div class="wrap">
      <h1>Cheatsheets</h1>
      <p class="lede">${sheets.entries.length} commands for ${topics.map(([c]) => c.name).join(', ').replace(/, ([^,]*)$/, ' and $1')}, each with a one-line explanation.</p>
      <ul class="jump">
${topics.map(([c, es]) => `        <li><a href="#${c.id}">${esc(c.name)} <span class="muted">${es.length}</span></a></li>`).join('\n')}
      </ul>
      <form class="finder" role="search" data-finder="cheat" data-unit="command" hidden>
        <label for="cheat-q">Command or task</label>
        <input id="cheat-q" type="search" autocomplete="off" spellcheck="false" placeholder="For example grep" />
        <p class="muted" role="status"></p>
      </form>
      <p class="no-hit" hidden>No command matches. Try a shorter word.</p>
${topics.map(([c, es]) => `      <section id="${c.id}" class="cheat" aria-labelledby="h-${c.id}" data-group>
        <h2 id="h-${c.id}">${esc(c.name)}</h2>
        <p>${esc(c.description)}</p>
        <dl>
${es.map((e) => `          <div id="${e.id}" data-find="${esc(`${e.cmd} ${e.desc} ${c.name}`.toLowerCase())}"><dt><code>${esc(e.cmd)}</code></dt><dd>${esc(e.desc)}${e.example ? `<span class="ex">Example: <code>${esc(e.example)}</code></span>` : ''}</dd></div>`).join('\n')}
        </dl>
      </section>`).join('\n')}
    </div>`;
  return page({
    urlPath: '/cheatsheets/',
    title: 'Cheatsheets: Linux, AWS CLI, Kubernetes, Docker, Git | Zero Day Stories',
    description: `${sheets.entries.length} commands for Linux, the AWS CLI, Kubernetes, Docker, Git and networking, each with a one-line explanation and examples to copy.`,
    main,
    ld: [g.breadcrumb([['Home', '/'], ['Cheatsheets', '/cheatsheets/']])],
    scripts: js('exam') + js('cheatsheets'),
  });
}

/* ── About ───────────────────────────────────────────────────────────── */
function aboutPage(m, g) {
  const main = `    <div class="wrap reading">
      <h1>About Zero Day Stories</h1>
      <p class="lede">True stories of hacks, bugs and very small mistakes. Each one lets you make the mistake yourself. You do not need an account.</p>
      <p>A zero day is a hole in a program that nobody has fixed yet: the people who must repair it have had zero days to do it. Some of our stories start on a day like that. This site was called CertQuests until December 2026.</p>
      <h2>The stories</h2>
      <p>Each story is built on the reports of the companies, investigators and researchers who were there. It links to them and gives the date we last checked them. When something is not proven, the story says so.</p>
      <p>The demos are simplified so that you can play them in a minute. Names and numbers that we invented for a demo are marked as invented.</p>
      <p>The pictures of objects on the stories were made with an AI image model. They are illustrations, not photos of what happened. The dominoes on the homepage are a 3D scene, and so are the small worlds in our videos.</p>
      <h2>The exam archive</h2>
      <p>Before the stories, this site offered free practice tests for IT exams. They are still here, in the <a href="/certifications/">exam archive</a>, and still free.</p>
      <h2>The exam questions</h2>
      <p>Our question banks are made by a certified IT professional. We use AI tools to help correct and update some questions.</p>
      <p>On exam pages, each question links to the official documentation it was checked against. The date of the check is next to the link.</p>
      <p>The full quizzes hold more questions than the exam pages. Many of those do not show a source yet.</p>
      <p>These are practice questions. They are not real exam questions, and a good score here does not promise a pass.</p>
      <h2>Exam status and facts</h2>
      <p>An exam page says if you can still book the exam, when it ends and what replaces it. Each fact links to where we found it. A fact we could not confirm says so.</p>
      <p>We last checked on ${g.time(m.today)}. Vendors can change an exam at any time, so look at their page before you book. <a href="/exam-changes/">See which exams we checked</a>.</p>
      <h2>Found a mistake?</h2>
      <p>Each question on an exam page has a link to report an error. You can also <a href="/contact.html">write to us</a>. Name the exam and the question, and add a link to the documentation if you have one. For a story, tell us which one and where you read otherwise.</p>
      <h2>Independence</h2>
      <p>Zero Day Stories is not connected to the vendors whose exams it covers. Exam names and codes belong to their owners.</p>
      <h2>Accounts and data</h2>
      <p>Without an account, your progress stays in your browser. With an account, it also follows you to other devices. The <a href="/privacy-policy.html">privacy policy</a> has the details.</p>
    </div>`;
  return page({
    urlPath: '/about/',
    title: 'About Zero Day Stories: how we check a true story',
    description: 'Where the true stories on Zero Day Stories come from, how we check them, which pictures are made with AI, and how to report a mistake.',
    main,
    ld: [g.breadcrumb([['Home', '/'], ['About', '/about/']])],
  });
}

module.exports = { quizPage, plannerPage, cheatPage, aboutPage, STARTS };
