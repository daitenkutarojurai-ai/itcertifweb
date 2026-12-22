/** src/career-quiz.js — shows the one suggestion that fits the answers. All of them are in the page. */
(function () {
  'use strict';
  var form = document.getElementById('quiz');
  var box = document.getElementById('starts');
  if (!form || !box) return;
  var head = document.getElementById('h-starts');
  var again = document.getElementById('again');
  var starts = Array.prototype.slice.call(box.querySelectorAll('[data-start]'));

  form.hidden = false;
  box.hidden = true;

  form.addEventListener('submit', function (e) {
    e.preventDefault();
    var a = {};
    ['field', 'level', 'hours'].forEach(function (k) {
      var x = form.querySelector('input[name="' + k + '"]:checked');
      a[k] = x ? x.value : '';
    });
    var id = a.field + '-' + a.level;
    if (!starts.some(function (s) { return s.getAttribute('data-start') === id; })) return;
    starts.forEach(function (s) {
      s.hidden = s.getAttribute('data-start') !== id;
      var plan = s.querySelector('[data-plan]');
      plan.href = plan.getAttribute('href').replace(/&hours=\d+/, '') + '&hours=' + a.hours;
    });
    head.textContent = 'Start with this exam';
    box.hidden = false;
    again.hidden = false;
    head.focus();
  });

  again.addEventListener('click', function () {
    box.hidden = true;
    form.querySelector('input:checked').focus();
  });
})();
