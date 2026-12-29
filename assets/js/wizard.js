/* معالج الخطوات الخمس */
(function () {
  'use strict';
  var steps = Array.prototype.slice.call(document.querySelectorAll('.step'));
  if (!steps.length) return;
  var segs = Array.prototype.slice.call(document.querySelectorAll('#wiz-bar .seg'));
  var label = document.getElementById('wiz-label');
  var btnPrev = document.getElementById('wiz-prev');
  var btnNext = document.getElementById('wiz-next');
  var bar = document.getElementById('wiz-bar');
  var nav = document.getElementById('wiz-nav');
  var current = 0;
  var store = (window.Sitr && window.Sitr.store) || function () { return null; };

  function show(i, scroll) {
    current = Math.max(0, Math.min(steps.length - 1, i));
    steps.forEach(function (s, j) { s.classList.toggle('active', j === current); });
    segs.forEach(function (s, j) { s.classList.toggle('done', j <= Math.min(current, 4)); });
    if (label) label.textContent = current < 5 ? 'الخطوة ' + (current + 1) + ' من 5' : 'تمّت الخطوات الخمس';
    if (bar) bar.setAttribute('aria-valuenow', String(Math.min(current + 1, 5)));
    if (btnPrev) btnPrev.disabled = current === 0;
    if (btnNext) btnNext.textContent = current >= 5 ? 'ابدأ من جديد' : (current === 4 ? 'إنهاء' : 'التالي');
    if (nav) nav.style.display = current >= 5 ? 'none' : 'flex';
    store('wizard:step', current);
    if (scroll !== false) {
      var top = document.getElementById('main');
      if (top) window.scrollTo({ top: Math.max(0, top.offsetTop - 76), behavior: 'smooth' });
    }
    if (history.replaceState) history.replaceState(null, '', current < 5 ? '#step-' + (current + 1) : '#done');
  }

  if (btnNext) btnNext.addEventListener('click', function () { show(current >= 5 ? 0 : current + 1); });
  if (btnPrev) btnPrev.addEventListener('click', function () { show(current - 1); });
  document.addEventListener('keydown', function (e) {
    if (e.target && /INPUT|TEXTAREA|SELECT/.test(e.target.tagName)) return;
    if (e.key === 'ArrowLeft') show(current + 1);
    if (e.key === 'ArrowRight') show(current - 1);
  });

  var hash = (location.hash || '').match(/step-(\d)/);
  var saved = store('wizard:step');
  var start = hash ? parseInt(hash[1], 10) - 1 : (typeof saved === 'number' ? saved : 0);
  show(start, false);

  var plan = document.getElementById('download-plan');
  if (plan) plan.addEventListener('click', function () {
    var lines = [
      'خطة العمل · سِتر (دليل الحماية من الابتزاز بالصور)',
      'تاريخ الإنشاء: ' + (window.Sitr ? window.Sitr.stamp() : ''),
      '',
      '1) لا تدفع ولا ترد: أوقف الرد، لا ترسل مالًا، لا توافق على شروط، أخبر شخصًا تثق به.',
      '2) احفظ دليلك: لقطات شاشة كاملة، تصدير محادثة واتساب، سجل وقائع بالتاريخ، نسختان في مكانين.',
      '3) أمّن حساباتك: كلمة مرور البريد، ثم الحسابات، التحقق بخطوتين، إخراج الأجهزة المجهولة.',
      '4) بصمة الصور: حالة على StopNCII.org واحفظ رقم الحالة والـ PIN؛ Take It Down إن كان العمر أقل من 18.',
      '5) بلّغ الجهة الرسمية: الأمن السيبراني 155 أو واتساب شرطة عدن 782164999، مع ملف البلاغ والمرفقات.',
      '',
      'أرقام: الأمن السيبراني 155 / 714155155 · شرطة عدن (واتساب) 782164999 · اتحاد نساء اليمن 8000999',
      'ملاحظة: سِتر مبادرة مستقلة غير حكومية، ولا تحل محل الجهات الرسمية.'
    ];
    window.Sitr.downloadText('sitr-plan.txt', lines.join('\n'));
  });

  var reset = document.getElementById('reset-progress');
  if (reset) reset.addEventListener('click', function () {
    try {
      Object.keys(localStorage).forEach(function (k) { if (k.indexOf('sitr:') === 0) localStorage.removeItem(k); });
    } catch (e) {}
    location.reload();
  });
})();
