/**
 * src/home.js — the homepage. Everything on the page can be read and used without this file; it adds
 *  - the fall of the dominoes at the top, when somebody pushes the small one
 *  - answers under the search field, from data/index.json (retired codes included)
 *  - a "continue" line for someone who has practised here before
 *  - the newsletter form
 * It reads the existing localStorage keys and never removes one.
 */
(function () {
  'use strict';
  var $ = function (id) { return document.getElementById(id); };
  var get = function (k) { try { return localStorage.getItem(k); } catch (e) { return null; } };
  var MONTHS = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
  var day = function (iso) { var p = iso.split('-'); return Number(p[2]) + ' ' + MONTHS[p[1] - 1] + ' ' + p[0]; };
  var isoDay = function (ms) { return new Date(ms).toISOString().slice(0, 10); };

  /* The dominoes: a film without sound, loaded when the page is quiet, played only on request */
  (function () {
    var hero = $('dom'), push = $('dom-push'), out = $('dom-say');
    if (!hero || !push) return;
    var film = hero.querySelector('video'), art = hero.querySelector('.dom-art');
    var still = window.matchMedia && matchMedia('(prefers-reduced-motion: reduce)').matches;
    var LABEL = push.textContent, HIT = 2.3, state = 'up';          // up, falling, down

    function load() {
      if (film.src) return;
      film.src = film.getAttribute(matchMedia('(max-width: 860px)').matches ? 'data-tall' : 'data-wide');
      film.preload = 'auto';
      film.load();
    }
    function down() {
      state = 'down';
      push.textContent = 'Stand them up again';
      out.textContent = 'One small push was enough. Every story here starts with something that small.';
    }
    function failed() {
      state = 'up';
      film.classList.remove('on');
      film.removeAttribute('src');
      out.textContent = 'The film did not load. Check your connection and push again.';
    }
    function watch() {                                             // the page shakes when the giant lands
      if (state !== 'falling') return;
      if (film.currentTime >= HIT) { hero.classList.add('hit'); return; }
      requestAnimationFrame(watch);
    }
    function go() {
      if (state === 'falling') return;
      if (state === 'down') {
        state = 'up';
        film.classList.remove('on');
        hero.classList.remove('hit');
        push.textContent = LABEL;
        out.textContent = '';
        return;
      }
      load();
      state = 'falling';
      out.textContent = '';
      if (still) {                                                 // reduced motion: straight to the end
        var end = function () { film.currentTime = Math.max(0, film.duration - 0.05); film.classList.add('on'); down(); };
        if (film.readyState > 0) end(); else film.addEventListener('loadedmetadata', end, { once: true });
        return;
      }
      film.currentTime = 0;
      var p = film.play();
      if (p && p.catch) p.catch(function () { if (state === 'falling') failed(); });
    }
    film.addEventListener('playing', function () { if (state === 'falling') { film.classList.add('on'); watch(); } });
    film.addEventListener('ended', down);
    film.addEventListener('error', function () { if (state === 'falling') failed(); });
    push.addEventListener('click', go);
    art.addEventListener('click', go);
    push.addEventListener('pointerenter', load);
    push.addEventListener('focus', load);
    var net = navigator.connection || {};
    if (!net.saveData) window.addEventListener('load', function () { setTimeout(load, 1500); });
  })();

  /* pack id -> exam page, from the static list */
  var pages = {};
  Array.prototype.forEach.call(document.querySelectorAll('[data-pack]'), function (li) {
    pages[li.getAttribute('data-pack')] = li.querySelector('a').getAttribute('href');
  });
  var quiz = function (p) { return '/train.html?pack=' + encodeURIComponent(p.id) + '&mode=quick'; };

  var loading = null;
  function packs() {
    if (!loading) {
      loading = fetch('/data/index.json').then(function (r) {
        if (!r.ok) throw new Error(r.status);
        return r.json();
      }).then(function (d) {
        var today = isoDay(Date.now());
        var out = [];
        d.brands.forEach(function (b) {
          (b.packs || []).forEach(function (p) {
            if (p.available === false) return;
            var over = p.status === 'retired' || (p.last_day && p.last_day < today);
            out.push({
              id: p.id, name: p.name, count: p.question_count, last: p.last_day, next: p.replaced_by,
              over: !!over, status: p.status, url: pages[p.id] || quiz(p), page: !!pages[p.id],
              key: norm([p.name, p.id, p.short, b.name].join(' ')), nextKey: norm(typeof p.replaced_by === 'string' ? p.replaced_by : '')
            });
          });
        });
        var byId = {};
        out.forEach(function (p) { byId[p.id] = p; });
        out.forEach(function (p) { p.nextPack = byId[p.next] || null; });
        return out;
      });
      loading.catch(function () { loading = null; });
    }
    return loading;
  }

  function norm(s) { return String(s || '').toLowerCase().replace(/[^a-z0-9+]+/g, ' ').trim(); }
  function score(p, words, flat) {
    var flatKey = p.key.replace(/ /g, '');
    var hit = words.every(function (w) { return p.key.indexOf(w) >= 0; }) || (flat.length > 2 && flatKey.indexOf(flat) >= 0);
    if (!hit) return p.nextKey && p.nextKey.replace(/ /g, '').indexOf(flat) >= 0 && flat.length > 4 ? 1 : 0;
    var tokens = p.key.split(' ');
    var whole = words.every(function (w) { return tokens.indexOf(w) >= 0; });
    return 10 + (whole ? 20 : 0) + (p.page ? 5 : 0) + (p.over ? 0 : 3);
  }
  function find(list, text) {
    var words = norm(text).split(' ').filter(Boolean), flat = words.join('');
    if (!flat) return [];
    // A typed code (AZ-500) means that exam only, not every Azure exam with a 500 in it.
    if (/\d/.test(flat)) {
      var exact = list.filter(function (p) { return (p.key + ' ' + p.nextKey).replace(/ /g, '').indexOf(flat) >= 0; });
      if (exact.length) list = exact;
    }
    return list.map(function (p) { return [score(p, words, flat), p]; })
      .filter(function (x) { return x[0]; })
      .sort(function (a, b) { return b[0] - a[0] || b[1].count - a[1].count; })
      .slice(0, 6).map(function (x) { return x[1]; });
  }

  function el(tag, cls, text) {
    var e = document.createElement(tag);
    if (cls) e.className = cls;
    if (text != null) e.textContent = text;
    return e;
  }
  function link(href, text) { var a = el('a', '', text); a.removeAttribute('class'); a.href = href; return a; }

  function overRow(p) {
    var d = el('div', 'over');
    var a = el('p');
    a.appendChild(el('strong', '', p.name));
    a.appendChild(document.createTextNode(' '));
    a.appendChild(el('span', 'st st-retired', 'Over'));
    d.appendChild(a);
    var b = el('p', '', p.last ? 'This exam is retired. The last day was ' + day(p.last) + '. ' : 'This exam is retired. ');
    if (p.nextPack) { b.appendChild(document.createTextNode('Replaced by ')); b.appendChild(link(p.nextPack.url, p.nextPack.name)); b.appendChild(document.createTextNode('.')); }
    else b.appendChild(document.createTextNode(p.next ? 'Replaced by ' + p.next + '.' : 'We have not recorded a replacement.'));
    d.appendChild(b);
    var c = el('p');
    c.appendChild(link('/exam-changes/', 'See exam changes'));
    c.appendChild(document.createTextNode(' or '));
    c.appendChild(link(quiz(p), 'practise with the old questions'));
    d.appendChild(c);
    return d;
  }
  function hitRow(p) {
    var a = el('a', 'hit');
    a.href = p.url;
    a.appendChild(el('strong', '', p.name));
    var st = p.status === 'changing' && p.last ? 'Last day ' + day(p.last) : p.status === 'live' || p.status === 'changing' ? 'Live' : 'Status not confirmed';
    a.appendChild(el('span', '', st + ', ' + p.count + ' questions'));
    return a;
  }

  function search() {
    var form = $('home-search'), input = $('home-q'), box = $('home-results'), say = $('home-say');
    if (!form || !input || !box) return;
    var turn = 0;
    function close() { box.hidden = true; }
    function show() {
      var text = input.value, mine = ++turn;
      if (!norm(text)) { close(); say.textContent = ''; return Promise.resolve([]); }
      return packs().then(function (list) {
        if (mine !== turn) return [];
        var hits = find(list, text);
        box.textContent = '';
        hits.forEach(function (p) { box.appendChild(p.over ? overRow(p) : hitRow(p)); });
        if (!hits.length) {
          var n = el('p', 'none', 'No exam matches. ');
          n.appendChild(link('/certifications/', 'See all exams'));
          box.appendChild(n);
        }
        box.hidden = false;
        say.textContent = hits.length ? hits.length + (hits.length === 1 ? ' exam found' : ' exams found') + (hits[0].over ? '. ' + hits[0].name + ' is retired' : '') : 'No exam matches';
        return hits;
      });
    }
    input.addEventListener('focus', function () { packs().catch(function () {}); });
    input.addEventListener('input', function () { show().catch(close); });
    form.addEventListener('submit', function (e) {
      if (!norm(input.value)) { e.preventDefault(); input.focus(); return; }
      e.preventDefault();
      show().then(function (hits) { if (hits.length && !hits[0].over) location.href = hits[0].url; })
        .catch(function () { location.href = '/certifications/?q=' + encodeURIComponent(input.value); });
    });
    form.addEventListener('keydown', function (e) {
      if (e.key === 'Escape' && !box.hidden) { e.preventDefault(); close(); input.focus(); return; }
      if (e.key !== 'ArrowDown' && e.key !== 'ArrowUp') return;
      var items = [input].concat(Array.prototype.slice.call(box.querySelectorAll('a')));
      var i = items.indexOf(document.activeElement);
      if (box.hidden || i < 0) return;
      e.preventDefault();
      items[(i + (e.key === 'ArrowDown' ? 1 : items.length - 1)) % items.length].focus();
    });
    document.addEventListener('click', function (e) { if (!form.contains(e.target)) close(); });
    form.addEventListener('focusout', function (e) { if (e.relatedTarget && !form.contains(e.relatedTarget)) close(); });
    if (input.value) show().catch(close);
  }

  function resume() {
    var p = $('home-resume'), last = null;
    if (!p) return;
    try { last = (JSON.parse(get('itcertif_history') || '[]') || [])[0]; } catch (e) { return; }
    // Same rule as src/engine/progress.js: a streak ends when a whole day is missed.
    var date = get('itcertif_streak_date'), streak = parseInt(get('itcertif_streak') || '0', 10) || 0;
    if (date && date < isoDay(Date.now() - 864e5)) streak = 0;
    if (!last || !last.packId) return;
    packs().then(function (list) {
      var pack = list.filter(function (x) { return x.id === last.packId; })[0];
      if (!pack) return;
      p.appendChild(document.createTextNode('Welcome back. '));
      p.appendChild(link(quiz(pack), 'Continue with ' + pack.name));
      p.appendChild(document.createTextNode(streak > 0 ? '. Streak: ' + streak + (streak === 1 ? ' day.' : ' days.') : '.'));
      p.hidden = false;
    }).catch(function () {});
  }

  function newsletter() {
    var URL_ = 'https://itcertifweb.daitenkutarojurai.workers.dev/quiz-report';
    var FLAG = 'itcertif_newsletterStatus';
    var EMAIL = /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/;
    var section = $('newsletter-section'), form = $('newsletter-cta-form'), input = $('newsletter-cta-email');
    var btn = $('newsletter-cta-btn'), status = $('newsletter-cta-status');
    if (!section || !form || !input || !btn || !status) return;
    // The form needs this script, so it is hidden in the HTML and shown here.
    if (get(FLAG) === 'subscribed') return;
    section.hidden = false;
    function tell(text, cls) { status.textContent = text; status.className = cls || ''; }

    form.addEventListener('submit', function (e) {
      e.preventDefault();
      if (btn.disabled) return;
      var email = input.value.trim().toLowerCase();
      if (!EMAIL.test(email)) { tell('Enter a valid email address.', 'err'); input.focus(); return; }
      var label = btn.textContent;
      function fail(text) { tell(text, 'err'); btn.disabled = false; btn.textContent = label; }
      btn.disabled = true;
      btn.textContent = 'Subscribing';
      tell('');
      fetch(URL_, {
        method: 'POST',
        headers: { 'content-type': 'application/json' },
        body: JSON.stringify({ email: email, subscribe: true, packId: '', packName: '', mode: '', score: 0, total: 0, percentage: 0, wrong: [], _hp: '' })
      }).then(function (res) {
        if (!res.ok) return res.text().then(function (t) { fail(t && t.length < 200 ? t : 'Could not subscribe. Try again later.'); });
        tell('You are subscribed. Check your inbox.', 'ok');
        input.disabled = true;
        btn.textContent = 'Subscribed';
        try { localStorage.setItem(FLAG, 'subscribed'); } catch (err) { /* private mode */ }
      }).catch(function () { fail('Network error. Try again.'); });
    });

    // Links in emails: ?newsletter=<email> subscribes, ?newsletter=1 only opens the field.
    var asked = new URLSearchParams(location.search).get('newsletter');
    if (asked == null) return;
    section.scrollIntoView({ block: 'center' });
    if (EMAIL.test(asked.trim())) {
      input.value = asked.trim();
      form.dispatchEvent(new Event('submit', { cancelable: true, bubbles: true }));
    } else input.focus({ preventScroll: true });
    history.replaceState({}, '', location.pathname + location.hash);
  }

  // When an updated service worker takes over an open page, load the new version once.
  function reloadOnUpdate() {
    var sw = navigator.serviceWorker;
    if (!sw || !sw.controller) return;
    sw.addEventListener('controllerchange', function () {
      try {
        if (sessionStorage.getItem('__sw_reloaded_v10')) return;
        sessionStorage.setItem('__sw_reloaded_v10', '1');
      } catch (e) { return; }
      location.reload();
    });
  }

  search();
  resume();
  newsletter();
  reloadOnUpdate();
})();
