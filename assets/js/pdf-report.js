/* ============================================================
   سِتر · مولّد ملف البلاغ (PDF) داخل المتصفح
   محرّك تنسيق عربي RTL مبني على pdf-lib + fontkit، بلا خادم.
   ============================================================ */
(function (global) {
  'use strict';

  var A4 = [595.28, 841.89];
  var M = { top: 74, bottom: 66, left: 52, right: 52 };
  var C = {
    ink: [0.075, 0.11, 0.10],
    body: [0.13, 0.18, 0.17],
    muted: [0.41, 0.46, 0.44],
    brand: [0.059, 0.357, 0.31],
    brandDk: [0.039, 0.247, 0.216],
    brandSoft: [0.906, 0.941, 0.929],
    gold: [0.663, 0.502, 0.235],
    goldSoft: [0.969, 0.941, 0.89],
    line: [0.894, 0.871, 0.827],
    white: [1, 1, 1],
    dangerSoft: [0.984, 0.933, 0.941]
  };
  var AR_RE = /[\u0600-\u06FF\u0750-\u077F\u08A0-\u08FF\uFB50-\uFDFF\uFE70-\uFEFF]/;
  var DOTS = '................';

  var rgb = null;

  /* ---------- تقطيع النص إلى مقاطع عربية / لاتينية ---------- */
  function segments(str) {
    var out = [], buf = '', mode = null;
    for (var i = 0; i < str.length; i++) {
      var ch = str.charAt(i);
      var m = AR_RE.test(ch) ? 'ar' : 'la';
      if (ch === ' ') m = mode || 'la';
      if (m !== mode && buf) { out.push({ ar: mode === 'ar', t: buf }); buf = ''; }
      mode = m;
      buf += ch;
    }
    if (buf) out.push({ ar: mode === 'ar', t: buf });
    return out;
  }

  function makeEngine(PDFLib, fontkit, doc) {
    rgb = function (c) { return PDFLib.rgb(c[0], c[1], c[2]); };
    doc.registerFontkit(fontkit);
    var F = { ar: null, arB: null, la: null, laB: null };
    var self = {};
    var pages = [];
    var y = 0, pageNo = 0;
    var tocEntries = [];

    function fontFor(ar, bold) { return ar ? (bold ? F.arB : F.ar) : (bold ? F.laB : F.la); }

    function widthOf(text, size, bold) {
      var segs = segments(String(text)), w = 0;
      for (var i = 0; i < segs.length; i++) {
        w += fontFor(segs[i].ar, bold).widthOfTextAtSize(segs[i].t, size);
      }
      return w;
    }

    function drawSegs(segs, rightX, baseline, size, bold, color, opacity) {
      var x = rightX;
      for (var i = 0; i < segs.length; i++) {
        var s = segs[i];
        var f = fontFor(s.ar, bold);
        var w = f.widthOfTextAtSize(s.t, size);
        x -= w;
        if (s.t.trim().length) {
          pages[pageNo].drawText(s.t, {
            x: x, y: baseline, size: size, font: f,
            color: rgb(color || C.body), opacity: opacity == null ? 1 : opacity
          });
        }
      }
      return x;
    }

    function drawString(str, rightX, baseline, size, bold, color) {
      return drawSegs(segments(String(str)), rightX, baseline, size, bold, color);
    }

    function wrapWords(text, maxW, size, bold) {
      var words = String(text).split(/\s+/).filter(function (w) { return w.length; });
      var lines = [], cur = [], curW = 0;
      var spaceW = widthOf(' ', size, bold);
      for (var i = 0; i < words.length; i++) {
        var ww = widthOf(words[i], size, bold);
        if (curW > 0 && curW + spaceW + ww > maxW) {
          lines.push({ words: cur, w: curW });
          cur = [words[i]];
          curW = ww;
        } else {
          curW = cur.length ? curW + spaceW + ww : ww;
          cur.push(words[i]);
        }
      }
      if (cur.length) lines.push({ words: cur, w: curW });
      return { lines: lines, spaceW: spaceW };
    }

    function drawWrapped(text, rightEdge, topY, maxW, size, bold, color, leading) {
      var wrapped = wrapWords(text, maxW, size, bold);
      var ty = topY;
      wrapped.lines.forEach(function (line) {
        var rx = rightEdge;
        line.words.forEach(function (w, i) {
          if (i > 0) rx -= wrapped.spaceW;
          drawString(w, rx, ty - size, size, bold, color);
          rx -= widthOf(w, size, bold);
        });
        ty -= leading;
      });
      return wrapped.lines.length * leading;
    }

    function newPage() {
      var p = doc.addPage(A4);
      pages.push(p);
      pageNo = pages.length - 1;
      y = A4[1] - M.top;
      if (pageNo > 0) self.decorate(p);
      return p;
    }

    function ensure(h) { if (y - h < M.bottom) newPage(); }
    self.keep = function (h) { ensure(h || 120); return self; };

    self.text = function (text, opt) {
      opt = opt || {};
      var size = opt.size || 10.6;
      var bold = !!opt.bold;
      var leading = opt.leading || size * 1.78;
      var indent = opt.indent || 0;
      var maxW = (opt.width || (A4[0] - M.left - M.right)) - indent;
      var color = opt.color || C.body;
      var wrapped = wrapWords(text, maxW, size, bold);
      wrapped.lines.forEach(function (line) {
        ensure(leading);
        var baseline = y - size;
        var rx = A4[0] - M.right - indent;
        if (opt.align === 'center') rx -= (maxW - line.w) / 2;
        line.words.forEach(function (w, i) {
          if (i > 0) rx -= wrapped.spaceW;
          drawString(w, rx, baseline, size, bold, color);
          rx -= widthOf(w, size, bold);
        });
        y -= leading;
      });
      y -= (opt.spaceAfter == null ? 4 : opt.spaceAfter);
      return self;
    };

    self.space = function (h) { y -= (h || 8); return self; };

    self.section = function (num, title) {
      if (y < M.bottom + 185) newPage(); else y -= 10;
      tocEntries.push({ title: title, page: pageNo });
      var p = pages[pageNo];
      var bx = A4[0] - M.right - 24;
      p.drawRectangle({ x: bx, y: y - 16, width: 24, height: 24, color: rgb(C.brand), borderWidth: 0 });
      var numStr = String(num);
      var numW = F.laB.widthOfTextAtSize(numStr, 11);
      p.drawText(numStr, { x: bx + (24 - numW) / 2, y: y - 9, size: 11, font: F.laB, color: rgb(C.white) });
      var rightX = bx - 10;
      var tw = widthOf(title, 15, true);
      drawString(title, rightX, y - 8, 15, true, C.brandDk);
      var lineEnd = Math.max(M.left, rightX - tw - 14);
      p.drawLine({
        start: { x: M.left, y: y - 25 }, end: { x: lineEnd, y: y - 25 },
        thickness: 0.9, color: rgb(C.gold)
      });
      y -= 42;
      return self;
    };

    self.bullets = function (items, opt) {
      opt = opt || {};
      var size = opt.size || 10.4;
      var leading = size * 1.82;
      items.forEach(function (it, i) {
        ensure(leading * 2);
        var marker = opt.numbered ? (i + 1) + '.' : '•';
        var mw = widthOf(marker, size, true) + 10;
        drawString(marker, A4[0] - M.right, y - size, size, true, C.gold);
        self.text(it, { size: size, leading: leading, indent: mw, spaceAfter: 3 });
      });
      y -= 4;
      return self;
    };

    self.callout = function (title, text, kind) {
      kind = kind || 'info';
      var bg = kind === 'warn' ? C.goldSoft : (kind === 'danger' ? C.dangerSoft : C.brandSoft);
      var accent = kind === 'warn' ? C.gold : (kind === 'danger' ? [0.553, 0.184, 0.184] : C.brand);
      var size = 9.8;
      var leading = size * 1.78;
      var innerW = A4[0] - M.left - M.right - 34;
      var tLines = title ? wrapWords(title, innerW, size + 0.6, true).lines.length : 0;
      var bLines = wrapWords(text, innerW, size, false).lines.length;
      var h = 18 + tLines * leading + bLines * leading;
      ensure(h + 10);
      var top = y;
      var p = pages[pageNo];
      p.drawRectangle({ x: M.left, y: top - h, width: A4[0] - M.left - M.right, height: h, color: rgb(bg), borderWidth: 0 });
      p.drawRectangle({ x: A4[0] - M.right - 4, y: top - h, width: 4, height: h, color: rgb(accent), borderWidth: 0 });
      var rx0 = A4[0] - M.right - 16;
      var ty = top - 6;
      if (title) ty -= drawWrapped(title, rx0, ty, innerW, size + 0.6, true, accent, leading);
      drawWrapped(text, rx0, ty, innerW, size, false, C.body, leading);
      y -= (h + 12);
      return self;
    };

    /* ---------- جدول ---------- */
    self.table = function (spec) {
      var headers = spec.headers;
      var rows = spec.rows;
      var size = spec.size || 9.4;
      var pad = 7, padV = 7;
      var leading = size * 1.62;
      var totalW = A4[0] - M.left - M.right;
      var widths = spec.widths.map(function (f) { return totalW * f; });
      var xs = [], acc = A4[0] - M.right;
      widths.forEach(function (w) { xs.push(acc); acc -= w; });

      function rowHeight(cells) {
        var maxLines = 1;
        cells.forEach(function (c, i) {
          var n = wrapWords(String(c == null ? '' : c), widths[i] - pad * 2, size, false).lines.length;
          if (n > maxLines) maxLines = n;
        });
        return maxLines * leading + padV * 2;
      }

      function drawRow(cells, isHead, zebra) {
        var h = rowHeight(cells);
        ensure(h + 4);
        var p = pages[pageNo];
        var top = y;
        if (isHead) {
          p.drawRectangle({ x: M.left, y: top - h, width: totalW, height: h, color: rgb([0.945, 0.933, 0.906]), borderWidth: 0 });
        } else if (zebra) {
          p.drawRectangle({ x: M.left, y: top - h, width: totalW, height: h, color: rgb([0.984, 0.976, 0.957]), borderWidth: 0 });
        }
        p.drawLine({ start: { x: M.left, y: top - h }, end: { x: A4[0] - M.right, y: top - h }, thickness: 0.6, color: rgb(C.line) });
        cells.forEach(function (cell, i) {
          var wrapped = wrapWords(String(cell == null ? '' : cell), widths[i] - pad * 2, size, isHead);
          var ty = top - padV;
          wrapped.lines.forEach(function (line) {
            var rx = xs[i] - pad;
            line.words.forEach(function (w, k) {
              if (k > 0) rx -= wrapped.spaceW;
              drawString(w, rx, ty - size, size, isHead, isHead ? C.ink : C.body);
              rx -= widthOf(w, size, isHead);
            });
            ty -= leading;
          });
        });
        y -= h;
      }

      ensure(70);
      pages[pageNo].drawLine({ start: { x: M.left, y: y }, end: { x: A4[0] - M.right, y: y }, thickness: 1.1, color: rgb(C.line) });
      drawRow(headers, true, false);
      rows.forEach(function (r, i) {
        if (y - rowHeight(r) < M.bottom) {
          newPage();
          drawRow(headers, true, false);
        }
        drawRow(r, false, i % 2 === 1);
      });
      pages[pageNo].drawRectangle({ x: M.left, y: y - 1, width: totalW, height: 1, color: rgb(C.line), borderWidth: 0 });
      y -= 16;
      return self;
    };

    self.decorate = function (p) {
      p.drawLine({ start: { x: M.left, y: A4[1] - 46 }, end: { x: A4[0] - M.right, y: A4[1] - 46 }, thickness: 0.6, color: rgb(C.line) });
      drawString('سِتر، دليل الحماية من الابتزاز بالصور', A4[0] - M.right, A4[1] - 40, 7.6, false, C.muted);
      var t2 = 'سري، يحتوي بيانات شخصية';
      var w2 = widthOf(t2, 7.6, false);
      drawString(t2, M.left + w2, A4[1] - 40, 7.6, false, [0.553, 0.184, 0.184]);
    };

    self.finishFooters = function (meta) {
      var total = pages.length;
      pages.forEach(function (p, i) {
        pageNo = i;
        if (i === 0) {
          drawString('عدد الصفحات ' + total, A4[0] - M.right, 40, 8, false, C.muted);
          var note = 'مبادرة مستقلة غير حكومية، ولا تحل محل الجهات الرسمية';
          drawString(note, M.left + widthOf(note, 8, false), 40, 8, false, C.muted);
          return;
        }
        p.drawLine({ start: { x: M.left, y: 46 }, end: { x: A4[0] - M.right, y: 46 }, thickness: 0.6, color: rgb(C.line) });
        drawString('بلاغ ابتزاز إلكتروني' + (meta.reportNo ? '، رقم ' + meta.reportNo : ''), A4[0] - M.right, 34, 7.6, false, C.muted);
        var left = 'صفحة ' + i + ' من ' + (total - 1);
        drawString(left, M.left + widthOf(left, 7.6, false), 34, 7.6, false, C.muted);
      });
      pageNo = pages.length - 1;
    };

    self.toc = function (pageIndex) {
      var prevPage = pageNo, prevY = y;
      pageNo = pageIndex;
      var ty = A4[1] - M.top;
      drawString('فهرس المحتويات', A4[0] - M.right, ty - 10, 17, true, C.brandDk);
      ty -= 36;
      pages[pageIndex].drawLine({ start: { x: M.left, y: ty + 8 }, end: { x: A4[0] - M.right, y: ty + 8 }, thickness: 0.9, color: rgb(C.gold) });
      ty -= 12;
      tocEntries.forEach(function (entry) {
        var wl = widthOf(entry.title, 10.6, false);
        drawString(entry.title, A4[0] - M.right, ty - 11, 10.6, false, C.body);
        var numStr = String(entry.page);
        drawString(numStr, M.left + widthOf(numStr, 10.6, true) + 6, ty - 11, 10.6, true, C.brand);
        var lineY = ty - 8;
        var from = M.left + 30, to = A4[0] - M.right - wl - 14;
        if (to - from > 12) {
          pages[pageIndex].drawLine({ start: { x: from, y: lineY }, end: { x: to, y: lineY }, thickness: 0.4, color: rgb(C.line), dashArray: [1, 3] });
        }
        ty -= 26;
      });
      y = ty - 40;
      self.callout('كيف تستخدم هذا الملف',
        'اطبع الملف على ورق A4. املأ الفراغات بخط اليد عند التقديم، ووقّع في الصفحة الأخيرة. أرفق أصول الأدلة (اللقطات والتسجيلات) ولا تسلّم نسختك الوحيدة. اطلب رقم البلاغ واسم المستلم، وتابع بعد 48 ساعة إن لم يصل رد.',
        'info');
      pageNo = prevPage;
      y = prevY;
      return self;
    };

    self.getPages = function () { return pages; };
    self.pageCount = function () { return pages.length; };
    self.setY = function (v) { y = v; };
    self.newPage = newPage;
    self.widthOf = widthOf;
    self.drawString = drawString;
    self.colors = C;
    self.rgb = rgb;
    self.fonts = F;
    self.margin = M;
    self.a4 = A4;
    self.embedFonts = function (bytes) {
      return Promise.all([
        doc.embedFont(bytes.ar, { subset: true }),
        doc.embedFont(bytes.arB, { subset: true }),
        doc.embedFont(bytes.la, { subset: true }),
        doc.embedFont(bytes.laB, { subset: true })
      ]).then(function (res) {
        F.ar = res[0]; F.arB = res[1]; F.la = res[2]; F.laB = res[3];
        return self;
      });
    };
    return self;
  }

  /* ============ بناء الملف ============ */
  function build(opts) {
    var PDFLib = opts.PDFLib, fontkit = opts.fontkit, fonts = opts.fonts, d = opts.data;
    return PDFLib.PDFDocument.create().then(function (doc) {
      doc.setTitle('بلاغ بجريمة ابتزاز إلكتروني');
      doc.setAuthor('سِتر');
      doc.setSubject('بلاغ تهديد بنشر صور خاصة');
      doc.setCreator('سِتر، دليل الحماية من الابتزاز بالصور');
      doc.setProducer('سِتر (pdf-lib)');
      var e = makeEngine(PDFLib, fontkit, doc);
      return e.embedFonts(fonts).then(function () {
        var tocPage = layout(e, d);
        e.toc(tocPage);
        e.finishFooters({ reportNo: d.reportNo });
        return doc.save({ useObjectStreams: false });
      });
    });
  }

  function layout(e, d) {
    var C = e.colors, M = e.margin, A4 = e.a4;
    var p0 = e.newPage();

    /* ---------- الغلاف ---------- */
    var bandH = 252;
    p0.drawRectangle({ x: 0, y: A4[1] - bandH, width: A4[0], height: bandH, color: rgb(C.brandDk), borderWidth: 0 });
    p0.drawRectangle({ x: 0, y: A4[1] - bandH, width: A4[0], height: 5, color: rgb(C.gold), borderWidth: 0 });

    e.drawString('سِتر', A4[0] - M.right, A4[1] - 60, 20, true, C.white);
    var sub = 'دليل الحماية من الابتزاز بالصور';
    e.drawString(sub, M.left + e.widthOf(sub, 9.5, false), A4[1] - 60, 9.5, false, [0.72, 0.85, 0.82]);

    e.drawString('بلاغ بجريمة ابتزاز إلكتروني', A4[0] - M.right, A4[1] - 132, 25, true, C.white);
    e.drawString('تهديد بنشر صور خاصة', A4[0] - M.right, A4[1] - 168, 17, false, [0.85, 0.93, 0.9]);

    var tag = 'سري، يحتوي بيانات شخصية';
    var tagW = e.widthOf(tag, 9.5, true) + 24;
    p0.drawRectangle({ x: A4[0] - M.right - tagW, y: A4[1] - 210, width: tagW, height: 25, color: rgb(C.gold), borderWidth: 0 });
    e.drawString(tag, A4[0] - M.right - 12, A4[1] - 202, 9.5, true, C.white);

    /* ---------- جدول بيانات الغلاف ---------- */
    e.setY(A4[1] - bandH - 44);
    e.table({
      headers: ['البيان', 'التفصيل'],
      widths: [0.3, 0.7],
      rows: [
        ['رقم البلاغ', d.reportNo || DOTS],
        ['تاريخ التحرير', d.date || DOTS],
        ['الجهة المقدَّم إليها', d.authority || DOTS],
        ['مقدّمة البلاغ', d.hidden ? 'تحفظ المشتكية هويتها' : (d.name || DOTS)],
        ['المحافظة', d.governorate || DOTS]
      ]
    });

    e.callout('ما هذا الملف؟',
      'نموذج بلاغ معدّ للطباعة والتقديم إلى الجهة المختصة، يتضمن الوقائع والأدلة والطلبات. أُعدّ بمساعدة موقع سِتر، وهو مبادرة مستقلة غير حكومية لا تحل محل الجهات الرسمية. تُستكمل الخانات الناقصة بخط اليد عند التقديم.',
      'info');
    e.callout('ملاحظة قانونية',
      'المواد القانونية المذكورة في هذا الملف للاستدلال العام، ويُستحسن مراجعتها مع محامٍ قبل التقديم. ما ورد هنا لا يُعد رأيًا قانونيًا.',
      'warn');

    /* ---------- صفحة الفهرس (تُرسم لاحقًا) ثم بداية المحتوى ---------- */
    e.newPage();
    var tocPage = e.pageCount() - 1;
    e.newPage();

    /* ---------- 1 ---------- */
    e.section(1, 'الملخص التنفيذي');
    var accs = (d.accounts || []).filter(function (a) { return a.handle; })
      .map(function (a) { return a.platform + ': ' + a.handle; }).join('، ');
    var nameTxt = d.hidden ? 'المشتكية (تحفظ هويتها)' : (d.name || 'المشتكية');
    var summary = 'تتقدم ' + nameTxt + ' ببلاغ ضد شخص يهددها بنشر صور خاصة. ' +
      (d.suspectPhone ? 'الرقم المستخدم في التواصل: ' + d.suspectPhone + '. ' : '') +
      (accs ? 'الحسابات المرتبطة: ' + accs + '. ' : '') +
      (d.firstDate ? 'بدأ التهديد بتاريخ ' + d.firstDate + '. ' : '') +
      (d.lastDate ? 'وآخر تواصل مسجّل بتاريخ ' + d.lastDate + '. ' : '') +
      (d.narrative ? 'وتلخّص المشتكية الوقائع كما وردت في القسم 3. ' : '') +
      'وأرفقت ما لديها من أدلة رقمية، وطلبت فتح بلاغ رسمي وحفظ الأدلة ومخاطبة المنصات المعنية، مع الحفاظ على سرية هويتها.';
    e.text(summary, { size: 10.6, leading: 19.5, spaceAfter: 10 });

    e.table({
      headers: ['البند', 'الحالة'],
      widths: [0.4, 0.6],
      rows: [
        ['نوع الواقعة', 'تهديد بنشر صور خاصة (ابتزاز إلكتروني)'],
        ['وسيلة التواصل', d.channel || DOTS],
        ['هل نُشر المحتوى؟', d.published || DOTS],
        ['رقم حالة StopNCII', d.stopnciiCase || 'لا يوجد / يُستكمل'],
        ['عدد الأدلة المرفقة', d.evidenceCount || DOTS],
        ['طلب الحماية', 'سرية الهوية ومنع أي تواصل مباشر مع المبتز']
      ]
    });

    /* ---------- 2 ---------- */
    e.section(2, 'الأطراف');
    e.keep(230);
    e.text('أولًا: المشتكية', { bold: true, size: 11, color: C.brandDk, spaceAfter: 6 });
    e.table({
      headers: ['البيان', 'التفصيل'],
      widths: [0.34, 0.66],
      rows: [
        ['الاسم', d.hidden ? 'تحفظ المشتكية هويتها (تُطلع عليها الجهة المختصة فقط)' : (d.name || DOTS)],
        ['رقم الهوية / البطاقة', d.nationalId || DOTS],
        ['رقم الهاتف', d.phone || DOTS],
        ['المحافظة / المديرية', [d.governorate, d.district].filter(Boolean).join('، ') || DOTS],
        ['الصفة', 'المشتكية (المجني عليها)']
      ]
    });
    e.keep(190);
    e.text('ثانيًا: المشكو في حقه', { bold: true, size: 11, color: C.brandDk, spaceAfter: 6 });
    var accList = (d.accounts && d.accounts.length) ? d.accounts : [{ platform: '', handle: '' }];
    var accRows = accList.map(function (a, i) {
      return ['الحساب ' + (i + 1), (a.platform || DOTS) + '، ' + (a.handle || DOTS)];
    });
    e.table({
      headers: ['البيان', 'التفصيل'],
      widths: [0.34, 0.66],
      rows: [['رقم الهاتف', d.suspectPhone || DOTS], ['الاسم الظاهر', d.suspectName || DOTS]]
        .concat(accRows)
        .concat([['ملاحظات', d.suspectNotes || DOTS]])
    });

    /* ---------- 3 ---------- */
    e.section(3, 'الوقائع');
    if (d.narrative) e.text(d.narrative, { size: 10.5, leading: 19.5, spaceAfter: 10 });
    var facts = [
      'تعرّضت المشتكية لتهديد بنشر صور خاصة' + (d.channel ? ' عبر ' + d.channel : '') +
        (d.suspectPhone ? ' من الرقم ' + d.suspectPhone : '') + '.',
      (d.firstDate ? 'بدأ التواصل والتهديد بتاريخ ' + d.firstDate + '.' : 'بدأ التهديد بتاريخ ' + DOTS + '.') +
        (d.lastDate ? ' واستمر آخر تواصل مسجّل حتى ' + d.lastDate + '.' : ''),
      'مضمون الطلب: ' + (d.demand || DOTS) + '.',
      'أرفق المبتز ما يدّعي أنه مواد خاصة، أو هدّد صراحة بنشرها: ' + (d.proofClaim || DOTS) + '.',
      (d.accounts && d.accounts.filter(function (a) { return a.handle; }).length
        ? 'الحسابات المستخدمة في التواصل: ' + d.accounts.filter(function (a) { return a.handle; })
            .map(function (a) { return a.platform + ' (' + a.handle + ')'; }).join('، ') + '.'
        : 'الحسابات المستخدمة: ' + DOTS + '.'),
      'حفظت المشتكية ما لديها من لقطات وتسجيلات، وأعدّت سجلًا مؤرخًا للوقائع مرفقًا بهذا البلاغ.',
      (d.stopnciiCase
        ? 'أنشأت المشتكية حالة على StopNCII.org برقم ' + d.stopnciiCase + ' لمنع إعادة النشر.'
        : 'حالة StopNCII: ' + DOTS + '.'),
      'الحالة المالية للابتزاز (هل دُفع أي مبلغ؟): ' + (d.paid || DOTS) + '.'
    ];
    e.bullets(facts, { numbered: true, size: 10.4 });

    /* ---------- 4 ---------- */
    e.section(4, 'الأدلة المرفقة');
    e.text('يُشار في الجدول إلى كل دليل مرفق بهذا البلاغ. تُرفق الأصول عند التقديم، ولا تُعدّل.',
      { size: 10, leading: 18, spaceAfter: 8 });
    e.table({
      headers: ['#', 'الدليل', 'الوصف', 'حالة التحقق'],
      widths: [0.07, 0.24, 0.43, 0.26],
      size: 9.2,
      rows: [
        ['1', 'لقطات شاشة للمحادثة', 'تُظهر الرقم أو الحساب والنص والتاريخ' + (d.shots ? '، العدد: ' + d.shots : ''), 'يُستكمل عند التقديم'],
        ['2', 'ملف محادثة مصدَّر', d.chatExport || 'ملف تصدير المحادثة مع الوسائط', 'يُستكمل عند التقديم'],
        ['3', 'تسجيل شاشة أو مكالمة', d.recording || 'إن وُجد، يُذكر الجهاز والمدة', 'يُستكمل عند التقديم'],
        ['4', 'روابط الحسابات', (d.accounts && d.accounts.filter(function (a) { return a.handle; })
          .map(function (a) { return a.handle; }).join('، ')) || 'روابط الحساب على المنصة', 'يُستكمل عند التقديم'],
        ['5', 'رقم الهاتف', d.suspectPhone || 'الرقم المستخدم في التواصل', 'يُستكمل عند التقديم'],
        ['6', 'سجل الوقائع المؤرخ', 'مرفق مستقل بالتواريخ والوقائع', 'يُستكمل عند التقديم'],
        ['7', 'بصمات الملفات (SHA-256)', d.hashes || 'تُحسب محليًا وتُرفق لتوثيق الملفات', 'يُستكمل عند التقديم']
      ]
    });
    e.callout('لماذا البصمات؟',
      'بصمة SHA-256 تُثبت أن الملف المقدَّم هو نفسه الذي فُحص، وأنه لم يتغيّر بعد تاريخ الحساب. وهي للتوثيق فقط، ولا تمنع النشر.',
      'info');

    /* ---------- 5 ---------- */
    e.section(5, 'ما لم يُتحقق بعد');
    e.text('حرصًا على الدقة، تُذكر الحدود التالية صراحةً ولا تُقدَّم كحقائق:', { size: 10.2, leading: 18, spaceAfter: 8 });
    e.bullets([
      'صاحب خط الرقم ' + (d.suspectPhone || DOTS) + ' بحسب سجلات المشغل: لم يُتحقق منه رسميًا.',
      'هوية الشخص أو الأشخاص الذين يديرون الحسابات المذكورة: غير معروفة.',
      'الموقع الجغرافي للمبتز وقت التواصل: غير محدد.',
      'مدى حيازته الفعلية للمواد التي يدّعيها: لم يُتحقق منه إلا بقدر ما ورد في الأدلة.'
    ], { size: 10.2 });

    /* ---------- 6 ---------- */
    e.section(6, 'الطلبات');
    e.bullets([
      'فتح بلاغ رسمي في واقعة ابتزاز وتهديد بنشر صور خاصة، وتسجيله برقم رسمي وإشعار المشتكية به.',
      'حفظ الأدلة المرفقة أصولًا، والتحفظ على اللقطات والتسجيلات بما يضمن سلامتها.',
      'مخاطبة المنصة أو المنصات المذكورة لإزالة المحتوى إن نُشر، والاحتفاظ بسجلات الحساب والمعرفات.',
      'اتخاذ ما يلزم لحماية المشتكية وسرية هويتها، ومنع أي تواصل مباشر بينها وبين المبتز.',
      'إحالة الموضوع إلى النيابة المختصة لاتخاذ الإجراءات القانونية، وإبلاغ المشتكية بالنتيجة.'
    ], { numbered: true, size: 10.4 });

    /* ---------- 7 ---------- */
    e.section(7, 'المراجع القانونية');
    e.keep(210);
    e.text('تُذكر المواد التالية للاستدلال العام فقط، ويُستحسن مراجعتها مع محامٍ قبل التقديم، مع العلم أن وصفها هنا لا يُعد رأيًا قانونيًا.',
      { size: 9.6, leading: 17.5, color: C.muted, spaceAfter: 8 });
    e.table({
      headers: ['المادة', 'موضع الاستدلال'],
      widths: [0.18, 0.82],
      rows: [
        ['313', 'الابتزاز: تهديد الشخص بأمر يضرّه لأخذه على أمر آخر (طلب مال أو منفعة).'],
        ['254', 'التهديد بأمر يضرّ بالغير، ويشمل التهديد بنشر مواد خاصة.'],
        ['256', 'الاعتداء على حرمة الحياة الخاصة، ويشمل التقاط أو نشر صور الغير دون رضاها.'],
        ['257', 'التهديد بإفشاء أسرار الغير أو إذاعتها.']
      ]
    });

    /* ---------- 8 ---------- */
    e.section(8, 'الإقرار والتوقيع');
    e.text('أقر أنا الموقّعة أدناه بأن جميع المعلومات الواردة في هذا البلاغ صحيحة على حد علمي، وأن الأدلة المرفقة أصلية ولم تُعدَّل، وأتحمل المسؤولية القانونية عن أي بيان غير صحيح، وأوافق على اتخاذ الجهة المختصة ما تراه مناسبًا من إجراءات.',
      { size: 10.4, leading: 19.5, spaceAfter: 18 });
    e.table({
      headers: ['البيان', 'الفراغ المخصص'],
      widths: [0.34, 0.66],
      rows: [
        ['اسم مقدّمة البلاغ', d.hidden ? DOTS : (d.name || DOTS)],
        ['التوقيع', '.........................................'],
        ['البصمة (اختياري)', '.........................................'],
        ['التاريخ', '.........................................'],
        ['رقم الإيصال / البلاغ', '.........................................']
      ]
    });
    e.callout('عند التقديم',
      'احتفظ بنسخة مطبوعة وبنسخة رقمية من هذا الملف، واطلب رقم البلاغ واسم المستلم. إن لم يصل رد خلال 48 ساعة، تابع بالرقم نفسه.',
      'info');

    return tocPage;
  }

  global.SitrReport = { build: build };
})(window);
