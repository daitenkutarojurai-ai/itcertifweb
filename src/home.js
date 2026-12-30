/**
 * src/home.js — the homepage. Everything on the page can be read and used without this file; it adds
 *  - the fall of the dominoes at the top, when somebody pushes the small one
 *  - the newsletter form
 * It reads the existing localStorage keys and never removes one.
 */
(function () {
  'use strict';
  var $ = function (id) { return document.getElementById(id); };
  var get = function (k) { try { return localStorage.getItem(k); } catch (e) { return null; } };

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
      push.textContent = 'Stand them up';
      out.textContent = 'One small push was enough. Every story here starts that small.';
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
      if (film.currentTime) film.currentTime = 0;
      film.playbackRate = still ? 8 : 1;                           // reduced motion: only the end is shown
      var p = film.play();
      if (p && p.catch) p.catch(function () { if (state === 'falling') failed(); });
    }
    film.addEventListener('playing', function () { if (state === 'falling' && !still) { film.classList.add('on'); watch(); } });
    film.addEventListener('ended', function () { film.classList.add('on'); down(); });
    film.addEventListener('error', function () { if (state === 'falling') failed(); });
    push.addEventListener('click', go);
    art.addEventListener('click', go);
    push.addEventListener('pointerenter', load);
    push.addEventListener('focus', load);
    var net = navigator.connection || {};
    if (!net.saveData) window.addEventListener('load', function () { setTimeout(load, 1500); });
  })();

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

  newsletter();
  reloadOnUpdate();
})();
