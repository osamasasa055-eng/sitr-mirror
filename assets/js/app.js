/* سِتر · سكربت مشترك: القائمة، التخزين المحلي، التنزيل، قوائم التحقق */
(function () {
  'use strict';

  /* ---------- القائمة على الجوال ---------- */
  var toggle = document.querySelector('.nav-toggle');
  var nav = document.getElementById('site-nav');
  if (toggle && nav) {
    toggle.addEventListener('click', function () {
      var open = nav.classList.toggle('open');
      toggle.setAttribute('aria-expanded', open ? 'true' : 'false');
    });
    document.addEventListener('keydown', function (e) {
      if (e.key === 'Escape' && nav.classList.contains('open')) {
        nav.classList.remove('open');
        toggle.setAttribute('aria-expanded', 'false');
        toggle.focus();
      }
    });
  }

  /* ---------- تخزين محلي ---------- */
  var PREFIX = 'sitr:';
  function store(key, value) {
    try {
      if (value === undefined) {
        var raw = localStorage.getItem(PREFIX + key);
        return raw === null ? null : JSON.parse(raw);
      }
      localStorage.setItem(PREFIX + key, JSON.stringify(value));
    } catch (e) { /* التخزين قد يكون معطّلًا */ }
    return null;
  }
  window.Sitr = window.Sitr || {};
  window.Sitr.store = store;

  /* ---------- تنزيل ملف نصي ---------- */
  window.Sitr.downloadText = function (filename, text) {
    var blob = new Blob(['\ufeff' + text], { type: 'text/plain;charset=utf-8' });
    var url = URL.createObjectURL(blob);
    var a = document.createElement('a');
    a.href = url;
    a.download = filename;
    document.body.appendChild(a);
    a.click();
    setTimeout(function () { URL.revokeObjectURL(url); a.remove(); }, 1200);
  };

  window.Sitr.stamp = function (d) {
    d = d || new Date();
    function p(n) { return String(n).padStart(2, '0'); }
    return d.getFullYear() + '-' + p(d.getMonth() + 1) + '-' + p(d.getDate()) + ' ' + p(d.getHours()) + ':' + p(d.getMinutes());
  };

  /* ---------- قوائم التحقق ---------- */
  document.querySelectorAll('[data-checklist]').forEach(function (box) {
    var key = 'check:' + box.getAttribute('data-checklist');
    var saved = store(key) || {};
    var inputs = box.querySelectorAll('input[type=checkbox]');
    inputs.forEach(function (input, i) {
      input.checked = !!saved[i];
      input.addEventListener('change', function () {
        var state = {};
        inputs.forEach(function (x, j) { state[j] = x.checked; });
        store(key, state);
        var counter = document.querySelector('[data-count="' + box.getAttribute('data-checklist') + '"]');
        if (counter) counter.textContent = countChecked(box) + ' من ' + inputs.length;
      });
    });
    var counter0 = document.querySelector('[data-count="' + box.getAttribute('data-checklist') + '"]');
    if (counter0) counter0.textContent = countChecked(box) + ' من ' + inputs.length;
  });
  function countChecked(box) {
    return Array.prototype.filter.call(box.querySelectorAll('input[type=checkbox]'), function (x) { return x.checked; }).length;
  }

  /* ---------- سنة التذييل ---------- */
  document.querySelectorAll('[data-year]').forEach(function (el) {
    el.textContent = new Date().getFullYear();
  });
})();
