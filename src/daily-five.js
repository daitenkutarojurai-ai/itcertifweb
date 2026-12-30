/**
 * src/daily-five.js — the daily game on /daily/: put five events in the right place on a timeline.
 * The events come from data/stories.json and are written into the page by gen-stories.js.
 * `pick` is also used by the tests, so everybody gets the same game on the same UTC day.
 * Saves one key, cq_daily5: { day, marks, streak }.
 */
(function () {
  'use strict';
  var DAY = 86400000, GAP = 100;
  var today = function (ms) { return Math.floor(ms / DAY); };

  function random(seed) {
    var a = (seed * 2654435761) >>> 0;
    return function () {
      a = (a + 0x6D2B79F5) >>> 0;
      var t = Math.imul(a ^ (a >>> 15), 1 | a);
      t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
      return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
    };
  }
  /** Six events for a day: the first lies on the line, five are to be placed. Never two within 100 days. */
  function pick(events, day) {
    var r = random(day), list = events.slice(), out = [], i, j, t;
    for (i = list.length - 1; i > 0; i--) { j = Math.floor(r() * (i + 1)); t = list[i]; list[i] = list[j]; list[j] = t; }
    for (i = 0; i < list.length && out.length < 6; i++) {
      var d = Date.parse(list[i].d);
      if (out.every(function (o) { return Math.abs(Date.parse(o.d) - d) > GAP * DAY; })) out.push(list[i]);
    }
    return out;
  }
  if (typeof module !== 'undefined' && module.exports) { module.exports = { pick: pick, today: today }; return; }

  var box = document.getElementById('df'), src = document.getElementById('df-events');
  if (!box || !src) return;
  var MONTHS = ['January', 'February', 'March', 'April', 'May', 'June', 'July', 'August', 'September', 'October', 'November', 'December'];
  var now = today(Date.now()), KEY = 'cq_daily5';
  var six = pick(JSON.parse(src.textContent), now);
  var line = [{ e: six[0], ok: null }], queue = six.slice(1), marks = [];
  var saved = {};
  try { saved = JSON.parse(localStorage.getItem(KEY)) || {}; } catch (e) { saved = {}; }

  function el(tag, cls, text) { var e = document.createElement(tag); if (cls) e.className = cls; if (text != null) e.textContent = text; return e; }
  function date(e) { var p = e.d.split('-'); return (e.m ? '' : Number(p[2]) + ' ') + MONTHS[p[1] - 1] + ' ' + p[0]; }
  function longDay(n) { var d = new Date(n * DAY); return d.getUTCDate() + ' ' + MONTHS[d.getUTCMonth()] + ' ' + d.getUTCFullYear(); }
  function pic(e) {
    if (!e.i) return null;
    var im = el('img'); im.src = '/src/assets/stories/' + e.i + '-640.webp'; im.alt = ''; im.width = 640; im.height = 518; return im;
  }

  function place(slot) {
    var e = queue.shift();
    var right = 0;
    while (right < line.length && line[right].e.d < e.d) right++;
    var ok = slot === right;
    marks.push(ok ? 1 : 0);
    line.splice(right, 0, { e: e, ok: ok, last: true });
    if (!queue.length) finish();
    render(ok);
  }
  function finish() {
    var keep = saved.day === now - 1 ? (saved.streak || 0) : 0;
    saved = { day: now, marks: marks.slice(), streak: keep + 1 };
    try { localStorage.setItem(KEY, JSON.stringify(saved)); } catch (e) { /* private window */ }
  }

  function rowOf(x) {
    var li = el('li', 'df-ev' + (x.ok === false ? ' is-no' : x.ok ? ' is-ok' : '') + (x.last ? ' is-new' : ''));
    li.appendChild(el('span', 'df-year', x.e.d.slice(0, 4)));
    var d = el('div');
    if (queue.length) d.appendChild(el('strong', '', x.e.n));
    else { var a = el('a', 'df-link', x.e.n); a.href = x.e.u; if (/^http/.test(x.e.u)) a.rel = 'noopener'; d.appendChild(a); }
    d.appendChild(el('span', 'df-date', date(x.e) + (x.ok === null ? '' : x.ok ? ', right' : ', moved to its place')));
    li.appendChild(d);
    x.last = false;
    return li;
  }
  function slot(n) {
    var li = el('li', 'df-slot'), b = el('button', '', n === 0 ? 'Before this' : n === line.length ? 'After this' : 'Between these');
    b.type = 'button';
    var l = line[n - 1], r = line[n];
    b.setAttribute('aria-label', !l ? 'Before ' + r.e.n : !r ? 'After ' + l.e.n : 'Between ' + l.e.n + ' and ' + r.e.n);
    b.addEventListener('click', function () { place(n); });
    li.appendChild(b);
    return li;
  }

  function share(btn) {
    var text = 'Daily five, ' + longDay(now) + '\n' + saved.marks.map(function (m) { return m ? '\uD83D\uDFE9' : '\uD83D\uDFE5'; }).join('') + ' ' +
      saved.marks.reduce(function (a, b) { return a + b; }, 0) + '/5\nhttps://zerodaystories.com/daily/';
    var done = function () { btn.textContent = 'Copied'; };
    if (navigator.share && matchMedia('(pointer: coarse)').matches) { navigator.share({ text: text }).catch(function () {}); return; }
    if (navigator.clipboard) { navigator.clipboard.writeText(text).then(done, function () { window.prompt('Copy your result', text); }); return; }
    window.prompt('Copy your result', text);
  }

  function side(ok) {
    var s = el('div', 'df-now');
    var dots = el('p', 'df-dots');
    for (var i = 0; i < 5; i++) dots.appendChild(el('span', marks[i] == null ? '' : marks[i] ? 'ok' : 'no'));
    var sum = marks.reduce(function (a, b) { return a + b; }, 0);
    dots.setAttribute('role', 'img');
    dots.setAttribute('aria-label', marks.length + ' of 5 placed, ' + sum + ' right');
    if (queue.length) {
      var e = queue[0], im = pic(e);
      if (im) s.appendChild(im); else s.appendChild(el('div', 'df-blank'));
      s.appendChild(el('h2', '', e.n));
      s.appendChild(el('p', 'df-ask', ok == null ? 'Where does this belong on the timeline?' : ok ? 'Right. Now this one.' : 'Not quite, it is in its real place now. Next one.'));
      s.appendChild(dots);
    } else {
      s.appendChild(el('h2', '', sum === 5 ? 'All five right.' : sum + ' of 5 right.'));
      s.appendChild(dots);
      s.appendChild(el('p', 'df-ask', (saved.streak > 1 ? 'You have played ' + saved.streak + ' days in a row. ' : '') + 'Every event on the line leads to its story or its source. A new set tomorrow.'));
      var b = el('button', 'btn', 'Share your result'); b.type = 'button';
      b.addEventListener('click', function () { share(b); });
      s.appendChild(b);
    }
    return s;
  }
  function render(ok) {
    var focus = box.contains(document.activeElement);
    box.textContent = '';
    var s = side(ok); s.setAttribute('role', 'status');
    box.appendChild(s);
    var ol = el('ol', 'df-line');
    line.forEach(function (x, n) { if (queue.length) ol.appendChild(slot(n)); ol.appendChild(rowOf(x)); });
    if (queue.length) ol.appendChild(slot(line.length));
    box.appendChild(ol);
    if (focus) { var f = queue.length ? ol.querySelector('button') : s.querySelector('button'); if (f) f.focus({ preventScroll: true }); }
  }

  if (saved.day === now && saved.marks && saved.marks.length === 5) {
    marks = saved.marks.slice();
    queue.forEach(function (e, i) { line.push({ e: e, ok: !!marks[i] }); });
    line.sort(function (a, b) { return a.e.d < b.e.d ? -1 : 1; });
    queue = [];
  }
  render(null);
})();
