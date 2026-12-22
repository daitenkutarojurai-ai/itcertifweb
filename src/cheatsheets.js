/** src/cheatsheets.js — adds a copy button to each command. The search is in exam.js. */
(function () {
  'use strict';
  if (!navigator.clipboard) return;
  Array.prototype.forEach.call(document.querySelectorAll('.cheat dt'), function (dt) {
    var code = dt.querySelector('code');
    var b = document.createElement('button');
    b.type = 'button';
    b.className = 'copy';
    b.textContent = 'Copy';
    b.setAttribute('aria-label', 'Copy ' + code.textContent);
    b.addEventListener('click', function () {
      navigator.clipboard.writeText(code.textContent).then(function () { b.textContent = 'Copied'; }, function () { b.textContent = 'Not copied'; });
      setTimeout(function () { b.textContent = 'Copy'; }, 1600);
    });
    dt.appendChild(b);
  });
})();
