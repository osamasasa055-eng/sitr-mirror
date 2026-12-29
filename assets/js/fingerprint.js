/* حساب بصمة SHA-256 محليًا · لا رفع ولا إرسال */
(function () {
  'use strict';
  var input = document.getElementById('fp-file');
  var body = document.getElementById('fp-body');
  var empty = document.getElementById('fp-empty');
  var status = document.getElementById('fp-status');
  if (!input || !body) return;
  var store = window.Sitr.store;
  var KEY = 'hashes';

  function esc(s) {
    return String(s == null ? '' : s).replace(/[&<>"']/g, function (c) {
      return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c];
    });
  }
  function size(n) {
    if (n < 1024) return n + ' بايت';
    if (n < 1048576) return (n / 1024).toFixed(1) + ' ك.ب';
    return (n / 1048576).toFixed(1) + ' م.ب';
  }
  function load() { return store(KEY) || []; }

  function render() {
    var rows = load();
    body.querySelectorAll('tr[data-row]').forEach(function (r) { r.remove(); });
    if (empty) empty.style.display = rows.length ? 'none' : '';
    rows.forEach(function (r, i) {
      var tr = document.createElement('tr');
      tr.setAttribute('data-row', String(i));
      tr.innerHTML = '<td>' + esc(r.name) + '</td>' +
        '<td class="muted">' + esc(r.size) + '</td>' +
        '<td class="mono">' + esc(r.hash) + '</td>' +
        '<td class="muted small">' + esc(r.at) + '</td>' +
        '<td><button type="button" class="icon-btn" data-del="' + i + '" aria-label="حذف">✕</button></td>';
      body.appendChild(tr);
    });
    body.querySelectorAll('[data-del]').forEach(function (btn) {
      btn.addEventListener('click', function () {
        var rows2 = load();
        rows2.splice(parseInt(btn.getAttribute('data-del'), 10), 1);
        store(KEY, rows2);
        render();
      });
    });
  }

  input.addEventListener('change', function () {
    var files = Array.prototype.slice.call(input.files || []);
    if (!files.length) return;
    var i = 0;
    var rows = load();

    function next() {
      if (i >= files.length) {
        store(KEY, rows);
        render();
        if (status) status.textContent = 'تم حساب ' + files.length + ' ملف/ملفات.';
        input.value = '';
        return;
      }
      var f = files[i];
      if (status) status.textContent = 'جارٍ حساب بصمة: ' + f.name + ' …';
      var reader = new FileReader();
      reader.onload = function () {
        var bytes = new Uint8Array(reader.result);
        var hash = window.sha256Bytes(bytes);
        rows.push({ name: f.name, size: size(f.size), hash: hash, at: window.Sitr.stamp() });
        i += 1;
        setTimeout(next, 10);
      };
      reader.onerror = function () {
        if (status) status.textContent = 'تعذّر قراءة الملف: ' + f.name;
        i += 1;
        setTimeout(next, 10);
      };
      reader.readAsArrayBuffer(f);
    }
    next();
  });

  var dl = document.getElementById('fp-download');
  if (dl) dl.addEventListener('click', function () {
    var rows = load();
    var out = ['بصمات الملفات (SHA-256) · سِتر', 'تاريخ التنزيل: ' + window.Sitr.stamp(), '',
      'ملاحظة: هذه بصمات توثيق محلية، ولا تمنع نشر الصور. لمنع النشر استخدم StopNCII.org.', ''];
    rows.forEach(function (r, i) {
      out.push((i + 1) + ') ' + r.name);
      out.push('   الحجم: ' + r.size);
      out.push('   SHA-256: ' + r.hash);
      out.push('   تاريخ الحساب: ' + r.at);
      out.push('');
    });
    if (!rows.length) out.push('(لا بصمات محسوبة)');
    window.Sitr.downloadText('sitr-hashes.txt', out.join('\n'));
  });

  var clr = document.getElementById('fp-clear');
  if (clr) clr.addEventListener('click', function () {
    if (confirm('مسح قائمة البصمات من هذا المتصفح؟')) { store(KEY, []); render(); }
  });

  render();
})();
