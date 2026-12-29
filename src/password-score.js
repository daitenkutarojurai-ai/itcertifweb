/**
 * src/password-score.js — how many guesses a password needs, and how long that takes.
 * Used by /password/ in the browser and by scripts/lib/story-pages.js for the examples.
 * Everything runs here: the password is never sent, stored or logged.
 *
 * The password is cut into the cheapest pieces an attacker would try: common passwords, words,
 * years, rows of keys, repeats, dates. What is left counts as random characters. On purpose it
 * is careful: letters that look like a word count as a word.
 */
(function (root) {
  'use strict';
  // Guesses per second of one Nvidia RTX 4090, from the hashcat benchmark linked on the page.
  var FAST = 164.1e9, SLOW = 184000;

  // The passwords people really use, most common first.
  var COMMON = ('123456 password 12345678 qwerty 123456789 12345 1234 111111 1234567 dragon 123123 baseball abc123 football monkey letmein shadow master 666666 ' +
    'qwertyuiop 123321 mustang 1234567890 michael 654321 superman 1qaz2wsx 7777777 121212 000000 qazwsx 123qwe killer trustno1 jordan jennifer zxcvbnm asdfgh ' +
    'hunter buster soccer harley batman andrew tigger sunshine iloveyou 2000 charlie robert thomas hockey ranger daniel starwars 112233 george computer michelle ' +
    'jessica pepper 1111 zxcvbn 555555 11111111 131313 freedom 777777 pass maggie 159753 aaaaaa ginger princess joshua cheese amanda summer love ashley nicole ' +
    'chelsea matthew access yankees 987654321 dallas austin thunder taylor matrix admin welcome login hello flower secret passw0rd winter spring autumn lovely ' +
    'samsung google apple internet qwerty123 password1 password123 admin123 root toor guest test changeme default user demo azerty azertyuiop motdepasse soleil ' +
    'bonjour loulou marseille doudou chocolat pokemon minecraft naruto liverpool arsenal barcelona juventus realmadrid ferrari porsche mercedes yamaha blink182 ' +
    'babygirl angel jesus family friends forever butterfly purple orange banana cookie chocolate coffee diamond silver golden phoenix tiger eagle falcon wolf ' +
    'lion bear panther rabbit chicken dolphin elephant cowboy captain wizard warrior knight ninja pirate samurai angela anthony william christian alexander ' +
    'patrick richard steven jason justin brandon jonathan nicholas benjamin samuel oliver sophie emma laura sarah anna maria julia martin peter david james john').split(' ');
  // Everyday words, months and days. The order does not matter.
  var WORDS = ('able about above again air all animal answer apple april area arm army art august autumn away baby back ball bank base bath beach bed bell best bike bird black ' +
    'blood blue board boat body bone book born bottle box boy bread bridge bright bring brother brown build bus busy butter button buy cable cactus cake call camera camp car card care ' +
    'carry castle cat chair change child church circle city class clean clear clock cloud coat code cold color colour come control cook cool copper corn country cow cream cross cup dance dark data ' +
    'daughter day december deep desk dinner doctor dog door double down dream drink drive dry dust earth east easy egg eight engine evening eye face fall farm fast father february field fire first ' +
    'fish five flag floor fly food foot forest fork four free fresh friday friend front fruit game garden gate girl glass go gold good grass great green grey ground guitar hair half hand ' +
    'happy hard hat head heart heavy help high hill home honey horse hot hotel hour house ice idea iron island january jacket july june jump key kid king kitchen knife lady lake lamp land large ' +
    'last laugh leaf leather left lemon letter library life light line little lock long lost lucky lunch machine magic mail man map march market may meat metal middle milk mind mirror monday money month ' +
    'moon morning mother mountain mouse mouth movie music name near neck new night nine north nose november number ocean october office oil old one open paint paper park party peace pen pencil people ' +
    'phone photo piano picture pink place plane plant plate play pocket point police pool power queen quick quiet radio rain red rice right ring river road rock roof room rope rose round run sad safe ' +
    'salt sand saturday school science sea season september seven ship shirt shoe shop short sign simple sing sister six sky sleep slow small smile snow soap sock soft song soup south space spoon sport ' +
    'square stage star station steel stone stop storm story street strong sugar sun sunday super sweet swim table tail tall tea ten three thursday time tiny today toe tomato top tower town toy train ' +
    'tree truck tuesday turn two uncle under universe valley video village violin voice wall warm watch water wave way wednesday week west wheel white wild wind window wine wing woman wood word work world yellow young zebra zero').split(' ');
  var ROWS = ['1234567890', 'qwertyuiop', 'asdfghjkl', 'zxcvbnm', 'azertyuiop', 'qsdfghjklm', 'wxcvbn', '1qaz2wsx3edc4rfv5tgb6yhn', 'abcdefghijklmnopqrstuvwxyz'];
  var LEET = { '@': 'a', '4': 'a', '3': 'e', '1': 'i', '!': 'i', '0': 'o', '$': 's', '5': 's', '7': 't', '8': 'b' };

  var rank = {}, i;
  for (i = COMMON.length - 1; i >= 0; i--) rank[COMMON[i]] = i + 1;
  var word = {};
  for (i = 0; i < WORDS.length; i++) word[WORDS[i]] = 1;

  var unleet = function (s) { return s.replace(/[@431!0$578]/g, function (c) { return LEET[c]; }); };
  /** How much a change of capitals multiplies the work. */
  function caps(s) {
    if (s === s.toLowerCase()) return 1;
    if (/^[A-Z][^A-Z]*$/.test(s) || s === s.toUpperCase()) return 2;
    var up = s.replace(/[^A-Z]/g, '').length;
    return Math.pow(2, Math.min(up, 6) + 1);
  }
  function row(s) {
    if (s.length < 3) return false;
    var back = s.split('').reverse().join('');
    return ROWS.some(function (r) { return r.indexOf(s) >= 0 || r.indexOf(back) >= 0; });
  }
  /** The cheapest known way to guess a piece: [guesses, reason], or null. */
  function known(s) {
    var low = s.toLowerCase(), flat = unleet(low), c = caps(s), leet = flat !== low;
    var best = null;
    var add = function (g, why) { if (!best || g < best[0]) best = [g, why]; };
    if (rank[low]) add(rank[low] * c, 'common');
    if (leet && rank[flat]) add(rank[flat] * c * 4, 'common');
    if (s.length > 2 && word[low]) add(8000 * c, 'word');
    if (s.length > 3 && leet && word[flat]) add(8000 * c * 4, 'word');
    if (/^(19[4-9]\d|20[0-4]\d)$/.test(s)) add(110, 'year');
    if (/^(0?[1-9]|[12]\d|3[01])[-/. ]?(0?[1-9]|1[0-2])[-/. ]?((19|20)?\d\d)$/.test(s) && s.length > 5) add(37000 * 4, 'date');
    if (row(low)) add(200 * s.length * c, 'row');
    if (s.length > 2 && /^(.)\1+$/.test(s)) add(40 * s.length, 'repeat');
    if (s.length > 5) {
      for (var n = 2; n <= s.length / 2; n++) if (s.length % n === 0 && s === new Array(s.length / n + 1).join(s.slice(0, n))) add(Math.pow(36, Math.min(n, 5)) * 4, 'repeat');
    }
    // Letters that can be spoken count as a word or a name we do not have in the list.
    if (/^[a-z]{4,12}$/.test(flat) && !/[^aeiouy]{4}|[aeiou]{4}/.test(flat) && (!leet || (s.length > 5 && c <= 2)) && /[a-z]{2}/i.test(s)) {
      var v = flat.replace(/[^aeiouy]/g, '').length / s.length;
      if (v >= 0.2 && v <= 0.67 && (s.length > 4 || c <= 2)) add(20000 * c * (leet ? 4 : 1), 'word');
    }
    return best;
  }

  /** { guesses, parts: [{ s, why }] } — why is empty for characters that look random. */
  function score(p) {
    var size = 0;
    if (/[a-z]/.test(p)) size += 26;
    if (/[A-Z]/.test(p)) size += 26;
    if (/\d/.test(p)) size += 10;
    if (/[^a-zA-Z\d]/.test(p)) size += /[^\x20-\x7e]/.test(p) ? 100 : 33;
    var one = Math.log10(size || 1), best = [0], from = [null], a, b, k, cost;
    for (b = 1; b <= p.length; b++) {
      var sep = p[b - 1] === ' ' || p[b - 1] === '-' || p[b - 1] === '.' || p[b - 1] === '_';
      best[b] = best[b - 1] + (sep ? 0.1 : p[b - 1] === '!' && b === p.length ? 0.7 : one);
      from[b] = [b - 1, ''];
      for (a = Math.max(0, b - 24); a < b - 1; a++) {
        k = known(p.slice(a, b));
        if (!k) continue;
        cost = best[a] + Math.log10(k[0]);
        if (cost < best[b] - 1e-9) { best[b] = cost; from[b] = [a, k[1]]; }
      }
    }
    var parts = [];
    for (b = p.length; b > 0; b = a) {
      a = from[b][0];
      if (!from[b][1] && parts.length && !parts[0].why) parts[0].s = p.slice(a, b) + parts[0].s;
      else parts.unshift({ s: p.slice(a, b), why: from[b][1] });
    }
    return { guesses: Math.pow(10, best[p.length]), parts: parts };
  }

  function round(n) { return n < 10 ? Math.round(n) : Number(n.toPrecision(2)); }
  function words(sec) {
    var U = [[60, 'second'], [3600, 'minute'], [86400, 'hour'], [86400 * 60, 'day'], [31557600 * 2, 'month']];
    var D = [1, 60, 3600, 86400, 2629800];
    if (sec < 1) return 'less than a second';
    for (var j = 0; j < U.length; j++) {
      if (sec < U[j][0]) { var n = Math.max(1, round(sec / D[j])); return n + ' ' + U[j][1] + (n === 1 ? '' : 's'); }
    }
    var y = sec / 31557600;
    if (y < 1000) return round(y) + ' years';
    if (y < 1e6) return round(y / 1000) + ' thousand years';
    if (y < 1e9) return round(y / 1e6) + ' million years';
    if (y < 13.8e9) return round(y / 1e9) + ' billion years';
    return 'longer than the universe has existed';
  }
  /** On average half of the guesses are needed. */
  function times(guesses) { return { fast: words(guesses / 2 / FAST), slow: words(guesses / 2 / SLOW) }; }

  var api = { score: score, times: times, words: words, COMMON: COMMON };
  if (typeof module !== 'undefined' && module.exports) { module.exports = api; return; }

  /* ── The page ─────────────────────────────────────────────────────── */
  var $ = function (id) { return document.getElementById(id); };
  var input = $('pw-in'), out = $('pw-out'), eye = $('pw-eye');
  if (!input || !out) return;
  var WHY = {
    common: 'is one of the passwords everybody uses', word: 'is a word or a name, or looks like one', year: 'is a year',
    date: 'is a date', row: 'is a row of keys', repeat: 'repeats itself'
  };
  function el(tag, cls, text) { var e = document.createElement(tag); if (cls) e.className = cls; if (text != null) e.textContent = text; return e; }
  function line(label, value) { var d = el('div'); d.appendChild(el('dt', '', label)); d.appendChild(el('dd', '', value)); return d; }
  function show() {
    var p = input.value;
    out.hidden = !p;
    out.textContent = '';
    if (!p) return;
    var r = score(p), t = times(r.guesses);
    var dl = el('dl', 'pw-times');
    dl.appendChild(line('On a careless website', t.fast));
    dl.appendChild(line('On a careful website', t.slow));
    out.appendChild(dl);
    var found = r.parts.filter(function (x) { return x.why; });
    if (found.length) {
      out.appendChild(el('p', 'pw-h', 'What makes it easier to guess'));
      var ul = el('ul');
      found.slice(0, 6).forEach(function (x) {
        var li = el('li');
        li.appendChild(el('code', '', input.type === 'password' ? new Array(x.s.length + 1).join('\u2022') : x.s));
        li.appendChild(document.createTextNode(' ' + WHY[x.why]));
        ul.appendChild(li);
      });
      out.appendChild(ul);
    } else out.appendChild(el('p', '', p.length < 8 ? 'It follows no pattern, but it is short. Every extra character multiplies the work.' : 'We found no word, name, date or row of keys in it.'));
  }
  input.addEventListener('input', show);
  $('pw').addEventListener('submit', function (e) { e.preventDefault(); show(); });
  eye.addEventListener('click', function () {
    var on = input.type === 'password';
    input.type = on ? 'text' : 'password';
    eye.setAttribute('aria-pressed', String(on));
    eye.textContent = on ? 'Hide' : 'Show';
    show();
    input.focus();
  });
})(this);
