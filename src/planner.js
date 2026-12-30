/**
 * src/planner.js — the study planner. Everything runs in the browser.
 * Opens with ?pack=<id>&hours=<n>, or with a plan in the hash: #{"c":pack,"s":start,"e":exam,"h":hours,"l":level}
 */
(function () {
  'use strict';
  var form = document.getElementById('plan-form');
  var out = document.getElementById('plan');
  if (!form || !out) return;
  var $ = function (id) { return document.getElementById(id); };
  var exam = $('p-exam'), startEl = $('p-start'), endEl = $('p-end'), hoursEl = $('p-hours'), levelEl = $('p-level');
  var ISO = /^\d{4}-\d{2}-\d{2}$/;
  var DAY = 864e5;
  var last = null;   // the plan on screen
  var turn = 0;

  // Dates are plain days. UTC arithmetic keeps summer time out of it.
  function day(iso) { return new Date(iso + 'T00:00:00Z'); }
  function plus(d, n) { return new Date(d.getTime() + n * DAY); }
  function isoOf(d) { return d.toISOString().slice(0, 10); }
  function today() { var d = new Date(); return isoOf(new Date(Date.UTC(d.getFullYear(), d.getMonth(), d.getDate()))); }
  function show(d, year) { return d.toLocaleDateString('en-GB', { day: 'numeric', month: 'short', year: year ? 'numeric' : undefined, timeZone: 'UTC' }); }
  function el(tag, text, cls) { var e = document.createElement(tag); if (text) e.textContent = text; if (cls) e.className = cls; return e; }
  function link(text, href, cls) { var a = el('a', text, cls); a.href = href; return a; }
  function add(p) { for (var i = 1; i < arguments.length; i++) if (arguments[i]) p.append(arguments[i]); return p; }

  function chapters(o) {
    var own = o.getAttribute('data-topics'), path = o.getAttribute('data-path');
    if (own) return Promise.resolve(JSON.parse(own).map(function (t) { return { title: t[0], size: t[1] }; }));
    if (!path) return Promise.resolve([]);
    return fetch('/data/paths/' + encodeURIComponent(path) + '.json')
      .then(function (r) { return r.ok ? r.json() : {}; })
      .then(function (p) { return (p.chapters || []).map(function (c) { return { title: c.title, size: Math.max(1, (c.nodes || []).length) }; }); })
      .catch(function () { return []; });
  }

  // Lay the chapters end to end over the learning weeks. Every chapter appears at least once.
  function spread(list, weeks) {
    var total = list.reduce(function (n, c) { return n + c.size; }, 0), at = 0;
    var plan = Array.from({ length: weeks }, function () { return []; });
    list.forEach(function (c) {
      var a = at / total * weeks, b = (at + c.size) / total * weeks;
      at += c.size;
      var best = Math.min(weeks - 1, Math.floor((a + b) / 2));
      for (var w = Math.floor(a); w < Math.min(weeks, Math.ceil(b)); w++) {
        var part = Math.min(b, w + 1) - Math.max(a, w);
        if (w === best || part >= 0.3) plan[w].push(c.title);
      }
    });
    return plan;
  }

  function make(list, v) {
    var days = Math.round((day(v.e) - day(v.s)) / DAY);
    var n = Math.max(1, Math.ceil(days / 7));
    var keep = n >= 4 ? 2 : n > 1 ? 1 : 0;
    var topics = spread(list, n - keep);
    return Array.from({ length: n }, function (_, i) {
      var from = plus(day(v.s), i * 7), to = plus(from, 6), end = plus(day(v.e), -1);
      if (to > end) to = end;
      var kind = i < n - keep ? 'learn' : i === n - 1 ? 'full' : 'review';
      return { from: from, to: to, kind: kind, topics: kind === 'learn' ? topics[i] : [] };
    });
  }

  function text(w) {
    if (w.kind === 'review') return 'Review the topics you got wrong most often';
    if (w.kind === 'full') return 'Take full practice exams and review your mistakes';
    return w.topics.length ? w.topics.join('; ') : 'Learn new topics, then answer practice questions';
  }

  function read() {
    return { c: exam.value, s: startEl.value, e: endEl.value, h: Number(hoursEl.value), l: levelEl.value };
  }

  function fail(msg) {
    last = null;
    out.hidden = false;
    out.replaceChildren(el('p', msg, 'notice'));
  }

  function run() {
    var v = read(), o = exam.selectedOptions[0], mine = ++turn;
    if (!ISO.test(v.s) || !ISO.test(v.e)) return fail('Choose a start date and an exam date.');
    if (day(v.e) <= day(v.s)) return fail('The exam date must be after the start date.');
    if (day(v.e) - day(v.s) > 730 * DAY) return fail('Choose an exam date within two years of the start date.');
    if (!(v.h >= 1 && v.h <= 60)) return fail('Enter between 1 and 60 hours a week.');
    chapters(o).then(function (list) {
      if (mine !== turn) return;
      last = { v: v, name: o.textContent, weeks: make(list, v) };
      try { history.replaceState(null, '', location.pathname + '#' + encodeURIComponent(JSON.stringify(v))); } catch (e) { /* the plan still works */ }
      draw(o, list.length);
    });
  }

  function draw(o, known) {
    var v = last.v, n = last.weeks.length;
    var parts = [el('h2', 'Your plan for ' + last.name)];
    var end = o.getAttribute('data-last');
    if (o.hasAttribute('data-over')) parts.push(el('p', 'This exam is over. You can still study the topics, but you cannot book it.', 'notice'));
    else if (end && v.e > end) parts.push(el('p', 'The last day for this version is ' + show(day(end), true) + ', before your exam date. Choose an earlier date, or study for the version that follows.', 'notice'));

    var planned = Math.round((day(v.e) - day(v.s)) / DAY / 7 * v.h);
    var goal = Math.round(Number(o.getAttribute('data-hours')) * ({ beginner: 1.2, advanced: 0.8 }[v.l] || 1));
    var sum = n + (n === 1 ? ' week' : ' weeks') + ', about ' + planned + ' hours.';
    if (goal) sum += planned >= goal ? ' We suggest about ' + goal + ', so you have enough time.' : ' We suggest about ' + goal + '. Study more each week, or choose a later date.';
    parts.push(el('p', sum));
    if (!known) parts.push(el('p', 'We have no topic list for this exam yet, so the weeks have no topics.', 'muted'));

    var table = el('table', '', 'list plan-weeks'), body = el('tbody');
    add(table, add(el('thead'), add(el('tr'), el('th', 'Week'), el('th', 'Dates'), el('th', 'What to do'))), body);
    Array.prototype.forEach.call(table.querySelectorAll('thead th'), function (h) { h.scope = 'col'; });
    last.weeks.forEach(function (w, i) {
      var th = el('th', String(i + 1)); th.scope = 'row';
      add(body, add(el('tr'), th, el('td', show(w.from) + ' to ' + show(w.to), 'nowrap'), el('td', text(w))));
    });
    var x = el('th', 'Exam'); x.scope = 'row';
    add(body, add(el('tr'), x, el('td', show(day(v.e), true), 'nowrap'), el('td', last.name)));
    parts.push(table);

    var ics = el('button', 'Add to my calendar', 'btn'); ics.type = 'button'; ics.addEventListener('click', download);
    var copy = el('button', 'Copy the link', 'btn btn-2'); copy.type = 'button';
    copy.addEventListener('click', function () {
      var done = function (t) { copy.textContent = t; setTimeout(function () { copy.textContent = 'Copy the link'; }, 1800); };
      if (navigator.clipboard) navigator.clipboard.writeText(location.href).then(function () { done('Copied'); }, function () { done('Not copied'); });
      else window.prompt('Copy this link', location.href);
    });
    parts.push(add(el('p', '', 'actions'), ics, copy));
    var url = o.getAttribute('data-url'), path = o.getAttribute('data-path');
    var next = add(el('p'), link('Start a quick quiz', '/train.html?pack=' + encodeURIComponent(v.c) + '&mode=quick'));
    if (url) add(next, ', ', link('open the exam page', url));
    if (path) add(next, ' or ', link('study step by step', '/path.html?pack=' + encodeURIComponent(path)));
    add(next, '.');
    parts.push(next);
    out.hidden = false;
    out.replaceChildren.apply(out, parts);
  }

  /* Calendar file: one all-day event per week, and the exam day. */
  function safe(s) { return String(s).replace(/\\/g, '\\\\').replace(/;/g, '\\;').replace(/,/g, '\\,').replace(/\n/g, '\\n'); }
  function fold(line) {
    // A line may hold 75 bytes. The topics are close to plain ASCII, so 60 characters is safe.
    var parts = []; for (var i = 0; i < line.length; i += 60) parts.push(line.slice(i, i + 60)); return parts.join('\r\n ');
  }
  function calendar(p) {
    var num = function (d) { return isoOf(d).replace(/-/g, ''); };
    var stamp = new Date().toISOString().replace(/[-:]|\.\d+/g, '');
    var url = 'https://zerodaystories.com/train.html?pack=' + encodeURIComponent(p.v.c);
    var event = function (id, from, to, title, note) {
      return ['BEGIN:VEVENT', 'UID:plan-' + p.v.c + '-' + p.v.s + '-' + id + '@certquests.com', 'DTSTAMP:' + stamp,
        'DTSTART;VALUE=DATE:' + num(from), 'DTEND;VALUE=DATE:' + num(plus(to, 1)), 'SUMMARY:' + safe(title), 'DESCRIPTION:' + safe(note), 'TRANSP:TRANSPARENT', 'END:VEVENT'];
    };
    var lines = ['BEGIN:VCALENDAR', 'VERSION:2.0', 'PRODID:-//Zero Day Stories//Study planner//EN', 'CALSCALE:GREGORIAN'];
    p.weeks.forEach(function (w, i) {
      lines = lines.concat(event(i + 1, w.from, w.to, p.name + ': week ' + (i + 1), text(w) + '\n' + p.v.h + ' hours this week. Practice: ' + url));
    });
    lines = lines.concat(event('exam', day(p.v.e), day(p.v.e), 'Exam: ' + p.name, 'Check the time in your booking.'), 'END:VCALENDAR');
    return lines.map(fold).join('\r\n') + '\r\n';
  }
  function download() {
    if (!last) return;
    var a = link('', URL.createObjectURL(new Blob([calendar(last)], { type: 'text/calendar;charset=utf-8' })));
    a.download = 'certquests-' + last.v.c + '-plan.ics';
    document.body.append(a); a.click(); a.remove();
    setTimeout(function () { URL.revokeObjectURL(a.href); }, 1000);
  }

  function has(id) { return Array.prototype.some.call(exam.options, function (o) { return o.value === id; }); }
  startEl.value = today();
  var q = new URLSearchParams(location.search);
  if (has(q.get('pack'))) exam.value = q.get('pack');
  if (Number(q.get('hours')) >= 1) hoursEl.value = String(Math.min(60, Math.round(Number(q.get('hours')))));
  // Suggest a date in 60 days, or the last day of the exam when that comes first.
  var chosen = false;
  function suggest() {
    var end = isoOf(plus(day(today()), 60)), stop = exam.selectedOptions[0].getAttribute('data-last');
    endEl.value = stop && stop > today() && stop < end ? stop : end;
  }
  suggest();
  try {
    var st = JSON.parse(decodeURIComponent(location.hash.slice(1)) || '{}');
    if (has(st.c)) exam.value = st.c;
    if (ISO.test(st.s)) startEl.value = st.s;
    if (ISO.test(st.e)) { endEl.value = st.e; chosen = true; }
    if (Number(st.h) >= 1) hoursEl.value = String(Math.min(60, Math.round(Number(st.h))));
    if (/^(beginner|intermediate|advanced)$/.test(st.l)) levelEl.value = st.l;
  } catch (e) { /* not a plan */ }

  form.hidden = false;
  form.addEventListener('submit', function (e) { e.preventDefault(); run(); });
  form.addEventListener('change', function (e) {
    if (e.target === endEl) chosen = true;
    if (e.target === exam && !chosen) suggest();
    run();
  });
  run();
})();
