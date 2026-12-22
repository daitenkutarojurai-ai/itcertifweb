/**
 * src/exam.js — makes the static exam pages interactive. Without it every question, answer
 * and list is still readable. It stores nothing and awards no XP.
 *
 *  - questions: options become buttons that say "Correct" or "Not this one"
 *  - version rail: the "today" line moves to the visitor's date, and an exam whose last day
 *    has passed since the page was built is shown as over
 *  - finder: filters rows marked data-find
 */
(function () {
  'use strict';
  if (window.__cqExamInit) return;
  window.__cqExamInit = true;

  function each(root, sel, fn) { Array.prototype.forEach.call(root.querySelectorAll(sel), fn); }

  function question(art) {
    var right = (art.getAttribute('data-correct') || '').split(',').map(Number);
    var why = art.querySelector('.q-why');
    var buttons = [];
    each(art, 'li.q-opt', function (li, i) {
      var b = document.createElement('button');
      b.type = 'button';
      b.className = 'q-opt';
      b.setAttribute('aria-pressed', 'false');
      while (li.firstChild) b.appendChild(li.firstChild);
      li.className = '';
      li.appendChild(b);
      buttons.push(b);
      b.addEventListener('click', function () { pick(i); });
    });
    var say = document.createElement('p');
    say.className = 'sr-only';
    say.setAttribute('role', 'status');
    art.appendChild(say);

    function mark(b, ok) {
      var m = b.querySelector('.q-m');
      if (!m) { m = document.createElement('span'); b.appendChild(m); }
      m.className = 'q-m ' + (ok ? 'q-m-ok' : 'q-m-no');
      m.textContent = ok ? 'Correct' : 'Not this one';
    }
    function unmark(b) { var m = b.querySelector('.q-m'); if (m) m.remove(); }
    function pressed() { return buttons.filter(function (b) { return b.getAttribute('aria-pressed') === 'true'; }); }

    function pick(i) {
      var b = buttons[i];
      if (right.length === 1) {
        buttons.forEach(function (x) { x.setAttribute('aria-pressed', x === b ? 'true' : 'false'); });
        var ok = right[0] === i;
        mark(b, ok);
        say.textContent = ok ? 'Correct' : 'Not this one';
        if (ok && why) why.open = true;
        return;
      }
      var on = b.getAttribute('aria-pressed') !== 'true';
      if (on && pressed().length >= right.length) { say.textContent = 'Choose only ' + right.length + '. Unselect one first.'; return; }
      b.setAttribute('aria-pressed', String(on));
      buttons.forEach(unmark);
      var chosen = pressed();
      if (chosen.length < right.length) { say.textContent = chosen.length + ' of ' + right.length + ' chosen'; return; }
      var good = 0;
      chosen.forEach(function (x) { var hit = right.indexOf(buttons.indexOf(x)) >= 0; if (hit) good++; mark(x, hit); });
      say.textContent = good === right.length ? 'Correct' : good + ' of ' + right.length + ' correct';
      if (good === right.length && why) why.open = true;
    }
  }

  function rail(vr) {
    var from = Number(vr.getAttribute('data-from')), to = Number(vr.getAttribute('data-to'));
    var d = new Date();
    var now = Date.UTC(d.getFullYear(), d.getMonth(), d.getDate());
    if (!(now >= from && now <= to)) return;
    vr.style.setProperty('--now', (((now - from) / (to - from)) * 100).toFixed(2) + '%');
    each(vr, '.vr-today', function (t) { t.textContent = 'Today'; });
    var iso = new Date(now).toISOString().slice(0, 10);
    each(vr, '[data-last-day]', function (row) {
      if (row.getAttribute('data-last-day') >= iso) return;
      var st = row.querySelector('.st');
      if (st) { st.className = 'st st-retired'; st.textContent = 'Over'; }
    });
  }

  function finder(form) {
    var input = form.querySelector('input');
    var out = form.querySelector('[role="status"]');
    var none = document.querySelector('.no-hit');
    var rows = Array.prototype.slice.call(document.querySelectorAll('main [data-find]'));
    var groups = Array.prototype.slice.call(document.querySelectorAll('main .vendor, main [data-group]'));
    function norm(s) { return s.toLowerCase().replace(/[^a-z0-9+]+/g, ' ').trim(); }
    var keys = rows.map(function (r) { var k = norm(r.getAttribute('data-find')); return k + ' ' + k.replace(/ /g, ''); });
    function run() {
      var words = norm(input.value).split(' ').filter(Boolean);
      var n = 0;
      rows.forEach(function (r, i) {
        var hit = words.every(function (w) { return keys[i].indexOf(w) >= 0; });
        r.hidden = !hit;
        if (hit) n++;
      });
      groups.forEach(function (g) { g.hidden = !g.querySelector('[data-find]:not([hidden])'); });
      if (none) none.hidden = n > 0;
      out.textContent = words.length ? n + ' ' + form.getAttribute('data-unit') + (n === 1 ? '' : 's') + ' found' : '';
    }
    form.hidden = false;
    input.addEventListener('input', run);
    form.addEventListener('submit', function (e) { e.preventDefault(); run(); });
    var asked = new URLSearchParams(location.search).get('q');
    if (asked && !input.value) input.value = asked;
    if (input.value) run();
  }

  each(document, '.q[data-correct]', question);
  each(document, '.vr[data-from]', rail);
  each(document, 'form[data-finder]', finder);
})();
