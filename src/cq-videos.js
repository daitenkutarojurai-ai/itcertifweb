// Video blocks written by scripts/gen-video-sections.js.
// 1. A poster click swaps in the youtube-nocookie player (the only moment YouTube loads).
// 2. A scheduled video ships hidden; once its go-live time has passed it is revealed here,
//    within the grid's data-max, so the page doesn't wait for the next deploy.
(function () {
  'use strict';
  var now = new Date().toISOString();

  document.querySelectorAll('.cqv-grid, .cqv-eps').forEach(function (grid) {
    var max = Number(grid.getAttribute('data-max')) || Infinity;
    var shown = 0;
    grid.querySelectorAll('.cqv-card, .cqv-ep').forEach(function (card) {
      var show = card.getAttribute('data-live') <= now && shown < max;
      card.hidden = !show;
      if (show) shown++;
    });
    grid.hidden = shown === 0;
  });

  var warmed = false;
  function warm() {
    if (warmed) return;
    warmed = true;
    ['https://www.youtube-nocookie.com', 'https://i.ytimg.com'].forEach(function (href) {
      var l = document.createElement('link');
      l.rel = 'preconnect';
      l.href = href;
      document.head.appendChild(l);
    });
  }

  document.addEventListener('pointerover', function (e) {
    if (e.target.closest && e.target.closest('.cqv-thumb, .cqv-ep-link')) warm();
  });

  function player(a) {
    var f = document.createElement('iframe');
    f.src = 'https://www.youtube-nocookie.com/embed/' + a.getAttribute('data-yt') + '?autoplay=1&playsinline=1&rel=0';
    f.title = a.getAttribute('aria-label').replace(/^Play: /, '');
    f.allow = 'accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture; web-share';
    f.allowFullscreen = true;
    f.className = 'cqv-frame';
    return f;
  }

  document.addEventListener('click', function (e) {
    var a = e.target.closest && e.target.closest('.cqv-thumb[data-yt], .cqv-ep-link[data-yt]');
    if (!a || e.metaKey || e.ctrlKey || e.shiftKey) return;
    e.preventDefault();
    var f = player(a);
    if (a.classList.contains('cqv-ep-link')) {
      // The row stays; the player opens under it and the row link now goes to YouTube.
      var wrap = document.createElement('div');
      wrap.className = 'cqv-ep-player';
      wrap.appendChild(f);
      a.parentNode.appendChild(wrap);
      a.parentNode.classList.add('is-open');
      a.removeAttribute('data-yt');
    } else {
      a.replaceWith(f);
    }
    f.focus();
  });
})();
