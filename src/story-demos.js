/**
 * src/story-demos.js — "try the mistake yourself": one small demo per story, plus the filter of /stories/.
 * A page asks for a demo with <div class="demo-stage" data-demo="xz">. What is inside that element
 * says the same thing in words, for readers without JavaScript; the demo replaces it.
 * Numbers that are not from a source are marked as invented in the text of the page.
 */
(function () {
  'use strict';
  var still = window.matchMedia && matchMedia('(prefers-reduced-motion: reduce)').matches;

  /** h('button.btn', { onclick: f }, 'Text', node, …) */
  function h(tag, props) {
    var t = tag.split('.'), e = document.createElement(t[0]), i, k;
    if (t.length > 1) e.className = t.slice(1).join(' ');
    if (t[0] === 'button') e.type = 'button';
    for (k in props || {}) {
      if (k.slice(0, 2) === 'on') e.addEventListener(k.slice(2), props[k]);
      else if (k in e && k !== 'list') e[k] = props[k];
      else e.setAttribute(k, props[k]);
    }
    for (i = 2; i < arguments.length; i++) add(e, arguments[i]);
    return e;
  }
  function add(e, kid) {
    if (kid == null) return;
    if (Array.isArray(kid)) kid.forEach(function (x) { add(e, x); });
    else e.appendChild(typeof kid === 'object' ? kid : document.createTextNode(kid));
  }
  function fill(e) { e.textContent = ''; for (var i = 1; i < arguments.length; i++) add(e, arguments[i]); return e; }
  var btn = function (text, fn, second) { return h('button.btn' + (second ? '.btn-2' : ''), { onclick: fn }, text); };
  var row = function () { return h('div.d-row', null, Array.prototype.slice.call(arguments)); };
  var say = function () { return h('p.d-say', { role: 'status' }); };
  var num = function (n) { return Math.round(n).toLocaleString('en-US'); };
  var range = function (n) { var a = []; for (var i = 0; i < n; i++) a.push(i); return a; };
  /** Runs step(i) every ms until it returns false. Returns a function that stops it. */
  function every(ms, step) { var i = 0, t = setInterval(function () { if (step(i++) === false) clearInterval(t); }, ms); return function () { clearInterval(t); }; }
  function toggle(label, on, fn) {
    var b = h('button.d-switch', { role: 'switch', 'aria-checked': String(!!on), onclick: function () { var v = b.getAttribute('aria-checked') !== 'true'; b.setAttribute('aria-checked', String(v)); fn(v); } }, h('span.d-knob'), h('span', null, label));
    return b;
  }

  var D = {};

  /* Two logins, one with the backdoor. Times: openwall.com/lists/oss-security/2024/03/29/4 */
  D.xz = function (el) {
    var ms = Math.random() < 0.5 ? [299, 807] : [807, 299], tried = [0, 0], ask = h('div.xz-ask'), out = say();
    var cols = [0, 1].map(function (i) {
      var name = 'Server ' + 'AB'[i], state = h('span.xz-state', null, 'Not tried yet');
      var b = h('button.xz-btn', { onclick: function () {
        b.disabled = true; b.classList.add('is-busy'); state.textContent = 'Logging in';
        setTimeout(function () {
          b.disabled = false; b.classList.remove('is-busy'); state.textContent = 'Logged in';
          b.classList.remove('is-done'); void b.offsetWidth; b.classList.add('is-done');
          tried[i]++;
          if (tried[0] && tried[1] && !ask.firstChild) question();
        }, ms[i]);
      } }, h('strong', null, name), state, h('span.xz-do', null, 'Log in'));
      return b;
    });
    function question() {
      add(ask, [h('p', null, 'Which one has the backdoor? Press them as often as you like.'), row(btn('Server A', function () { answer(0); }), btn('Server B', function () { answer(1); }))]);
    }
    function answer(i) {
      var slow = ms[0] > ms[1] ? 0 : 1;
      var bars = [0, 1].map(function (k) {
        return h('div.xz-bar' + (k === slow ? '.is-slow' : ''), null, h('span', null, 'Server ' + 'AB'[k]), h('i', { style: 'width:' + ms[k] / 9 + '%' }), h('b', null, '0.' + ms[k] + ' s'));
      });
      fill(ask, h('div.xz-bars', null, bars));
      out.textContent = (i === slow ? 'You felt it. ' : 'It was the other one. ') + 'Server ' + 'AB'[slow] + ' is about half a second slower. That delay was one of the odd signs Andres Freund followed.';
      if (el.getAttribute('data-more')) add(el, row(h('a.btn', { href: el.getAttribute('data-more') }, 'Read how it was found')));
    }
    fill(el, h('div.xz', null, cols), ask, out);
  };

  /* 21 fields, 20 values. crowdstrike.com root cause analysis */
  D.crowdstrike = function (el) {
    var cells = range(21).map(function (i) { return h('li', null, String(i + 1)); }), out = say(), acts = h('div.d-row');
    function start() {
      cells.forEach(function (c) { c.className = ''; });
      el.classList.remove('is-crash');
      out.textContent = 'The rule asks for 21 values.';
      fill(acts, btn('Start reading', function () {
        fill(acts);
        every(still ? 10 : 90, function (i) {
          cells[i].className = 'ok';
          if (i < 19) return true;
          out.textContent = '20 values read. The rule wants one more.';
          fill(acts, btn('Read value 21', crash), btn('Count the values first', check, true));
          return false;
        });
      }));
    }
    function crash() {
      cells[20].className = 'no'; el.classList.add('is-crash');
      out.textContent = 'There is no value 21. The program read memory that was not its own, and Windows stopped. On 19 July 2024 this happened to 8.5 million computers.';
      fill(acts, btn('Try again', start));
    }
    function check() {
      cells[20].className = 'skip';
      out.textContent = 'There are only 20 values, so the program leaves field 21 alone and keeps running. CrowdStrike added this check after the crash.';
      fill(acts, btn('Try again', start));
    }
    fill(el, h('ol.cells', { 'aria-label': 'The 21 fields' }, cells), out, acts);
    start();
  };

  /* The kill switch: an address that answers stops the worm. */
  D.wannacry = function (el) {
    var W = 10, H = 5, on = false, stop = null, out = say();
    var pcs = range(W * H).map(function () { return h('i'); });
    var go = btn('Let it loose', run);
    function reset() { if (stop) stop(); pcs.forEach(function (p) { p.className = ''; }); go.textContent = 'Let it loose'; go.disabled = false; }
    function run() {
      reset();
      var at = 22;
      if (on) {
        pcs[at].className = 'ask';
        out.textContent = 'It reaches the first computer and asks for the address. The address answers, so WannaCry stops. No file is locked.';
        return;
      }
      go.disabled = true;
      pcs[at].className = 'no';
      out.textContent = 'No answer from the address. It locks the files and looks for the next computer.';
      stop = every(still ? 20 : 140, function () {
        var hit = [];
        pcs.forEach(function (p, i) {
          if (p.className !== 'no') return;
          [[-1, 0], [1, 0], [0, -1], [0, 1]].forEach(function (d) {
            var x = i % W + d[0], y = Math.floor(i / W) + d[1];
            if (x >= 0 && x < W && y >= 0 && y < H && !pcs[y * W + x].className && Math.random() < 0.6) hit.push(y * W + x);
          });
        });
        hit.forEach(function (i) { pcs[i].className = 'no'; });
        var n = pcs.filter(function (p) { return p.className === 'no'; }).length;
        if (n < pcs.length) return true;
        out.textContent = 'All ' + n + ' computers in the office are locked. Nobody clicked on anything.';
        go.disabled = false; go.textContent = 'Run it again';
        return false;
      });
    }
    out.textContent = 'At the moment nobody owns the address.';
    fill(el, toggle('Register the web address', false, function (v) { on = v; reset(); out.textContent = v ? 'The address now exists and answers.' : 'At the moment nobody owns the address.'; }),
      h('div.office', { role: 'img', 'aria-label': 'An office with 50 computers' }, pcs), out, row(go));
  };

  /* A program that looks like a note. */
  D.iloveyou = function (el) {
    var full = false, out = say(), name = h('strong');
    var people = ['Anna', 'Ben', 'Chloe', 'David', 'Your boss', 'Grandma'].map(function (n) { return h('li', null, n); });
    var files = ['holiday.jpg', 'wedding.jpg', 'first-song.mp3', 'letter.doc'].map(function (n) { return h('li', null, n); });
    var show = function () { fill(name, 'LOVE-LETTER-FOR-YOU.TXT', full ? h('em', null, '.vbs') : null); };
    var open = btn('Open the attachment', function () {
      open.disabled = true;
      var all = people.concat(files.slice(0, 3));
      out.textContent = 'It is a program. It runs.';
      every(still ? 10 : 220, function (i) {
        all[i].className = 'no';
        if (i < all.length - 1) return true;
        out.textContent = 'Everybody you know has the same letter now, from you. Your pictures and music are overwritten.' + (full ? '' : ' Now show the file endings and look at the name again.');
        open.disabled = false; open.textContent = 'Start again';
        open.onclick = function (e) { e.stopImmediatePropagation(); all.forEach(function (x) { x.className = ''; }); D.iloveyou(el); };
        return false;
      });
    });
    show();
    fill(el, h('div.mail', null,
      h('p', null, 'From: somebody you know'), h('p.mail-s', null, 'ILOVEYOU'),
      h('p.mail-a', null, name)),
    toggle('Show file endings', false, function (v) { full = v; show(); }),
    h('div.d-two', null, h('div', null, h('h3', null, 'Your address book'), h('ul.tags', null, people)), h('div', null, h('h3', null, 'Your files'), h('ul.tags', null, files))),
    out, row(open));
  };

  /* Operator's screen against the real motor. Frequencies: Symantec dossier. */
  D.stuxnet = function (el) {
    var out = say(), hz = h('b', null, '1,064'), wheel = h('i.wheel'), real = h('div.gauge', null, h('h3', null, 'What the motor does'), wheel, h('p', null, hz, ' Hz'));
    var spin = function (n) { hz.textContent = num(n); wheel.style.animationDuration = n > 100 ? 1064 / n * 0.9 + 's' : '40s'; real.classList.toggle('is-bad', n > 1210 || n < 807); };
    var go = btn('Start the attack', function () {
      go.disabled = true;
      var plan = [[1410, 'The motor is pushed far above its limit of 1,210 Hz. The screen says 1,064.'], [1064, 'Back to normal. In reality, weeks pass.'], [2, 'Now it is almost stopped. The screen still says 1,064.'], [1064, 'Back to normal again. The operators have seen nothing. The machines have.']];
      var i = 0;
      (function next() {
        spin(plan[i][0]); out.textContent = plan[i][1];
        if (++i < plan.length) setTimeout(next, 3200); else { go.disabled = false; go.textContent = 'Start again'; }
      })();
    });
    out.textContent = 'Everything runs at 1,064 Hz.';
    var w2 = h('i.wheel'); w2.style.animationDuration = '0.9s';
    fill(el, h('div.d-two', null, h('div.gauge', null, h('h3', null, 'What the operators see'), w2, h('p', null, h('b', null, '1,064'), ' Hz')), real), out, row(go));
    spin(1064);
  };

  /* The first passwords of Mirai's list with the device they belong to: USENIX Security 2017. */
  D.mirai = function (el) {
    var LIST = ['123456', 'anko', 'pass', '888888', '666666', 'vizxv', '7ujMko0vizxv', '7ujMko0admin', 'dreambox', 'juantech', 'xc3511', 'OxhlwSG8', 'cat1029', 'hi3518', 'klv123', 'klv1234', 'jvbzd', 'admin', 'system', 'meinsm', '54321', '00000000', 'realtek'];
    var DEV = [['TV receiver', 'dreambox'], ['Video recorder', 'xc3511'], ['Security camera', 'hi3518'], ['Printer', '00000000'], ['A camera with a new password', null]];
    var out = say(), tries = h('ol.tries', { 'aria-hidden': 'true' }), stop = null;
    var picks = DEV.map(function (d) {
      return h('button.d-chip', { onclick: function () {
        if (stop) stop();
        picks.forEach(function (p) { p.setAttribute('aria-pressed', 'false'); }); this.setAttribute('aria-pressed', 'true');
        tries.textContent = ''; out.textContent = 'Trying';
        stop = every(still ? 5 : 110, function (i) {
          var li = h('li', null, LIST[i]); tries.appendChild(li);
          if (LIST[i] === d[1]) {
            li.className = 'ok';
            out.textContent = 'Open, at try ' + (i + 1) + '. The device keeps working, so its owner notices nothing. From now on it attacks when it is told to.';
            return false;
          }
          if (i < LIST.length - 1) return true;
          out.textContent = 'None of the factory passwords fits. Mirai gives up and calls the next address. That is all it takes to be safe from it.';
          return false;
        });
      }, 'aria-pressed': 'false' }, d[0]);
    });
    out.textContent = 'Choose a device to attack.';
    fill(el, h('div.d-chips', null, picks), tries, out);
  };

  /* Five payments. Only the Shalika order is real. */
  D.heist = function (el) {
    var ORDERS = [['Harbour Power Company', 3100000], ['Northgate Road Works', 1850000], ['Shalika Fandation', 20000000, 1], ['City Water Office', 960000], ['Delta Port Services', 4200000]];
    var i = 0, held = 0, wrong = 0, out = say(), slip = h('div.slip'), acts = h('div.d-row');
    function next() {
      var o = ORDERS[i];
      fill(slip, h('p', null, 'Payment ' + (i + 1) + ' of 5'), h('strong', null, o[0]), h('b', null, '$' + num(o[1])));
    }
    function choose(hold) {
      if (ORDERS[i][2]) held = hold; else if (hold) wrong++;
      if (++i < ORDERS.length) return next();
      slip.textContent = '';
      add(slip, [h('p', null, 'The one that really happened'), h('strong', null, 'Shalika ', h('em', null, 'Fandation')), h('b', null, '$20,000,000')]);
      out.textContent = (held ? 'You held it. ' + (wrong ? 'You also held ' + wrong + (wrong === 1 ? ' honest payment' : ' honest payments') + ', and those customers are calling now. ' : '') : 'You let it through. ') + 'It should say “foundation”. In 2016 somebody at the bank in between saw it and asked.';
      fill(acts, btn('Start again', function () { D.heist(el); }));
    }
    fill(el, slip, out, acts);
    add(acts, [btn('Approve', function () { choose(false); }), btn('Hold and ask', function () { choose(true); }, true)]);
    next();
  };

  /* $460 million in 45 minutes: SEC order 34-70694. */
  D.knight = function (el) {
    var RATE = 460e6 / 2700, bad = 1 + Math.floor(Math.random() * 7), loss = 0, speed = 0, last = 0, timer = null, secs = 0, open = false, found = false;
    var out = say(), money = h('p.loss', { 'aria-hidden': 'true' }, '$0'), acts = h('div.d-row');
    var tiles = range(8).map(function (i) {
      return h('button.srv', { disabled: true, onclick: function () {
        if (!open) return;
        if (i !== bad || found) { this.classList.add('off'); this.disabled = true; out.textContent = 'Server ' + (i + 1) + ' was working correctly. The loss goes on.'; return; }
        finish();
      } }, h('span', null, 'Server ' + (i + 1)), h('i'));
    });
    function tick() {
      var now = Date.now(), dt = (now - last) / 1000; last = now; secs += dt; loss += RATE * speed * dt;
      money.textContent = '\u2212$' + num(loss);
    }
    function finish() {
      clearInterval(timer); tick(); open = false; found = true;
      tiles.forEach(function (t, k) { t.disabled = true; if (k === bad) t.classList.add('bad'); });
      out.textContent = 'Stopped after ' + num(secs) + (Math.round(secs) === 1 ? ' second' : ' seconds') + ', for $' + num(loss) + '. Server ' + (bad + 1) + ' never got the new code. Knight needed 45 minutes.';
      fill(acts, btn('Start again', function () { D.knight(el); }));
    }
    var copy = btn('Copy the new code', function () {
      copy.disabled = true;
      every(still ? 10 : 170, function (i) {
        if (i !== bad) tiles[i].classList.add('ok');
        if (i < 7) return true;
        out.textContent = 'Copying is finished. The market opens at 9:30.';
        fill(acts, btn('Open the market', start));
        return false;
      });
    });
    function start() {
      open = true; speed = 1; last = Date.now(); timer = setInterval(tick, 60);
      tiles.forEach(function (t) { t.disabled = false; });
      out.textContent = 'One server is buying and selling on its own. Which one? Press it to switch it off.';
      fill(acts, btn('Take the new code off the good servers', function () {
        speed = 8; this.disabled = true;
        tiles.forEach(function (t) { t.classList.remove('ok'); });
        out.textContent = 'That is what Knight tried. Now all eight run the old program, and you can no longer see which one it was.';
      }, true), btn('Pull the plug on everything', finish, true));
    }
    out.textContent = 'Eight servers are waiting for the update.';
    fill(el, h('div.srvs', null, tiles), money, out, acts); add(acts, copy);
  };

  /* Ask for more letters than you sent. The memory is invented. */
  D.heartbleed = function (el) {
    var MEM = 'bird' + ' user=maria.k password=Sunflower88 | Dear Tom, the new address is 14 Mill Lane, please do not tell anybody yet | card 5500 0000 0000 0004 exp 11/16 | session=9f41c7e2 | BEGIN PRIVATE KEY 4b7e19d2a0';
    var ans = h('p.bleed'), n = h('output', null, '4'), out = say();
    function show(v) {
      n.textContent = v;
      fill(ans, MEM.slice(0, 4), h('em', null, MEM.slice(4, v)));
      out.textContent = v <= 4 ? 'Four letters asked, four letters sent back.' : 'You sent 4 letters and asked for ' + v + '. The server adds ' + (v - 4) + ' from its own memory.';
    }
    var id = 'hb-n';
    fill(el, h('p.hb-q', null, 'You: are you still there? Then send back the word ', h('strong', null, 'bird'), ', it has ', n, ' letters.'),
      h('label.d-range', { htmlFor: id }, 'How long you say it is', h('input', { type: 'range', id: id, min: 4, max: MEM.length, value: 4, oninput: function () { show(Number(this.value)); } })),
      h('p.hb-a', null, 'Server:'), ans, out);
    show(4);
  };

  /* 16-bit signed number: 32,767 is the end. */
  D.ariane = function (el) {
    var bits = range(16).map(function () { return h('i'); }), val = h('b', null, '0'), out = say(), rocket = h('div.rk', { 'aria-hidden': 'true' });
    function show(v) {
      val.textContent = num(v);
      var over = v > 32767;
      bits.forEach(function (b, i) { b.className = over ? 'no' : (v >> (15 - i)) & 1 ? 'on' : ''; });
      el.classList.toggle('is-over', over);
      out.textContent = over ? num(v) + ' does not fit. The computer stops with an error, and the backup has the same program.' : v > 28000 ? 'Close to the edge. The largest number that fits is 32,767.' : 'The number fits. The rocket flies straight.';
    }
    fill(el, h('div.ar', null, h('div', null, h('p.ar-n', null, val), h('div.bits', { role: 'img', 'aria-label': 'The 16 bits of the number' }, bits)), rocket),
      h('label.d-range', { htmlFor: 'ar-v' }, 'Value for the sideways speed', h('input', { type: 'range', id: 'ar-v', min: 0, max: 45000, step: 1, value: 0, oninput: function () { show(Number(this.value)); } })), out);
    show(0);
  };

  /* 226 km planned, 57 km flown, 80 km needed: NASA Mishap Investigation Board. */
  D.mars = function (el) {
    var out = say(), NS = 'http://www.w3.org/2000/svg';
    var svg = document.createElementNS(NS, 'svg');
    svg.setAttribute('viewBox', '0 0 560 250'); svg.setAttribute('role', 'img'); svg.setAttribute('aria-label', 'Mars seen from the side with the path of the probe'); svg.setAttribute('class', 'mars');
    svg.innerHTML = '<circle class="m-air" cx="280" cy="560" r="410"/><circle class="m-ball" cx="280" cy="560" r="370"/>' +
      '<path class="m-path" data-u="n" pathLength="1" d="M-10 20 Q 290 128 570 34"/><path class="m-path" data-u="p" pathLength="1" d="M-10 20 Q 170 152 292 162"/>' +
      '<text x="280" y="234" text-anchor="middle">Mars</text><text x="548" y="136" text-anchor="end">80 km limit</text>';
    var acts = row(btn('Newtons', function () { fly('n'); }), btn('Pounds', function () { fly('p'); }, true));
    function fly(u) {
      svg.classList.remove('fly-n', 'fly-p'); void svg.getBoundingClientRect(); svg.classList.add('fly-' + u);
      out.textContent = u === 'n' ? 'Both programs use newtons. The probe passes 226 km above Mars, as planned.' : 'The next program reads the pounds as newtons, and every push counts 4.45 times too little. The probe comes in at 57 km. It needed 80.';
    }
    out.textContent = 'The program that reads the file expects newtons.';
    fill(el, svg, out, acts);
  };

  /* Doubling every 8.5 seconds up to the 75,000 hosts CAIDA counted. */
  D.slammer = function (el) {
    var MAX = 75000, t0 = 0, fast = 1, passed = 0, timer = null, out = say(), n = h('b', null, '1'), clock = h('span', null, '0:00'), blob = h('i.blob');
    var mmss = function (s) { return Math.floor(s / 60) + ':' + ('0' + Math.floor(s % 60)).slice(-2); };
    function tick() {
      var now = Date.now(); passed += (now - t0) / 1000 * fast; t0 = now;
      var c = Math.min(MAX, Math.pow(2, passed / 8.5));
      n.textContent = num(c); clock.textContent = mmss(passed); blob.style.transform = 'scale(' + Math.max(0.012, Math.sqrt(c / MAX)) + ')';
      if (c >= MAX) {
        clearInterval(timer);
        out.textContent = '75,000 servers in ' + mmss(passed) + '. The real worm needed about ten minutes, because it filled the network and got in its own way.';
        fill(acts, btn('Start again', function () { D.slammer(el); }));
      }
    }
    var acts = row(btn('Let it go', function () {
      t0 = Date.now(); timer = setInterval(tick, 80); out.textContent = 'This is the real speed. For a while it looks harmless.';
      fill(acts, btn('Stop it', function () { clearInterval(timer); out.textContent = 'You stopped it at ' + n.textContent + ' servers after ' + clock.textContent + '. In 2003 nobody was that fast.'; fill(acts, btn('Start again', function () { D.slammer(el); })); }),
        btn('Ten times faster', function () { fast = 10; this.disabled = true; out.textContent = 'Now it runs ten times faster than the real worm.'; }, true));
    }));
    out.textContent = 'One server is infected.';
    fill(el, h('div.sl', null, h('div.sl-pic', { 'aria-hidden': 'true' }, blob), h('dl.sl-n', null, h('div', null, h('dt', null, 'Infected servers'), h('dd', null, n)), h('div', null, h('dt', null, 'Time'), h('dd', null, clock)))), out, acts);
    blob.style.transform = 'scale(.012)';
  };

  /* db1 was the live database, db2 the copy: GitLab's report. */
  D.gitlab = function (el) {
    var order = Math.random() < 0.5 ? ['db1', 'db2'] : ['db2', 'db1'], out = say();
    var wins = order.map(function (db) {
      var log = h('p.term-l', null, 'root@' + db + ':~# '), b = h('button.btn', { onclick: function () { run(db); } }, 'Empty the folder here');
      return h('div.term', null, h('p.term-t', null, db + '.cluster.gitlab.com'), log, b);
    });
    function run(db) {
      wins.forEach(function (w) { w.querySelector('button').disabled = true; });
      var i = order.indexOf(db), log = wins[i].querySelector('.term-l');
      if (db === 'db2') {
        wins[i].classList.add('ok'); add(log, 'folder emptied');
        out.textContent = 'Right, db2 is the broken copy. The live database on db1 is safe. At 23:30, after a long evening, it is easier to get this wrong than it looks here.';
        return more();
      }
      wins[i].classList.add('no');
      var gb = h('span', null, '0'); add(log, ['deleted ', gb, ' GB']);
      out.textContent = 'That is db1, the live database.';
      every(still ? 5 : 60, function (k) {
        gb.textContent = Math.min(300, (k + 1) * 12);
        if ((k + 1) * 12 < 300) return true;
        out.textContent = 'That was db1, the live database. About 300 GB are gone in a second or two. This is what happened at GitLab.';
        more(); return false;
      });
    }
    function more() { add(el, row(btn('Try again', function () { D.gitlab(el); }, true))); }
    fill(el, h('div.terms', null, wins), out);
  };

  /* Invented numbers: AWS never published the input. */
  D.s3 = function (el) {
    var ALL = 40, NEED = 30, limit = false, out = say(), nodes = range(ALL).map(function () { return h('i'); });
    var clear = function () { nodes.forEach(function (x) { x.className = ''; }); el.classList.remove('is-down'); };
    var chips = [4, 14, 40].map(function (n) {
      return h('button.d-chip', { onclick: function () {
        clear();
        if (limit && ALL - n < NEED) { out.textContent = 'Refused. The service needs ' + NEED + ' servers, and this would leave ' + (ALL - n) + '. Nothing was removed.'; return; }
        nodes.slice(ALL - n).forEach(function (x) { x.className = 'no'; });
        var down = ALL - n < NEED;
        el.classList.toggle('is-down', down);
        out.textContent = down ? n + ' servers are gone and only ' + (ALL - n) + ' are left. The service stops, and it needs a full restart.' : '4 servers removed. Nobody notices. Now slip on the keyboard: remove 14 or 40.';
      } }, 'Remove ' + n);
    });
    out.textContent = 'All 40 servers are running. The service needs 30 of them.';
    fill(el, h('div.nodes', { role: 'img', 'aria-label': '40 servers' }, nodes), out, h('div.d-chips', null, chips), toggle('Put a limit in the tool', false, function (v) { limit = v; clear(); out.textContent = v ? 'The tool now refuses to go below 30 servers.' : 'The tool does whatever you type.'; }));
  };

  D.facebook = function (el) {
    var out = say(), WAYS = [
      ['Log in from home', 0, 'No connection. You would come in over the network that is down.'],
      ['Use the internal repair tools', 0, 'They do not load. They need the same address service that has disappeared.'],
      ['Drive to the data center', 1, 'That works. It takes a while: the building and the machines are made to keep people out. Then you bring the traffic back slowly, step by step.']
    ];
    out.textContent = 'The network is down, everywhere, at once.';
    fill(el, h('div.ways2', null, WAYS.map(function (w) {
      var b = h('button.way2', { onclick: function () { b.classList.add(w[1] ? 'ok' : 'no'); out.textContent = w[2]; } }, h('strong', null, w[0]), h('span', { 'aria-hidden': 'true' }));
      return b;
    })), out);
  };

  D.leftpad = function (el) {
    var gone = false, out = say(), res = h('code'), t = h('input', { type: 'text', value: '5', maxLength: 6, id: 'lp-t' }), w = h('input', { type: 'number', value: 3, min: 1, max: 12, id: 'lp-w' });
    var blocks = ['Your app', 'the tool that builds it', 'a helper it uses', 'left-pad'].map(function (x) { return h('li', null, x); });
    function show() {
      res.textContent = gone ? 'Error: left-pad not found' : '"' + t.value.padStart(Math.min(12, Number(w.value) || 0), '0') + '"';
      el.classList.toggle('is-gone', gone);
      out.textContent = gone ? 'You did not write left-pad, and you may never have heard of it. Your app still cannot be built.' : 'Four blocks, and only the top one is yours.';
      b.textContent = gone ? 'Put it back' : 'Remove left-pad';
    }
    t.addEventListener('input', show); w.addEventListener('input', show);
    var b = btn('', function () { gone = !gone; show(); });
    fill(el, h('div.lp', null, h('div', null, h('p.lp-in', null, h('label', { htmlFor: 'lp-t' }, 'Text', t), h('label', { htmlFor: 'lp-w' }, 'Length', w)), h('p.lp-out', null, res)), h('ol.tower', null, blocks)), out, row(b));
    show();
  };

  function run(D) {
    Array.prototype.forEach.call(document.querySelectorAll('[data-demo]'), function (el) {
      var f = D[el.getAttribute('data-demo')];
      if (f) { f(el); el.classList.add('is-ready'); }
    });
  }
  /* For src/story-demos-2.js, which holds more demos. */
  window.ZDS = { h: h, add: add, fill: fill, btn: btn, row: row, say: say, num: num, range: range, every: every, toggle: toggle, still: still, run: run };
  function start() {
    run(D);
    var bar = document.getElementById('story-filter'), list = document.querySelectorAll('#stories > li');
    if (!bar) return;
    bar.hidden = false;
    var show = function (k) {
      Array.prototype.forEach.call(bar.children, function (b) { b.setAttribute('aria-pressed', String(b.getAttribute('data-show') === k)); });
      Array.prototype.forEach.call(list, function (li) { li.hidden = !!k && li.getAttribute('data-kind') !== k; });
    };
    bar.addEventListener('click', function (e) { var b = e.target.closest('button'); if (b) show(b.getAttribute('data-show')); });
  }
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', start); else start();
})();
