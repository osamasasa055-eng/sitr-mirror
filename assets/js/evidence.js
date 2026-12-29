/* سجل الوقائع · تخزين محلي وتنزيل نصي */
(function () {
  'use strict';
  var KEY = 'incidents';
  var store = window.Sitr.store;
  var form = document.getElementById('log-form');
  var body = document.getElementById('log-body');
  var empty = document.getElementById('log-empty');
  if (!form || !body) return;

  function load() { return store(KEY) || []; }
  function save(rows) { store(KEY, rows); }

  function esc(s) {
    return String(s == null ? '' : s).replace(/[&<>"']/g, function (c) {
      return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c];
    });
  }

  function render() {
    var rows = load();
    body.querySelectorAll('tr[data-row]').forEach(function (r) { r.remove(); });
    if (empty) empty.style.display = rows.length ? 'none' : '';
    rows.forEach(function (r, i) {
      var tr = document.createElement('tr');
      tr.setAttribute('data-row', String(i));
      tr.innerHTML = '<td>' + (i + 1) + '</td>' +
        '<td>' + esc(r.date) + '</td>' +
        '<td>' + esc(r.time || '-') + '</td>' +
        '<td>' + esc(r.source) + '</td>' +
        '<td style="min-width:220px">' + esc(r.what) + '</td>' +
        '<td>' + esc(r.proof || '-') + '</td>' +
        '<td><button type="button" class="icon-btn" data-del="' + i + '" aria-label="حذف الواقعة">✕</button></td>';
      body.appendChild(tr);
    });
    body.querySelectorAll('[data-del]').forEach(function (btn) {
      btn.addEventListener('click', function () {
        var rows2 = load();
        rows2.splice(parseInt(btn.getAttribute('data-del'), 10), 1);
        save(rows2);
        render();
      });
    });
  }

  form.addEventListener('submit', function (e) {
    e.preventDefault();
    var row = {
      date: document.getElementById('log-date').value,
      time: document.getElementById('log-time').value.trim(),
      source: document.getElementById('log-source').value.trim(),
      what: document.getElementById('log-what').value.trim(),
      proof: document.getElementById('log-proof').value.trim()
    };
    if (!row.date || !row.source || !row.what) return;
    var rows = load();
    rows.push(row);
    save(rows);
    form.reset();
    render();
    document.getElementById('log-date').focus();
  });

  var dl = document.getElementById('log-download');
  if (dl) dl.addEventListener('click', function () {
    var rows = load();
    var out = [
      'سجل وقائع · ابتزاز بالصور',
      'تاريخ التنزيل: ' + window.Sitr.stamp(),
      'عدد الوقائع: ' + rows.length,
      '',
      'ملاحظة: هذا السجل أُعدّ بواسطة صاحب الشكوى، ويُرفق مع ملف البلاغ.',
      ''
    ];
    rows.forEach(function (r, i) {
      out.push('(' + (i + 1) + ')');
      out.push('التاريخ: ' + r.date + (r.time ? '  الوقت: ' + r.time : ''));
      out.push('المنصة/الرقم: ' + r.source);
      out.push('ما حدث: ' + r.what);
      out.push('الدليل المحفوظ: ' + (r.proof || 'غير محدد'));
      out.push('');
    });
    if (!rows.length) out.push('(لا وقائع مسجّلة)');
    window.Sitr.downloadText('sitr-incidents.txt', out.join('\n'));
  });

  var clr = document.getElementById('log-clear');
  if (clr) clr.addEventListener('click', function () {
    if (confirm('هل تريد مسح كل الوقائع من هذا المتصفح؟ لا يمكن التراجع.')) {
      save([]);
      render();
    }
  });

  render();
})();
