// طبقة عائلة رتّلها: تُحمَّل بعد محرّك رتّلها وتقفله على واجهة هذا التطبيق دون أن تحذف شيئاً من قدراته.
// الملامح في window.RATTILHA_APP (من tools/profile.json). هذا الملف واحد في المستودعات الثلاثة.
(function () {
  'use strict';
  const A = window.RATTILHA_APP;
  const allowed = A.modes;
  document.documentElement.dataset.app = A.id;
  const esc = s => String(s == null ? '' : s).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  const lsGet = (k, d) => { try { const v = localStorage.getItem(k); return v === null ? d : JSON.parse(v); } catch (e) { return d; } };
  const lsSet = (k, v) => { try { localStorage.setItem(k, JSON.stringify(v)); } catch (e) {} };

  /* ---------- 1) قفل الواجهة ---------- */
  initialMode = function () { return { mode: A.home, ask: false }; };
  const _applyMode = applyMode;
  applyMode = function (mode, ...rest) { return _applyMode.call(this, allowed.includes(mode) ? mode : A.home, ...rest); };
  openModeChooser = function () { if (typeof suOpenAbout === 'function') suOpenAbout(); };
  chooseMode = function (mode) { closeModeChooser(); applyMode(mode); };
  // عنوان الواجهة الكاملة
  try { const lbl = document.getElementById('modeNavLabel'); if (lbl) lbl.closest('button').style.display = allowed.length > 1 ? '' : 'none'; } catch (e) {}

  // تعديل أسماء الواجهات وأقسامها وشرائحها (مثل «التسميع» في المثاني بدل خطة الحفظ)
  Object.entries(A.modeTweaks || {}).forEach(([m, t]) => {
    if (!MODES[m]) return;
    if (t.n) MODES[m].n = t.n;
    if (t.sections) MODES[m].sections = t.sections;
    if (t.home) MODES[m].home = t.home;
    if (t.tabs) SU_TABS[m] = t.tabs;
  });
  // فصول الدليل التفاعلي: فصول هذا التطبيق فقط
  try { const keep = SU_CH.filter(c => !c.mode || allowed.includes(c.mode)); SU_CH.splice(0, SU_CH.length, ...keep); } catch (e) {}

  /* ---------- 2) الشريط السفلي ---------- */
  const nav = document.getElementById('suNav');
  if (nav && A.nav) {
    nav.innerHTML = A.nav.map((n, i) => `<button data-k="${i}"${n.sec ? ` data-sec="${n.sec}"` : ''}${n.mode ? ` data-m="${n.mode}"` : ''}><span class="i">${n.i}</span>${esc(n.t)}</button>`).join('');
    nav.style.gridTemplateColumns = `repeat(${A.nav.length},1fr)`;
    nav.querySelectorAll('button').forEach(b => b.onclick = () => {
      const n = A.nav[+b.dataset.k];
      if (n.mode && n.mode !== appMode) applyMode(n.mode);
      if (n.sec) showSection(n.sec);
      if (n.run) (new Function(n.run))();
    });
  }
  const _suRefresh = suRefresh;
  suRefresh = function () {
    const r = _suRefresh.apply(this, arguments);
    if (nav && A.nav) nav.querySelectorAll('button').forEach(b => {
      const n = A.nav[+b.dataset.k];
      b.classList.toggle('on', !!(n.sec ? currentSection === n.sec && (!n.mode || n.mode === appMode) : n.mode && n.mode === appMode && !A.nav.some(x => x.sec === currentSection && x.mode === appMode)));
    });
    if (A.hideTabs) { const t = document.getElementById('suTabs'); if (t) t.classList.remove('on'); }
    const st = document.getElementById('suSub');
    if (st && A.lockPage) st.textContent = `${A.short} · ${MODES[appMode].icon} ${MODES[appMode].n}`;
    return r;
  };

  /* ---------- 3) قائمة «المزيد» والإعدادات وروابط العائلة ---------- */
  const FAMILY = [
    { id: 'hamza', i: '📖', t: 'رتّلها', d: 'المصحف كاملاً والحفظ والورد', u: '../Hamza_Quran/' },
    { id: 'bayan', i: '🎤', t: 'رتّلها • بَيان', d: 'النطق الصحيح لكل كلمة', u: '../rattilha-bayan/' },
    { id: 'mizan', i: '⚖️', t: 'رتّلها • مِيزان', d: 'أحكام التجويد ودروسها', u: '../rattilha-mizan/' },
    { id: 'mathani', i: '🌿', t: 'رتّلها • المَثاني', d: 'تعلّم الفاتحة وإتقانها', u: '../rattilha-mathani/' }
  ].filter(f => f.id !== A.id);
  function familyRows() {
    return `<h2 style="margin-top:14px">تطبيقات رتّلها</h2>` + FAMILY.map(f => `<a class="su-row" href="${f.u}"><span class="i">${f.i}</span>${esc(f.t)}<span class="end">${esc(f.d)}</span></a>`).join('');
  }
  const _more = suOpenMore;
  suOpenMore = function () {
    _more.apply(this, arguments);
    const p = document.getElementById('suSheetPanel');
    p.querySelectorAll('.su-row, .su-tile').forEach(b => { const oc = b.getAttribute('onclick') || ''; if ((A.hideMore || []).some(x => oc.includes(x))) b.remove(); });
    if (A.lockPage) { const g = p.querySelector('#suGoto'); if (g) g.parentElement.remove(); }
    p.querySelectorAll('.su-tiles').forEach(t => { if (!t.children.length) { const l = t.previousElementSibling; if (l && l.classList.contains('su-lbl')) l.remove(); t.remove(); } });
    if (A.moreExtra) p.querySelector('h2').insertAdjacentHTML('afterend', A.moreExtra.map(r => `<button class="su-row" onclick="suCloseSheet(); ${r.a}"><span class="i">${r.i}</span>${esc(r.t)}</button>`).join(''));
    p.insertAdjacentHTML('beforeend', familyRows());
  };
  window.suOpenAbout = function () {
    suOpenSheet(`<h2>${esc(A.title)}</h2><p style="line-height:2;color:var(--su-muted)">${esc(A.about)}</p>
      <p style="line-height:2;color:var(--su-muted);font-size:13px">مبني على محرّك رتّلها v${APP_VERSION}، برواية حفص عن عاصم، والمرجع في النطق والتجويد: «المنير في أحكام التجويد».</p>${familyRows()}`);
  };
  const _settings = suOpenSettings;
  suOpenSettings = function () {
    _settings.apply(this, arguments);
    const p = document.getElementById('suSheetPanel');
    const ver = p.querySelector('.su-ver'); if (ver) ver.textContent = `${A.title} · محرّك رتّلها v${APP_VERSION} · رواية حفص عن عاصم`;
    if (A.journey && ver) ver.insertAdjacentHTML('beforebegin', `<button class="su-row" id="mtMeanRow"><span class="i">💡</span>معاني الآيات<span class="su-switch${meanOn() ? ' on' : ''}"></span></button><div style="color:var(--su-muted);font-size:12px;padding:0 16px 10px;line-height:1.8">إذا فعّلتها ظهر زر «اكشف المعنى» تحت كل آية في الرحلة، ولا يظهر المعنى إلا حين تضغطه.</div>`);
    const mr = document.getElementById('mtMeanRow'); if (mr) mr.onclick = () => { lsSet('mtMeanings', !meanOn()); mr.querySelector('.su-switch').classList.toggle('on', meanOn()); };
  };

  /* ---------- 4) ميزان: الدروس حسب نوع الحكم لا حسب المستوى ---------- */
  const TYPES = [
    ['أحكام النون الساكنة والتنوين', ['izhar_halqi', 'idgham_ghunna', 'idgham_no_ghunna', 'iqlab', 'ikhfa', 'izhar_mutlaq']],
    ['أحكام الميم الساكنة', ['ikhfa_shafawi', 'idgham_shafawi', 'izhar_shafawi']],
    ['النون والميم المشدّدتان', ['ghunna']],
    ['المدود', ['madd_tabii', 'madd_muttasil', 'madd_munfasil', 'madd_aarid', 'madd_badal', 'madd_iwad', 'madd_sila_sughra', 'madd_sila_kubra', 'madd_leen', 'madd_lazim_kalimi', 'madd_lazim_harfi']],
    ['همزة الوصل واللامات', ['hamzat_wasl', 'lam_qamariya', 'lam_shamsiya', 'jalala_tafkheem', 'jalala_tarqeeq']],
    ['الراءات', ['ra_tafkheem', 'ra_tarqeeq']],
    ['التفخيم والترقيق', ['tafkheem', 'tarqeeq']],
    ['القلقلة', ['qalqala_sughra', 'qalqala_wusta', 'qalqala_kubra']],
    ['المثلان والمتجانسان والمتقاربان', ['idgham_mithlayn', 'idgham_mutajanisayn', 'idgham_mutaqaribayn', 'izhar_sakin']],
    ['الوقف والوصل والتقاء الساكنين', ['waqf', 'wasl', 'sakinan_hazf', 'sakinan_tahreek', 'zaid_rasm']],
    ['صفات الحروف', ['hams', 'rakhawa', 'tawassut', 'safeer', 'tafashshi', 'istitala']],
    ['الأساسيات: الحركات والسكون والشدّة', ['syl_open', 'syl_closed', 'shadda', 'harf_leen']]
  ];
  if (A.learnByType) {
    // أي حكم جديد يضاف إلى القاموس ولا يرد هنا يظهر في مجموعته الأصلية آخر القائمة
    const listed = new Set(TYPES.flatMap(t => t[1]));
    const extra = {};
    Object.values(RULE_CANON).forEach(c => { if (c.code !== 'review' && !listed.has(c.code)) (extra[c.cat] = extra[c.cat] || []).push(c.code); });
    Object.entries(extra).forEach(([cat, codes]) => TYPES.push([cat, codes]));
    try { SU_GUIDE.learn = ['الأحكام', ['الأحكام مجموعة حسب نوعها: النون الساكنة والتنوين، ثم الميم الساكنة، ثم المدود، وهكذا.', 'افتح النوع ثم الحكم: اقرأ الشرح، واستمع إلى أمثلته من المصحف، ثم تمرين الاستماع.', 'أجب عن الاختبار القصير (4 من 5) ليُحسب الحكم متقناً ✓.']]; } catch (e) {}
    let openType = lsGet('mzOpenType', 0);
    window.mzType = function (i) { openType = openType === i ? -1 : i; lsSet('mzOpenType', openType); learnOpenCode = null; renderLearnSection(); };
    window.mzOpen = function (code) { openLearnRule(code); setTimeout(() => { const d = document.getElementById('learnDetail'); if (d) d.scrollIntoView({ behavior: 'smooth', block: 'start' }); }, 50); };
    renderLearnSection = function () {
      const counts = pageRuleCounts();
      const ok = code => { const q = ruleMasteryStats(code).quizBest; return q !== null && q >= 4; };
      const all = TYPES.flatMap(t => t[1]).filter(c => RULE_CANON[c]);
      const done = all.filter(ok).length, pct = all.length ? Math.round(done * 100 / all.length) : 0;
      const groups = TYPES.map(([name, codes], gi) => {
        const cs = codes.filter(c => RULE_CANON[c]); if (!cs.length) return '';
        const gDone = cs.filter(ok).length, here = cs.reduce((n, c) => n + (counts[c] || 0), 0), open = openType === gi || cs.includes(learnOpenCode);
        const rows = cs.map((code, i) => {
          const c = RULE_CANON[code], q = ruleMasteryStats(code).quizBest, n = counts[code] || 0;
          return `<button class="su-lesson${ok(code) ? ' done' : ''}${learnOpenCode === code ? ' open' : ''}" onclick="mzOpen('${code}')"><span class="n">${ok(code) ? '✓' : i + 1}</span><span class="t">${esc(c.name)}</span><span class="c${n ? ' has' : ''}">${n ? `${n} في الصفحة` : ''}${q !== null ? ` · ${q}/5` : ''}</span></button>`;
        }).join('');
        return `<div class="mz-type${open ? ' open' : ''}"><button class="mz-type-h" onclick="mzType(${gi})"><span class="t">${esc(name)}</span><span class="c">${gDone}/${cs.length}${here ? ` · ${here} في الصفحة` : ''}</span><span class="a">${open ? '▴' : '▾'}</span></button>${open ? `<div class="su-lessons">${rows}</div>` : ''}</div>`;
      }).join('');
      document.getElementById('learnSection').innerHTML = `
        <div class="su-card">
          <div style="display:flex;align-items:center;gap:8px"><div style="flex:1"><div class="k">📚 أحكام التجويد</div><div class="v" style="font-size:20px">أتقنت ${done} من ${all.length}</div></div><button class="su-btn out" style="width:auto;min-height:44px;font-size:14px" onclick="startDailyChallenge()">🏆 التحدي</button></div>
          <div class="su-bar"><i style="width:${Math.max(pct, done ? 3 : 0)}%"></i></div>
          <div style="color:var(--su-muted);font-size:13px;line-height:1.8">الأحكام مرتبة حسب نوعها كما في «المنير». افتح النوع ثم الحكم: الشرح، ثم الأمثلة من الأسهل، ثم تمرين الاستماع، ثم الاختبار. الرقم بجانب الحكم عدد مواضعه في الصفحة المفتوحة.</div>
        </div>
        ${learnOpenCode ? `<button class="su-btn out" style="min-height:48px" onclick="suLearnBack()">→ رجوع إلى الأحكام</button>` : ''}
        <div id="learnDetail"></div>
        <div class="mz-types">${groups}</div>
        <div class="su-card" style="gap:8px">${certCardHtml()}</div>
        <div style="color:var(--su-muted);font-size:12px;text-align:center">✓ يعني أنك اجتزت اختبار الحكم بنتيجة 4 من 5 أو أكثر.</div>`;
      if (learnOpenCode) openLearnRule(learnOpenCode, { keep: true });
    };
    document.head.insertAdjacentHTML('beforeend', `<style>
      .mz-types{display:flex;flex-direction:column;gap:10px}
      .mz-type{background:var(--su-card,#fff);border:1px solid var(--su-line,#e5e7eb);border-radius:20px;overflow:hidden}
      .mz-type-h{width:100%;display:flex;align-items:center;gap:8px;padding:16px;text-align:right;font-weight:700;font-size:17px;color:var(--su-text,#1f2937)}
      .mz-type-h .t{flex:1}.mz-type-h .c{font-size:13px;color:var(--su-muted,#6b7280);font-weight:600}.mz-type-h .a{color:var(--su-muted,#6b7280)}
      .mz-type.open .mz-type-h{background:var(--su-pri-soft,#f3f4f6);color:var(--su-pri,#166534)}
      .mz-type .su-lessons{padding:8px}
    </style>`);
  }

  /* ---------- 5) المثاني: صفحة الفاتحة، ورحلة الآيات السبع، والمعاني عند الطلب ---------- */
  function meanOn() { return lsGet('mtMeanings', false) === true; }
  if (A.lockPage) {
    const PG = A.lockPage;
    clampPage = function () { return PG; };
    const _lp = loadPage;
    loadPage = function (p, ...rest) { return _lp.call(this, PG, ...rest); };
    try { localStorage.setItem('quranLastPage', String(PG)); } catch (e) {}
    document.head.insertAdjacentHTML('beforeend', `<style>
      #suPager .su-round, #suPos, #suTop button[onclick="openSearch()"] { visibility:hidden; }
      #pageInput, #prevPageBtn, #nextPageBtn { pointer-events:none; opacity:.5; }
    </style>`);
  }
  if (A.journey) {
    const MEAN = A.meanings || {};
    const KEYS = [1, 2, 3, 4, 5, 6, 7].map(n => '1:' + n);
    const done = () => new Set(lsGet('mtDone', []));
    window.mtPlay = function (key) { setCurrentAyah(key); playCurrentActiveAyah(); };
    window.mtRepeat = function (key) { setCurrentAyah(key); suCloseSheet(); suOpenRepeat(); };
    window.mtDone = function (key) { const d = done(); d.has(key) ? d.delete(key) : d.add(key); lsSet('mtDone', [...d]); if (d.size === 7 && !d.wasFull) showToast('🌿 أتممت الآيات السبع. اقرأ الفاتحة كاملة وسجّلها من «التسميع».', 'success'); mtJourney(); };
    window.mtMean = function (key, btn) {
      const box = btn.nextElementSibling; box.hidden = !box.hidden; btn.textContent = box.hidden ? '👁 اكشف المعنى' : '🙈 أخفِ المعنى';
    };
    window.mtTafsir = async function (key, btn) {
      btn.disabled = true; btn.textContent = '⏳';
      try { const t = await suTafsirFetch(key); btn.outerHTML = `<div class="mt-tf"><b>التفسير الميسّر:</b> ${esc(t)}</div>`; }
      catch (e) { btn.disabled = false; btn.textContent = '📖 التفسير الميسّر'; showToast('تعذّر جلب التفسير. تحقّق من الاتصال.', 'error'); }
    };
    window.mtJourney = async function () {
      try { await loadUthmaniWords(); } catch (e) {}
      const d = done(), n = d.size, mo = meanOn();
      const ring = `<svg viewBox="0 0 120 120" width="96" height="96" aria-hidden="true"><circle cx="60" cy="60" r="52" fill="none" stroke="var(--su-line)" stroke-width="10"/><circle cx="60" cy="60" r="52" fill="none" stroke="var(--su-pri)" stroke-width="10" stroke-linecap="round" stroke-dasharray="${(326.7 * n / 7).toFixed(1)} 400" transform="rotate(-90 60 60)"/><text x="60" y="68" text-anchor="middle" font-size="26" font-weight="700" fill="var(--su-text)">${n}/7</text></svg>`;
      const cards = KEYS.map((key, i) => {
        const ok = d.has(key);
        return `<div class="mt-st${ok ? ' ok' : ''}">
          <div class="mt-h"><span class="mt-n">${ok ? '✓' : i + 1}</span><span class="mt-t">${esc(ayahPlain(key) || '')}</span></div>
          <div class="mt-b"><button class="su-btn pri" onclick="mtPlay('${key}')">▶ استمع</button><button class="su-btn out" onclick="mtRepeat('${key}')">🔁 كرّر</button><button class="su-btn out" onclick="suCloseSheet(); suAyahSheet('${key}')">⋯</button></div>
          ${mo ? `<button class="mt-mean" onclick="mtMean('${key}', this)">👁 اكشف المعنى</button><div class="mt-mbox" hidden><div>${esc(MEAN[key] || '')}</div><button class="mt-tfb" onclick="mtTafsir('${key}', this)">📖 التفسير الميسّر</button></div>` : ''}
          <button class="mt-ok" onclick="mtDone('${key}')">${ok ? '↺ أعدها إلى التدريب' : '✅ أتقنتها'}</button>
        </div>`;
      }).join('');
      suOpenSheet(`<h2>🌿 رحلة الفاتحة</h2>
        <div style="display:flex;align-items:center;gap:14px;margin-bottom:10px">${ring}<div style="line-height:1.9;color:var(--su-muted);font-size:14px">سبع آيات، آية في كل محطة: استمع، ثم كرّر، ثم انطقها كلمة كلمة من المصحف، فإذا أتقنتها فعلِّمها. ${mo ? '' : 'معاني الآيات مخفية، وتفعّلها من الإعدادات.'}</div></div>
        <div class="mt-list">${cards}</div>
        <div class="su-grid2" style="margin-top:12px"><button class="su-btn out" onclick="suCloseSheet(); suListenSheet('1:1')">🎧 الفاتحة كاملة</button><button class="su-btn out" onclick="suCloseSheet(); applyMode('hifz')">🧠 سمّعها</button></div>`);
    };
    document.head.insertAdjacentHTML('beforeend', `<style>
      .mt-list{display:flex;flex-direction:column;gap:10px}
      .mt-st{border:1px solid var(--su-line);border-radius:20px;padding:12px;background:var(--su-card)}
      .mt-st.ok{border-color:var(--su-pri);background:var(--su-pri-soft)}
      .mt-h{display:flex;gap:10px;align-items:flex-start}
      .mt-n{flex:none;width:32px;height:32px;border-radius:50%;background:var(--su-pri);color:var(--su-on-pri);display:flex;align-items:center;justify-content:center;font-weight:700}
      .mt-t{font-family:'Amiri','Scheherazade New',serif;font-size:24px;line-height:2;flex:1}
      .mt-b{display:grid;grid-template-columns:1fr 1fr 56px;gap:8px;margin-top:8px}.mt-b .su-btn{min-height:46px;font-size:15px}
      .mt-mean,.mt-ok,.mt-tfb{width:100%;min-height:44px;margin-top:8px;border-radius:14px;border:1px dashed var(--su-line);font-weight:700;color:var(--su-pri)}
      .mt-ok{border-style:solid}
      .mt-mbox{margin-top:8px;padding:12px;border-radius:14px;background:var(--su-card2);line-height:2}
      .mt-tf{margin-top:8px;font-size:14px;line-height:2;color:var(--su-muted)}
    </style>`);
    // الرحلة هي الشاشة الأولى في أول تشغيل
    window.addEventListener('load', () => setTimeout(() => { if (!lsGet('mtSeen', false)) { lsSet('mtSeen', true); mtJourney(); } }, 1200));
  }

  /* ---------- 6) العلامة ---------- */
  document.title = A.title;
  if (A.homeBtn) { const hb = document.querySelector('#suTop button[onclick="suOpenToday()"]'); if (hb) { hb.removeAttribute('onclick'); hb.textContent = A.homeBtn.i; hb.title = A.homeBtn.t; hb.setAttribute('aria-label', A.homeBtn.t); hb.onclick = () => (new Function(A.homeBtn.a))(); } }
  const slogan = document.querySelector('#suStart .su-slogan'); if (slogan) slogan.textContent = A.slogan || '';
})();
