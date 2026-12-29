/* صفحة مولّد البلاغ: جمع البيانات + تحميل محرّك PDF عند الحاجة + التوليد */
(function () {
  'use strict';

  var form = document.getElementById('report-form');
  if (!form) return;
  var status = document.getElementById('gen-status');
  var errorBox = document.getElementById('form-error');
  var result = document.getElementById('result');
  var dlLink = document.getElementById('download-pdf');
  var meta = document.getElementById('result-meta');
  var btn = document.getElementById('gen-btn');
  var loaded = false;

  /* الحسابات: إضافة وحذف */
  var accounts = document.getElementById('accounts');
  document.getElementById('add-account').addEventListener('click', function () {
    var row = accounts.firstElementChild.cloneNode(true);
    row.querySelector('.acc-handle').value = '';
    accounts.appendChild(row);
  });
  accounts.addEventListener('click', function (e) {
    var b = e.target.closest('[data-remove]');
    if (!b) return;
    if (accounts.children.length > 1) b.closest('.repeat-row').remove();
    else b.closest('.repeat-row').querySelector('.acc-handle').value = '';
  });

  /* التاريخ الافتراضي */
  var dateField = document.getElementById('f-date');
  if (dateField && !dateField.value) {
    var d = new Date();
    dateField.value = d.getFullYear() + '-' + String(d.getMonth() + 1).padStart(2, '0') + '-' + String(d.getDate()).padStart(2, '0');
  }

  /* تحميل السكربتات الثقيلة عند أول استخدام فقط */
  function loadScript(src) {
    return new Promise(function (resolve, reject) {
      var s = document.createElement('script');
      s.src = src;
      s.onload = resolve;
      s.onerror = function () { reject(new Error('تعذّر تحميل: ' + src)); };
      document.head.appendChild(s);
    });
  }

  function loadEngine() {
    if (loaded) return Promise.resolve();
    return loadScript('assets/vendor/pdf-lib.min.js')
      .then(function () { return loadScript('assets/vendor/fontkit.umd.min.js'); })
      .then(function () { return loadScript('assets/js/fonts-b64.js'); })
      .then(function () { return loadScript('assets/js/pdf-report.js'); })
      .then(function () { loaded = true; });
  }

  function b64ToBytes(b64) {
    var bin = atob(b64);
    var out = new Uint8Array(bin.length);
    for (var i = 0; i < bin.length; i++) out[i] = bin.charCodeAt(i);
    return out;
  }

  function val(id) {
    var el = document.getElementById(id);
    return el ? String(el.value || '').trim() : '';
  }

  function collect() {
    var accs = [];
    accounts.querySelectorAll('.repeat-row').forEach(function (row) {
      var handle = row.querySelector('.acc-handle').value.trim();
      if (handle) accs.push({ platform: row.querySelector('.acc-platform').value, handle: handle });
    });
    var now = new Date();
    var stamp = now.getFullYear() + String(now.getMonth() + 1).padStart(2, '0') + String(now.getDate()).padStart(2, '0');
    var rand = Math.random().toString(16).slice(2, 6).toUpperCase();
    var shots = val('f-shots');
    return {
      hidden: document.getElementById('f-hidden').checked,
      name: val('f-name'),
      nationalId: val('f-national'),
      phone: val('f-phone'),
      governorate: val('f-gov'),
      district: val('f-district'),
      suspectPhone: val('f-suspect-phone'),
      suspectName: val('f-suspect-name'),
      suspectNotes: val('f-suspect-notes'),
      accounts: accs,
      channel: val('f-channel'),
      firstDate: val('f-first'),
      lastDate: val('f-last'),
      demand: val('f-demand'),
      proofClaim: val('f-proof'),
      narrative: val('f-narrative'),
      published: val('f-published'),
      paid: val('f-paid'),
      shots: shots,
      chatExport: val('f-chat'),
      recording: val('f-recording'),
      stopnciiCase: val('f-case'),
      hashes: val('f-hashes'),
      authority: val('f-authority'),
      date: val('f-date'),
      evidenceCount: String(
        1 + (accs.length ? 1 : 0) + (val('f-chat') ? 1 : 0) + (val('f-recording') ? 1 : 0) +
        (val('f-case') ? 1 : 0) + (val('f-hashes') ? 1 : 0)
      ),
      reportNo: 'SN-' + stamp + '-' + rand
    };
  }

  function validate(d) {
    if (!d.hidden && !d.name) return 'اكتب اسم المشتكية، أو اختر «تحفظ المشتكية هويتها».';
    if (!d.governorate) return 'اختر المحافظة.';
    if (!d.suspectPhone && !d.accounts.length) return 'أدخل رقم هاتف المبتز أو حسابًا واحدًا على الأقل.';
    return '';
  }

  function generate() {
    var data = collect();
    var problem = validate(data);
    if (problem) {
      errorBox.textContent = problem;
      errorBox.scrollIntoView({ behavior: 'smooth', block: 'center' });
      return Promise.resolve(null);
    }
    errorBox.textContent = '';
    btn.disabled = true;
    status.textContent = 'جارٍ تحميل المحرّك… (أول مرة فقط)';
    return loadEngine()
      .then(function () {
        status.textContent = 'جارٍ بناء الملف…';
        return window.SitrReport.build({
          PDFLib: window.PDFLib,
          fontkit: window.fontkit,
          fonts: {
            ar: b64ToBytes(window.SITR_FONTS.ar),
            arB: b64ToBytes(window.SITR_FONTS.arB),
            la: b64ToBytes(window.SITR_FONTS.la),
            laB: b64ToBytes(window.SITR_FONTS.laB)
          },
          data: data
        });
      })
      .then(function (bytes) {
        var blob = new Blob([bytes], { type: 'application/pdf' });
        var url = URL.createObjectURL(blob);
        var fname = 'sitr-report-' + data.date + '.pdf';
        dlLink.href = url;
        dlLink.setAttribute('download', fname);
        meta.textContent = 'الملف: ' + fname + ' · الحجم: ' + Math.round(blob.size / 1024) + ' ك.ب · رقم البلاغ: ' + data.reportNo;
        result.hidden = false;
        status.textContent = 'تم التوليد داخل متصفحك، ولم تُرسل أي بيانات.';
        btn.disabled = false;
        result.scrollIntoView({ behavior: 'smooth', block: 'start' });
        return { url: url, filename: fname, bytes: bytes, data: data };
      })
      .catch(function (err) {
        btn.disabled = false;
        status.textContent = 'تعذّر التوليد.';
        errorBox.textContent = 'حدث خطأ أثناء بناء الملف: ' + (err && err.message ? err.message : err) +
          '. تأكد أن ملفات الموقع كاملة (مجلد assets) ثم أعد المحاولة.';
      });
  }

  form.addEventListener('submit', function (e) {
    e.preventDefault();
    generate();
  });

  /* للاختبار الآلي */
  window.SitrGenerate = generate;
})();
