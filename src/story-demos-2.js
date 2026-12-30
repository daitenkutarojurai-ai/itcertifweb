/**
 * src/story-demos-2.js — the demos of the stories added on 30 December 2026. Loaded after story-demos.js,
 * which lends its helpers (window.ZDS), and only on the pages that need it.
 * Numbers that are not from a source are marked as invented in the text of the page.
 */
(function () {
  'use strict';
  var Z = window.ZDS, h = Z.h, add = Z.add, fill = Z.fill, btn = Z.btn, row = Z.row, say = Z.say, num = Z.num, range = Z.range, every = Z.every, toggle = Z.toggle, still = Z.still;
  var D = {};

  /** One question, a few answers. Each answer: [label, 1 right / 0 wrong / -1 neither, what happens, word on the right, small line under the label]. */
  function choice(el, first, answers, before) {
    var out = say();
    out.textContent = first;
    fill(el, before || null, h('div.ways2', null, answers.map(function (a) {
      var mark = h('span.pick-m', { 'aria-hidden': 'true' });
      var b = h('button.way2.pick', { onclick: function () { b.classList.add(a[1] > 0 ? 'yes' : a[1] < 0 ? 'seen' : 'nope'); mark.textContent = a[3]; out.textContent = a[2]; } }, h('span', null, h('strong', null, a[0]), a[4] ? h('small', null, a[4]) : null), mark);
      return b;
    })), out);
    return out;
  }
  var again = function (el, id) { return btn('Try again', function () { D[id](el); }, true); };
  var grid = function (n, label) { var kids = range(n).map(function () { return h('i'); }); return { kids: kids, el: h('div.dots', { role: 'img', 'aria-label': label }, kids) }; };

  /* Three places to look. The pattern of holes is a drawing, nobody published the real list. */
  D.toystory = function (el) {
    var files = grid(60, 'The files of the film'), out = say(), seen = {}, acts = h('div.d-row');
    var PLACES = [
      ['The studio backup', function (i) { return i % 4 !== 1 && i % 7 !== 3; }, 'It looks fine at first. After several days of work the team sees the holes. The backup had stopped saving everything, and nobody had been told.'],
      ['The office computers', function (i) { return i % 6 === 0; }, 'Only pieces. They will help to fill gaps later.'],
      ['A computer in a colleague’s house', function (i) { return i % 17 !== 11; }, 'Almost everything, and only about two weeks old. Now it has to get to the studio without a bump. Bring blankets.']
    ];
    var chips = PLACES.map(function (p, k) {
      return h('button.d-chip', { 'aria-pressed': 'false', onclick: function () {
        chips.forEach(function (c, j) { c.setAttribute('aria-pressed', String(j === k)); });
        files.kids.forEach(function (c, i) { c.className = p[1](i) ? 'ok' : ''; });
        out.textContent = p[2]; seen[k] = 1;
        if (seen[0] && seen[1] && seen[2] && !acts.firstChild) add(acts, btn('Put them together', function () {
          files.kids.forEach(function (c) { c.className = 'ok'; });
          out.textContent = 'That is what they did: her files, an older backup and the rest from the office. About 30,000 files were checked by hand in one weekend.';
        }));
      } }, p[0]);
    });
    out.textContent = 'Every square is a part of the film. All of them are gone.';
    fill(el, files.el, out, h('div.d-chips', null, chips), acts);
  };

  D.petrov = function (el) {
    var out = say();
    out.textContent = 'The siren is on, and everybody is looking at you.';
    var asks = [['How many missiles?', 'Five. Who would start a war with only five?'], ['How sure is the computer?', 'Highest certainty. It has checked itself and found no error.'], ['What does the radar see?', 'Nothing. No missile on any screen so far.']];
    var end = function (t) { return function () { fill(acts, again(el, 'petrov')); out.textContent = t; }; };
    var acts = row(btn('Report an attack', end('Now your commanders have a few minutes and a wrong report. Nobody knows what they would have done.')),
      btn('Report a false alarm', end('You wait. After 23 minutes nothing has fallen. Petrov did the same, and said later that the odds had been fifty-fifty.')));
    fill(el, h('div.scr', null, h('p.scr-big', null, 'LAUNCH'), h('p', null, '5 missiles. Certainty: highest.')), h('div.d-chips', null, asks.map(function (a) {
      return h('button.d-chip', { onclick: function () { this.setAttribute('aria-pressed', 'true'); out.textContent = a[1]; } }, a[0]);
    })), out, acts);
  };

  /* Three boxes: judgment of 16 February 2021. The amounts are the real ones, rounded. */
  D.citibank = function (el) {
    var on = [false, false, false], out = say(), acts = h('div.d-row');
    var boxes = ['FRONT', 'FUND', 'PRINCIPAL'].map(function (n, i) { return toggle(n, false, function (v) { on[i] = v; ready(); }); });
    function ready() { out.textContent = 'Nobody explains what the boxes do.'; fill(acts, btn('Send', ask)); }
    function ask() {
      out.textContent = 'The program: “Money will leave the bank. Do you want to continue?”';
      fill(acts, btn('Yes', send), btn('No, go back', ready, true));
    }
    function send() {
      var n = on.filter(Boolean).length;
      out.textContent = n === 3 ? 'About 8 million dollars leave the bank, and the rest stays inside. That is what you wanted. How did you know?' :
        'About 900 million dollars leave the bank. ' + (n === 2 ? 'Two boxes are not enough. ' : n === 1 && on[2] ? 'This is exactly what Citibank did. ' : '') + 'The question was true, it only did not say how much.';
      fill(acts, again(el, 'citibank'));
    }
    fill(el, h('div.boxes', null, boxes), out, acts);
    ready();
  };

  /* Invented accounts. The odd one has no address, as in Stoll's report. */
  D.cuckoo = function (el) {
    var A = [['m.ortega', 'Physics, building 50', '412.20'], ['t.lindqvist', 'Chemistry, building 62', '88.05'], ['hunter', '', '0.75'], ['astro-group', 'Astronomy, building 50', '1,260.40'], ['j.whitcomb', 'Biology, building 74', '36.90']];
    var sorted = A.slice().sort(function () { return Math.random() - 0.5; });
    choice(el, 'Every account belongs to somebody who pays.', sorted.map(function (a) {
      var odd = !a[1];
      return [a[0], odd ? 1 : -1, odd ? 'Nobody to send the bill to, and nobody at the lab opened this account. Stoll found one like it, and behind it an intruder.' : 'This one has an address, and the scientists there know about it.', odd ? 'That is it' : 'Fine', (a[1] || 'No address') + ', $' + a[2]];
    }));
  };

  /* About 150 copies, all connected, all lost, except one without power. */
  D.maersk = function (el) {
    var g = grid(150, 'About 150 servers'), last = 40 + Math.floor(Math.random() * 90), out = say(), box = h('div.d-more');
    g.el.classList.add('is-small');
    var go = btn('Call them one by one', function () {
      fill(acts);
      every(still ? 4 : 26, function (i) {
        if (i < 150) { if (i !== last) g.kids[i].className = 'no'; out.textContent = 'Wiped: ' + (i < last ? i + 1 : i) + '.'; return true; }
        g.kids[last].className = 'ok';
        out.textContent = 'One of them still has everything. Why this one?';
        var q = h('div'); fill(box, q);
        choice(q, '', [
          ['It had better protection', 0, 'No. It was the same as the others.', 'No'],
          ['Somebody had switched it off in time', 0, 'No. Nobody had the time.', 'No'],
          ['There was no electricity', 1, 'Yes. The power had failed in an office in West Africa. The server was off, so the attack could not reach it. Then its disk took a plane to England.', 'Yes']
        ]);
        return false;
      });
    });
    var acts = row(go);
    out.textContent = 'All of them were connected this morning.';
    fill(el, g.el, out, acts, box);
  };

  /* Simplified from the FCC report: the recording, then the same question for a test and for a real alert. */
  D.hawaii = function (el) {
    var out = say(), acts = h('div.d-row'), line = h('p.scr-big', null, 'Ringing');
    function listen() {
      var L = ['(crackle) … cise', '… missile threat … seek shelter …', '“This is not a drill.”', '(crackle) … cise']; fill(acts);
      every(still ? 1400 : 1700, function (i) {
        if (i < L.length) { line.textContent = L[i]; return true; }
        line.textContent = 'The line is dead.'; out.textContent = 'What was that? You have a menu with two entries.';
        fill(acts, btn('Test missile alert', function () { sure(false); }), btn('Missile alert', function () { sure(true); }));
        return false;
      });
    }
    function sure(real) {
      line.textContent = 'Are you sure that you want to send this alert?';
      out.textContent = 'The question is the same for both.';
      fill(acts, btn('Yes', function () { real ? sent() : test(); }), btn('No', function () { D.hawaii(el); }, true));
    }
    function test() {
      line.textContent = 'Test sent'; fill(acts, again(el, 'hawaii'));
      out.textContent = 'Right. The recording had said “exercise” at the beginning and at the end. One officer says that he did not hear it.';
    }
    function sent() {
      line.textContent = 'Sent to every phone in Hawaii'; out.textContent = 'It was a drill. The recording had said “exercise” twice.';
      fill(acts, btn('Take it back', function () {
        line.textContent = 'No such command'; fill(acts, again(el, 'hawaii'));
        out.textContent = 'Nobody had prepared one. The correction reached the phones after 38 minutes.';
      }));
    }
    out.textContent = 'The phone is ringing.';
    fill(acts, btn('Pick up', listen));
    fill(el, h('div.scr', { role: 'status' }, line), out, acts);
  };

  /* Samy Kamkar's own numbers: sa.my/myspace */
  D.samy = function (el) {
    var T = [['34 minutes past midnight', 73, 'Samy has 73 friends. He goes to bed.'], ['8:35 in the morning', 221, 'He wakes up to 221 requests. More than he hoped for.'], ['6:20 in the evening', 917084, 'Every infected page infects its visitors.'], ['A little later', 1005831, 'More than a million, in less than 20 hours. MySpace goes offline to clean up.']];
    var i = 0, when = h('p.big-w'), n = h('p.big-n'), bar = h('i'), out = say();
    var b = btn('Move the clock', function () { i = (i + 1) % T.length; show(); });
    function show() {
      when.textContent = T[i][0]; n.textContent = num(T[i][1]);
      bar.style.width = Math.max(0.5, T[i][1] / 1005831 * 100) + '%';
      out.textContent = T[i][2]; b.textContent = i === T.length - 1 ? 'Start again' : 'Move the clock';
    }
    fill(el, when, n, h('div.meter', { 'aria-hidden': 'true' }, bar), out, row(b)); show();
  };

  D.drives = function (el) {
    var key = Math.random() < 0.5 ? 0 : 1, looked = false, out = say();
    var cards = [0, 1].map(function (i) {
      var c = h('div.drv', null, h('i.drv-p', { 'aria-hidden': 'true' }), h('strong', null, i ? 'The one on the right' : 'The one on the left'),
        btn('Throw away', function () {
          cards[i].classList.add('is-gone');
          Array.prototype.forEach.call(el.querySelectorAll('.drv button'), function (b) { b.disabled = true; });
          out.textContent = i === key ? 'That was the one with the key. The coins still exist, everybody can see them, and nobody can ever move them.' : looked ? 'Right, and you knew it. Looking took ten seconds.' : 'You were lucky. It was the empty one. James Howells was not.';
          add(el, row(again(el, 'drives')));
        }),
        btn('Look inside', function () { looked = true; out.textContent = i === key ? 'A small file called wallet. This is the key.' : 'Empty.'; }, true));
      return c;
    });
    out.textContent = 'No label on either of them.';
    fill(el, h('div.d-two', null, cards), out);
  };

  /* Only the 13 is real (Don Eyles). The rest is invented so that the sum is just too much. */
  D.apollo = function (el) {
    var J = [['Steer the engine', 38, 1, 1], ['Look at the ground', 27, 1, 1], ['Refresh the numbers on the screen', 24, 1, 0], ['The second radar', 13, 1, 0]];
    var bar = h('i'), sum = h('p.big-n'), out = say();
    var sw = J.map(function (j) { return toggle(j[0] + ', ' + j[1], true, function (v) { j[2] = v ? 1 : 0; show(); }); });
    function show() {
      var s = J.reduce(function (a, j) { return a + (j[2] ? j[1] : 0); }, 0), lost = J.some(function (j) { return j[3] && !j[2]; });
      sum.textContent = s + ' of 100'; bar.style.width = Math.min(100, s) + '%'; el.classList.toggle('is-bad', s > 100 || lost);
      out.textContent = lost ? 'You cannot land without that one.' : s > 100 ? 'Alarm 1202. More work than time.' :
        !J[3][2] ? 'It fits, and you can land. In 1969 nobody knew that this radar was the reason, so it stayed on.' : 'It fits, and you can land. The real program did the same: it dropped what was less important and kept flying.';
    }
    fill(el, sum, h('div.meter', { 'aria-hidden': 'true' }, bar), h('div.boxes', null, sw), out); show();
  };

  D.fishtank = function (el) {
    choice(el, 'You want to get in without being noticed.', [
      ['The slot machine', 0, 'Checked all the time. Somebody would see you at once.', 'Watched'],
      ['The cash machine', 0, 'It has its own network and its own guards.', 'Watched'],
      ['The security camera', 0, 'A good idea, and it has worked elsewhere. This one is new and has a new password.', 'Closed'],
      ['The aquarium', 1, 'It reports its temperature over the internet, and nobody thinks of it as a computer. The security company says that this was the way in.', 'Open'],
      ['The palm tree', 0, 'It is a palm tree.', 'No plug']
    ]);
  };

  /* 2,600 hertz. The sound is quiet and short. */
  D.whistle = function (el) {
    var out = say(), n = h('output', null, ''), ctx = null, hz = 1800;
    var r = h('input', { type: 'range', id: 'wh-r', min: 1500, max: 3500, step: 10, value: hz, oninput: function () { hz = Number(this.value); show(); } });
    function show() { n.textContent = num(hz) + ' hertz'; }
    function play() {
      try {
        ctx = ctx || new (window.AudioContext || window.webkitAudioContext)();
        ctx.resume();
        var o = ctx.createOscillator(), g = ctx.createGain(), t = ctx.currentTime;
        o.frequency.value = hz; g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(0.06, t + 0.04); g.gain.setValueAtTime(0.06, t + 0.6); g.gain.linearRampToValueAtTime(0, t + 0.7);
        o.connect(g); g.connect(ctx.destination); o.start(t); o.stop(t + 0.72);
      } catch (e) { /* no sound here, the answer below still works */ }
      var d = hz - 2600;
      el.classList.toggle('is-free', Math.abs(d) <= 20);
      out.textContent = Math.abs(d) <= 20 ? 'Click. The network thinks that you have hung up. The line is free, and you are still on it.' : Math.abs(d) <= 200 ? 'Very close. A little ' + (d < 0 ? 'higher.' : 'lower.') : 'The line only hears noise. Try ' + (d < 0 ? 'higher.' : 'lower.');
    }
    out.textContent = 'The line is listening.';
    fill(el, h('p.big-n', null, n), h('label.d-range', { htmlFor: 'wh-r' }, 'Your note', r), out, row(btn('Whistle', play))); show();
  };

  /* Sizes and order: RIPE NCC case study. */
  D.signpost = function (el) {
    var S = [['YouTube', 1024, 'to YouTube', '18:46. There is only one sign, and you follow it. You arrive at YouTube.'],
      ['Pakistan', 256, 'to Pakistan', '18:47. A new sign, for a smaller part. It is more precise, so you follow it, and nobody answers.'],
      ['YouTube', 256, 'to YouTube', '20:07. YouTube puts up the same sign. Now the two are equal, and some people go one way and some the other.'],
      ['YouTube', 128, 'to YouTube', '20:18. YouTube cuts it in halves, which is more precise again. Most people find the way back.']];
    var i = 0, list = h('ol.signs'), out = say(), b = btn('Next sign', function () { if (i === S.length) { i = 0; list.textContent = ''; } put(); });
    function put() {
      var s = S[i]; add(list, h('li' + (s[0] === 'Pakistan' ? '.is-pk' : ''), null, h('strong', null, s[2]), h('span', null, 'for ' + num(s[1]) + ' addresses')));
      var best = i === 2 ? [1, 2] : [i];
      Array.prototype.forEach.call(list.children, function (li, k) { li.classList.toggle('is-best', best.indexOf(k) >= 0); });
      out.textContent = s[3]; i++; b.textContent = i === S.length ? 'Start again' : 'Next sign';
    }
    fill(el, list, out, row(b)); put();
  };

  D.spade = function (el) {
    var COLS = 8, ROWS = 4, two = false, line = Math.floor(Math.random() * ROWS), holes = 0, done = false, out = say(), acts = h('div.d-row');
    var cells = range(COLS * ROWS).map(function (i) {
      var b = h('button.hole', { 'aria-label': 'Dig in row ' + (Math.floor(i / COLS) + 1) + ', place ' + (i % COLS + 1), onclick: function () {
        if (done || b.disabled) return;
        b.disabled = true; holes++;
        if (Math.floor(i / COLS) !== line) { b.classList.add('is-dug'); out.textContent = 'Only earth. No copper either.'; return; }
        done = true; b.classList.add('is-cut');
        cells.forEach(function (c, k) { if (Math.floor(k / COLS) === line) c.classList.add('is-cable'); });
        out.textContent = 'That was the cable, at hole ' + holes + '. ' + (two ? 'The second cable, on another road, carries on. Hardly anybody notices.' : 'Most of a country is offline. And it is made of glass, not copper.');
        fill(acts, again(el, 'spade'));
      } });
      return b;
    });
    out.textContent = 'Nothing marks the place.';
    fill(el, toggle('A second cable on another road', false, function (v) { two = v; }), h('div.field', null, cells), out, acts);
  };

  D.alphago = function (el) {
    var NS = 'http://www.w3.org/2000/svg', svg = document.createElementNS(NS, 'svg'), out = say(), lines = '';
    for (var i = 0; i < 8; i++) lines += '<path d="M' + (20 + i * 40) + ' 20V260M20 ' + (20 + i * 40 > 260 ? 260 : 20 + i * 40) + 'H320"/>';
    svg.setAttribute('viewBox', '0 0 320 260'); svg.setAttribute('class', 'goban'); svg.setAttribute('role', 'img'); svg.setAttribute('aria-label', 'A corner of a Go board');
    svg.innerHTML = lines + '<circle class="g-w" cx="140" cy="60" r="17"/><circle class="g-w" cx="140" cy="180" r="17"/><circle class="g-b" cx="100" cy="220" r="17"/><circle class="g-y" cx="180" cy="140" r="17"/>';
    var st = svg.querySelector('.g-y'); st.style.visibility = 'hidden';
    var T = ['', 'The edge itself. A stone here is almost wasted.', 'Safe, but it wins very little ground.', 'What most strong players would do. The third line takes ground.', 'What most strong players would do. The fourth line looks to the middle.', 'Too high, a teacher would say. This is the line AlphaGo chose. One commentator thought it was a mistake.', 'Far out. It is hard to hold anything from here.'];
    var chips = range(6).map(function (k) { return h('button.d-chip', { 'aria-pressed': 'false', onclick: function () {
      chips.forEach(function (c, j) { c.setAttribute('aria-pressed', String(j === k)); });
      st.setAttribute('cx', 20 + k * 40); st.style.visibility = ''; out.textContent = T[k + 1];
    } }, 'Line ' + (k + 1)); });
    out.textContent = 'The left side is the edge of the board.';
    fill(el, svg, out, h('div.d-chips', null, chips));
  };

  /* One step at a time, so that nobody has to be fast. */
  D.library = function (el) {
    var T = [['He sits down. The laptop is closed.', 0], ['He opens it. It asks for a password.', 0], ['He has typed the password and is chatting. His hands are on the keys.', 1], ['Behind him two people start to shout at each other. He looks up.', 2], ['He looks back at the screen and closes the laptop.', 0]];
    var R = ['Closed or locked, it only holds scrambled data. Nobody can read it, and now he knows about you.', 'He is faster than you. One key, and the screen is locked.', 'Now. The laptop is open and logged in, and everything on it can be read. This took a few seconds.'];
    var i = 0, line = h('p.scr-big'), out = say(), acts = h('div.d-row');
    function show() {
      line.textContent = T[i][0]; out.textContent = i === T.length - 1 ? 'The moment is over.' : 'Take it, or wait?';
      fill(acts, btn('Take the laptop', function () { out.textContent = R[T[i][1]]; fill(acts, again(el, 'library')); }), i < T.length - 1 ? btn('Wait', function () { i++; show(); }, true) : again(el, 'library'));
    }
    fill(el, h('div.scr', { role: 'status' }, line), out, acts); show();
  };

  D.phones = function (el) {
    choice(el, 'Somebody added a phone this week. That can be normal.', [
      ['Aisha', -1, 'You call Aisha. One phone, and it is the same as always.', 'Fine', '1 phone, since 2018'],
      ['Tomasz', -1, 'You call Tomasz. The old phone fell into a lake, and the new one is right here.', 'Fine', '1 phone, replaced last month'],
      ['Lena', 1, 'You call Lena. “A second phone? No. That was not me.” Somebody has the password and gets the codes. Now the real search begins.', 'Not hers', '2 phones, one added on Tuesday'],
      ['Marc', -1, 'You call Marc. One for work, one for home, both approved years ago.', 'Fine', '2 phones, since 2019']
    ]);
  };

  /* Letters come back one by one; after LOG the other computer sends three at once. */
  D.lo = function (el) {
    var W = 'LOGIN', i = 0, big = false, out = say(), sent = h('p.scr-big'), tray = h('div.tray'), acts = h('div.d-row');
    function show(t) { fill(tray, t.split('').map(function (c) { return h('b', null, c); })); }
    var next = function () {
      var c = W[i++]; sent.textContent = W.slice(0, i);
      if (c !== 'G') { show(c); out.textContent = 'The ' + c + ' comes back. One letter, and it fits the tray.'; return key(); }
      show('GIN'); tray.classList.add(big ? 'ok' : 'no');
      out.textContent = big ? 'The other computer knows the word and sends the rest at once: GIN. The tray is big enough, and you are logged in. It is an hour later.' : 'The other computer knows the word and sends the rest at once: GIN. Three letters in a tray for one. It crashes. What arrived is LO.';
      sent.textContent = big ? 'LOGIN' : 'LO';
      fill(acts, big ? again(el, 'lo') : btn('Make the tray bigger', function () { big = true; i = 0; tray.className = 'tray is-wide'; tray.textContent = ''; sent.textContent = ' '; out.textContent = 'Room for more than one letter. Try again.'; key(); }));
    };
    function key() { fill(acts, btn('Press ' + W[i], next)); }
    sent.textContent = ' ';
    out.textContent = 'The line to Stanford is open.';
    fill(el, h('div.scr', null, sent), h('p.tray-l', null, 'The tray in the other computer'), tray, out, acts); key();
  };

  /* Dalmellington, 8 October 2015: £8,000 moved, Enter pressed four times. */
  D.horizon = function (el) {
    var n = 0, out = say(), line = h('p.scr-big', null, 'Move £8,000. Press Enter.'), acts = row(btn('Enter', function () {
      n++;
      out.textContent = n < 4 ? ['The screen does not change.', 'Still the same screen.', 'Nothing. Is it broken?'][n - 1] : 'The screen closes at last.';
      if (n >= 4) bill();
    }), btn('Wait', function () { if (n) bill(); else out.textContent = 'Nothing has happened yet.'; }, true));
    function bill() {
      line.textContent = 'Recorded: £' + num(n * 8000);
      out.textContent = n === 1 ? 'You pressed once and waited, so the books are right. The screen gave you no reason to wait.' : 'Every press counted. You moved £8,000, and the books say £' + num(n * 8000) + '. £' + num((n - 1) * 8000) + ' is missing on paper, and you are asked to pay it.';
      fill(acts, again(el, 'horizon'));
    }
    out.textContent = 'The money is already in the bag.';
    fill(el, h('div.scr', { role: 'status' }, line), out, acts);
  };

  /* An invented message in which WEATHER fits in three places only. */
  D.enigma = function (el) {
    var MSG = 'UAPTKTTRAYEWDEGZTJXN', G = 'WEATHER', max = MSG.length - G.length, out = say();
    var top = MSG.split('').map(function (c) { return h('li', null, c); }), low = MSG.split('').map(function () { return h('li'); });
    var r = h('input', { type: 'range', id: 'en-r', min: 0, max: max, value: 0, oninput: function () { show(Number(this.value)); } });
    function show(p) {
      var hit = [];
      MSG.split('').forEach(function (c, i) {
        var g = G[i - p] || ''; low[i].textContent = g;
        var bad = g && g === c; if (bad && hit.indexOf(c) < 0) hit.push(c);
        top[i].className = bad ? 'no' : ''; low[i].className = bad ? 'no' : g ? 'on' : '';
      });
      out.textContent = hit.length ? 'Impossible. ' + hit.join(' and ') + (hit.length > 1 ? ' would stand for themselves.' : ' would stand for itself.') : 'No letter meets itself. The word could be here.';
    }
    fill(el, h('div.enig', null, h('ol', { 'aria-label': 'The secret message' }, top), h('ol', { 'aria-hidden': 'true' }, low)), h('label.d-range', { htmlFor: 'en-r' }, 'Move the word', r), out); show(0);
  };

  D.morris = function (el) {
    var FULL = 24, ASK = 200, g = grid(FULL, 'Room for 24 copies'), out = say(), stop = null;
    var chips = [['Every 7th time', 7], ['Every 50th time', 50], ['Never', 0]].map(function (c) {
      return h('button.d-chip', { 'aria-pressed': 'false', onclick: function () {
        if (stop) stop();
        chips.forEach(function (x) { x.setAttribute('aria-pressed', 'false'); }); this.setAttribute('aria-pressed', 'true');
        g.kids.forEach(function (x) { x.className = ''; }); g.kids[0].className = 'no'; el.classList.remove('is-bad');
        var asked = 0;
        stop = every(still ? 2 : 16, function () {
          asked++; var n = 1 + (c[1] ? Math.floor(asked / c[1]) : 0);
          if (g.kids[n - 1]) g.kids[n - 1].className = 'no';
          if (n >= FULL) { el.classList.add('is-bad'); out.textContent = 'Full after ' + asked + ' questions. The computer only runs copies of the worm now, and stops.'; return false; }
          out.textContent = asked + ' questions, ' + n + (n === 1 ? ' copy.' : ' copies.');
          if (asked < ASK) return true;
          out.textContent = c[1] ? ASK + ' questions, ' + n + ' copies. The computer is a little slower. It takes a lot longer to notice.' : 'One copy, and the computer works as before. But anybody could keep the worm out by always saying yes, and that worried him.';
          return false;
        });
      } }, c[0]);
    });
    out.textContent = 'One copy is running. How often should the worm ignore a yes?'; g.kids[0].className = 'no';
    fill(el, g.el, out, h('div.d-chips', null, chips));
  };

  /* 0.3433 s and 687 m after 100 hours, in a straight line: GAO, IMTEC-92-26, Appendix II. */
  D.patriot = function (el) {
    var t = h('p.big-w'), n = h('p.big-n'), out = say(), look = h('i.sky-look'), real = h('i.sky-real');
    var r = h('input', { type: 'range', id: 'pa-r', min: 0, max: 100, step: 1, value: 8, oninput: function () { show(Number(this.value)); } });
    function show(v) {
      var m = Math.round(687 * v / 100);
      t.textContent = v + (v === 1 ? ' hour' : ' hours') + ' without a restart'; n.textContent = (0.3433 * v / 100).toFixed(4) + ' seconds';
      look.style.left = 10 + v * 0.62 + '%';
      out.textContent = v === 0 ? 'Just started. The clock is right.' : 'The computer looks about ' + m + ' meters away from the place where the missile is.' + (v >= 100 ? ' It sees nothing there.' : '');
    }
    fill(el, t, n, h('div.sky', { 'aria-hidden': 'true' }, real, look), h('label.d-range', { htmlFor: 'pa-r' }, 'Hours', r), out); show(8);
  };

  D.border = function (el) {
    choice(el, 'The officer at the border has a list of weapons.', [
      ['On a floppy disk', 0, 'Software that encrypts is on the list, next to the weapons. Without a licence it stays here.', 'Stopped'],
      ['Sent over the internet', 0, 'That counts as export too. This is why Zimmermann was investigated for three years.', 'Stopped'],
      ['Printed in a book', 1, 'It is a book. Every shop may sell it, and on the other side somebody can scan it, page by page. The publisher had asked whether it was allowed. Nobody answered.', 'Have a nice trip']
    ]);
  };

  D.helpdesk = function (el) {
    choice(el, 'The caller is friendly and in a hurry.', [
      ['Reset it. All the details are right', 0, 'Every detail was on a public profile. You have just let a stranger in.', 'Too easy'],
      ['Ask for the date of birth', 0, 'It is given without a pause. A date of birth is not a secret.', 'Not enough'],
      ['Ask for the name of the manager', 0, 'Correct as well. That is on the profile of the manager.', 'Not enough'],
      ['Hang up and call the number on file', 1, 'The real person answers and has not lost anything. That one call is the end of the attack.', 'That works']
    ]);
  };

  /* Trial division: odd numbers only, up to the smaller prime. */
  D.rsa = function (el) {
    var P = [['4 digits', 47, 59], ['8 digits', 7907, 7919], ['14 digits', 1299709, 15485863]], out = say(), sum = h('p.big-n'), k = 0;
    var bars = h('div.xz-bars');
    var chips = P.map(function (p, i) { return h('button.d-chip', { onclick: function () { k = i; pick(); } }, p[0]); });
    function pick() {
      chips.forEach(function (c, j) { c.setAttribute('aria-pressed', String(j === k)); });
      sum.textContent = num(P[k][1] * P[k][2]); bars.textContent = ''; out.textContent = 'This is two prime numbers, multiplied. Which two?';
    }
    function find() {
      var n = P[k][1] * P[k][2], tries = 1, d = 3;
      while (n % d) { d += 2; tries++; }
      fill(bars, h('div.xz-bar', null, h('span', null, 'Closing'), h('i', { style: 'width:1%' }), h('b', null, '1 step')), h('div.xz-bar.is-slow', null, h('span', null, 'Opening'), h('i', { style: 'width:' + [6, 38, 100][k] + '%' }), h('b', null, num(tries) + ' tries')));
      out.textContent = num(d) + ' and ' + num(n / d) + '. ' + ['Your phone needs no time at all for that.', 'Longer numbers, many more tries.', 'Still quick for a computer. Real keys have more than 600 digits, and no computer has opened one in public.'][k];
    }
    fill(el, sum, h('div.d-chips', null, chips), bars, out, row(btn('Find the two numbers', find))); pick();
  };

  /* 150 to 200 faults a year, 70 to 80 percent by people: ICPC. */
  D.cable = function (el) {
    choice(el, 'Choose one.', [
      ['Sharks', 0, 'They are famous for it, but fish bites cause almost no damage.', 'Hardly ever'],
      ['Volcanoes and earthquakes', -1, 'It happens, as in Tonga, but it is not the usual reason.', 'Sometimes'],
      ['Fishing boats and anchors', 1, 'Yes. Between 70 and 80 percent of the damage is done by people, by accident.', 'Most of the time'],
      ['Spies', 0, 'They make the news. The numbers point to somebody else.', 'Rarely']
    ]);
  };

  Z.run(D);
})();
