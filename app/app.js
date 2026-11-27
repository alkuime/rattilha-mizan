// رتّلها • مِيزان — منطق التطبيق
import { makeStore } from '../core/store.js';
import * as A from '../core/audio.js';
import { openSheet, closeSheet } from '../core/sheet.js';
import { CANON, RULES_REF, RULE_MISTAKES, SU_MADD, WAQF } from './rules.js';

const APP_VERSION = '1.0.0';
const store = makeStore('rm_');
const $ = id => document.getElementById(id);
const view = $('view');
const S = Object.assign({ size: 34, theme: 'auto', reciter: 6, pace: 'tadweer', palette: 'std', lens: 'nm' }, store.get('settings', {}));
let INDEX = null;
const cache = new Map();
let passed = new Set(store.get('passed', []));
let weak = store.get('weak', {});      // code -> عدد الأخطاء

const RULE = Object.fromEntries(CANON.map(([code, name, short, cat, level]) => [code, { code, name, short, cat, level }]));
const SKIP_CATS = new Set(['المقاطع والحركات', 'الصفات', 'الوصل والوقف', 'مراجعة']);
// عدسة التركيز: كل زر يلوّن مجموعة واحدة ويهدّئ الباقي
const LENSES = [
  { id: 'all', n: 'الكل' },
  { id: 'nm', n: 'النون والميم', cat: 'النون والميم' },
  { id: 'madd', n: 'المدود', cat: 'المدود' },
  { id: 'qal', n: 'القلقلة', cat: 'القلقلة' },
  { id: 'ra', n: 'التفخيم والراءات', cat: 'التفخيم والترقيق' },
  { id: 'lam', n: 'الهمزات واللامات', cat: 'الهمزات واللامات' },
  { id: 'idg', n: 'الإدغام', cat: 'الإدغام' },
  { id: 'waqf', n: 'الوقف' }
];
const COLORS = {
  std: { 'النون والميم': '#BBF7D0', 'المدود': '#FECACA', 'القلقلة': '#BFDBFE', 'التفخيم والترقيق': '#E9D5FF', 'الهمزات واللامات': '#FDE68A', 'الإدغام': '#99F6E4' },
  hc: { 'النون والميم': '#FDE047', 'المدود': '#F9A8D4', 'القلقلة': '#93C5FD', 'التفخيم والترقيق': '#FDBA74', 'الهمزات واللامات': '#D1D5DB', 'الإدغام': '#86EFAC' }
};
const PACE = { tahqeeq: ['تحقيق', 700], tadweer: ['تدوير', 520], hadr: ['حدر', 380] };   // زمن الحركة بالملّي ثانية
const RECITERS = [[6, 'الحصري'], [7, 'العفاسي']];
const FAMILY = [
  { name: 'رتّلها • بَيان', d: 'النطق الصحيح ومخارج الحروف', url: 'https://alkuime.github.io/rattilha-bayan/' },
  { name: 'رتّلها • المَثاني', d: 'تعلّم الفاتحة آية آية', url: 'https://alkuime.github.io/rattilha-mathani/' }
];

/* ---------- أدوات ---------- */
function applySettings() {
  document.documentElement.dataset.theme = S.theme;
  document.documentElement.style.setProperty('--q-size', S.size + 'px');
  store.set('settings', S);
}
function toast(t) { const el = $('toast'); el.textContent = t; el.classList.add('on'); clearTimeout(toast._t); toast._t = setTimeout(() => el.classList.remove('on'), 2400); }
const esc = s => String(s).replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
const arNum = n => String(n).replace(/\d/g, d => '٠١٢٣٤٥٦٧٨٩'[d]);
const plain = t => t.replace(/[ً-ٰٟۖ-ۭ]/g, '');
const codesOf = w => (w[1] || '').split(',').filter(c => RULE[c] && !SKIP_CATS.has(RULE[c].cat));
const shuffle = a => { a = a.slice(); for (let i = a.length - 1; i > 0; i--) { const j = Math.floor(Math.random() * (i + 1)); [a[i], a[j]] = [a[j], a[i]]; } return a; };
async function safe(p) { try { return await p; } catch (e) { toast('تعذّر تشغيل الصوت. تحقّق من الاتصال بالإنترنت أول مرة.'); return false; } }
const surah = s => { if (!cache.has(s)) cache.set(s, fetch(`data/s/${String(s).padStart(3, '0')}.json`).then(r => r.json())); return cache.get(s); };
function mistakeOf(name) { const k = Object.keys(RULE_MISTAKES).find(k => k.startsWith(name) || name.startsWith(k.replace(/\s*\(.*\)$/, ''))); return k ? RULE_MISTAKES[k] : ''; }
function maddCount(code) { const m = SU_MADD.find(x => x[0] === code); return m ? m[2] : null; }
function mark(a, w) { document.querySelectorAll('.w').forEach(b => b.classList.toggle('on', +b.dataset.a === a && +b.dataset.w === w)); }

/* ---------- التنقّل ---------- */
function go(r) { A.stop(); location.hash = r; }
function render() {
  A.stop(); closeSheet(true);
  const [name, arg] = (location.hash.replace('#', '') || 'read/' + store.get('last', 1)).split('/');
  document.querySelectorAll('#tabs button').forEach(b => b.classList.toggle('on', b.dataset.r === name));
  $('backBtn').hidden = name !== 'lesson';
  $('topTitle').classList.toggle('pick', name === 'read' || !name);
  if (name === 'lessons') { $('topTitle').textContent = 'الدروس'; renderLessons(); }
  else if (name === 'lesson') { renderLesson(arg); }
  else if (name === 'lab') { $('topTitle').textContent = 'المختبر'; renderLab(); }
  else renderRead(Math.min(114, Math.max(1, +arg || 1)));
  scrollTo(0, 0);
}
addEventListener('hashchange', render);
document.querySelectorAll('#tabs button').forEach(b => b.onclick = () => go(b.dataset.r === 'read' ? 'read/' + store.get('last', 1) : b.dataset.r));
$('setBtn').onclick = openSettings;
$('backBtn').onclick = () => go('lessons');
$('topTitle').onclick = () => { if (!location.hash || location.hash.startsWith('#read')) openIndex(); };

/* ---------- المصحف الملوّن مع عدسة التركيز ---------- */
function wordStyle(w) {
  const lens = LENSES.find(l => l.id === S.lens) || LENSES[0], pal = COLORS[S.palette];
  if (lens.id === 'waqf') return null;
  let codes = codesOf(w);
  if (lens.cat) codes = codes.filter(c => RULE[c].cat === lens.cat);
  else codes = codes.filter(c => c !== 'madd_tabii');      // «الكل» بلا المد الطبيعي حتى لا تمتلئ الصفحة
  if (!codes.length) return null;
  return pal[RULE[codes[0]].cat] || null;
}
async function renderRead(s) {
  store.set('last', s);
  const d = await surah(s);
  $('topTitle').textContent = `سورة ${d.n}`;
  const lens = S.lens;
  const html = d.a.map((ay, ai) => {
    const n = ai + 1;
    const words = ay.map((w, wi) => {
      const bg = wordStyle(w), wq = lens === 'waqf' && w[2] && WAQF[w[2]];
      return `<button class="w ${bg || wq ? 'r' : ''}" data-a="${n}" data-w="${wi + 1}" ${bg ? `style="background:${bg};color:#1C1917"` : ''}>${esc(w[0])}${wq ? `<span class="wq">${wq[0]}</span>` : ''}</button>`;
    }).join('');
    return `<div class="card ay"><div class="words">${words}<span class="anum">﴿${arNum(n)}﴾</span></div></div>`;
  }).join('');
  view.innerHTML = `<div class="stack">
    <div class="lens">${LENSES.map(l => `<button data-l="${l.id}" class="${l.id === lens ? 'on' : ''}">${l.n}</button>`).join('')}</div>
    <div class="${lens === 'all' ? '' : 'dim'} stack">${html}</div>
    <div class="navrow">${s > 1 ? `<button class="btn ghost" id="pv">→ ${esc(INDEX[s - 2].n)}</button>` : ''}${s < 114 ? `<button class="btn ghost" id="nx">${esc(INDEX[s].n)} ←</button>` : ''}</div>
  </div>`;
  const on = view.querySelector('.lens .on'); if (on) on.scrollIntoView({ inline: 'center', block: 'nearest' });
  view.querySelectorAll('.lens button').forEach(b => b.onclick = () => { S.lens = b.dataset.l; applySettings(); renderRead(s); });
  view.querySelectorAll('.w').forEach(b => b.onclick = () => openRule(s, +b.dataset.a, +b.dataset.w));
  if ($('pv')) $('pv').onclick = () => go('read/' + (s - 1));
  if ($('nx')) $('nx').onclick = () => go('read/' + (s + 1));
}
function openIndex() {
  const sh = openSheet(`<h2>الفهرس</h2><input class="search" id="q" placeholder="ابحث باسم السورة أو رقمها"><div class="idx" id="ix"></div>`);
  const draw = q => { $('ix').innerHTML = INDEX.filter(x => !q || plain(x.n).includes(plain(q)) || String(x.s) === q.trim()).map(x => `<button data-s="${x.s}"><b>${arNum(x.s)}</b><span style="flex:1">${esc(x.n)}</span><span class="muted">${arNum(x.ayat)} آية</span></button>`).join(''); sh.querySelectorAll('#ix button').forEach(b => b.onclick = () => go('read/' + b.dataset.s)); };
  draw(''); $('q').oninput = e => draw(e.target.value);
}

/* ---------- بطاقة الحكم ---------- */
function ruleBlock(code, short = false) {
  const r = RULE[code], ref = RULES_REF[code] || {}, mk = mistakeOf(r.name), mc = maddCount(code);
  return `<div class="kv"><h3 class="rule-h">${esc(r.name)}</h3><div class="muted" style="font-size:14px">${esc(r.cat)}${mc ? ` · ${mc.map(arNum).join(' أو ')} حركات` : ''}</div>
    ${ref.d ? `<p style="margin:8px 0">${esc(ref.d)}</p>` : ''}
    ${ref.h ? `<p style="margin:8px 0"><b style="display:inline;color:var(--ink)">كيف تنطقه: </b>${esc(ref.h)}</p>` : ''}
    ${!short && (ref.w || ref.q) ? `<div class="cmp"><div><b>إن وصلت</b>${esc(ref.w || '—')}</div><div><b>إن وقفت</b>${esc(ref.q || '—')}</div></div>` : ''}
    ${mk ? `<p style="margin:8px 0"><b style="display:inline;color:var(--warn)">خطأ شائع: </b>${esc(mk)}</p>` : ''}
    ${ref.p && ref.p.length ? `<div class="ref">المنير في أحكام التجويد، ص ${ref.p.map(arNum).join('، ')}</div>` : ''}
    ${mc ? `<button class="btn ghost" data-madd="${code}" style="margin-top:8px;min-height:44px">⏱ قِس مدّك</button>` : ''}</div>`;
}
async function openRule(s, n, i) {
  const d = await surah(s); const w = d.a[n - 1][i - 1]; const codes = codesOf(w), wq = w[2] && WAQF[w[2]];
  const sh = openSheet(`<div class="bigword">${esc(w[0])}</div>
    <div class="row"><button class="btn" id="wn">▶ استمع</button><button class="btn ghost" id="ws">ببطء</button></div>
    ${codes.length ? codes.map(c => ruleBlock(c)).join('') : '<p class="muted" style="text-align:center">لا حكم خاص في هذه الكلمة غير النطق الصحيح للحروف والحركات.</p>'}
    ${wq ? `<div class="kv"><b>علامة الوقف بعدها: ${wq[0]}</b>${esc(wq[1])}</div>` : ''}`, { onClose: () => { A.stop(); mark(0, 0); } });
  const k = `${s}:${n}`;
  $('wn').onclick = () => safe(A.playWord(S.reciter, k, i, 1, x => mark(n, x)));
  $('ws').onclick = () => safe(A.playWord(S.reciter, k, i, 0.6, x => mark(n, x)));
  sh.querySelectorAll('[data-madd]').forEach(b => b.onclick = () => { closeSheet(); setTimeout(() => maddMeter(b.dataset.madd), 220); });
  safe(A.playWord(S.reciter, k, i, 1, x => mark(n, x)));
}

/* ---------- الدروس ---------- */
let amma = null;
async function loadAmma() {
  if (amma) return amma; amma = [];
  for (let s = 78; s <= 114; s++) { const d = await surah(s); d.a.forEach((ay, ai) => ay.forEach((w, wi) => amma.push({ s, a: ai + 1, w: wi + 1, t: w[0], codes: codesOf(w) }))); }
  return amma;
}
const LEVELS = [[1, 'مبتدئ'], [2, 'متوسط'], [3, 'متقدم']];
function lessonsOf(level) { return CANON.filter(c => c[4] === level && !SKIP_CATS.has(c[3])).map(c => c[0]); }
function renderLessons() {
  const lv = store.get('level', 1), list = lessonsOf(lv), doneN = list.filter(c => passed.has(c)).length;
  view.innerHTML = `<div class="stack">
    <div class="lvl">${LEVELS.map(([v, t]) => `<button class="btn ${v === lv ? '' : 'ghost'}" data-v="${v}">${t}</button>`).join('')}</div>
    <div class="card sec"><b>أتممت ${arNum(doneN)} من ${arNum(list.length)}</b><div class="muted" style="font-size:14px">كل درس: افهم الحكم، ثم استمع لمواضعه، ثم اختبر نفسك بخمسة أسئلة. والأساسيات (الحركات والسكون والمد الطبيعي) في تطبيق بيان.</div></div>
    ${list.map(c => `<button class="card lesson" data-c="${c}"><span style="flex:1"><b>${esc(RULE[c].name)}</b><div class="muted" style="font-size:13px">${esc(RULE[c].cat)}</div></span>${passed.has(c) ? '<span class="ok">✓</span>' : '<span class="muted">←</span>'}</button>`).join('')}
  </div>`;
  view.querySelectorAll('.lvl button').forEach(b => b.onclick = () => { store.set('level', +b.dataset.v); renderLessons(); });
  view.querySelectorAll('.lesson').forEach(b => b.onclick = () => go('lesson/' + b.dataset.c));
}
async function renderLesson(code) {
  const r = RULE[code]; if (!r) return go('lessons');
  $('topTitle').textContent = r.name;
  const ref = RULES_REF[code] || {};
  view.innerHTML = `<div class="stack">
    <div class="card sec">${ruleBlock(code)}${ref.e && ref.e.length ? `<div class="kv"><b>أمثلة</b><span class="ex">${ref.e.map(esc).join('، ')}</span></div>` : ''}</div>
    <div class="card sec"><h3>استمع لمواضعه في جزء عمّ</h3><div id="occ" class="stack">…</div></div>
    <button class="btn gold" id="quiz">اختبر نفسك (٥ أسئلة)</button>
  </div>`;
  view.querySelectorAll('[data-madd]').forEach(b => b.onclick = () => maddMeter(b.dataset.madd));
  const words = await loadAmma(); const occ = words.filter(w => w.codes.includes(code)).slice(0, 8);
  if (!$('occ')) return;
  $('occ').innerHTML = occ.length ? occ.map((w, i) => `<button class="btn ghost list-item" data-i="${i}" style="min-height:50px"><span class="q">${esc(w.t)}</span><span class="muted">${esc(INDEX[w.s - 1].n)} ${arNum(w.a)} ▶</span></button>`).join('') : '<p class="muted">لا مواضع في جزء عمّ، ستجده في سور أخرى بعدسة التركيز.</p>';
  $('occ').querySelectorAll('button').forEach(b => b.onclick = () => { const w = occ[+b.dataset.i]; safe(A.playWord(S.reciter, `${w.s}:${w.a}`, w.w)); });
  $('quiz').onclick = () => quiz([code], true);
}
// سؤال: أيّ هذه الكلمات فيها الحكم؟
async function quiz(codes, isLesson) {
  const words = await loadAmma(); const qs = [];
  for (let i = 0; i < 5; i++) {
    const code = codes[i % codes.length], cat = RULE[code].cat;
    const yes = shuffle(words.filter(w => w.codes.includes(code)))[0];
    const no = shuffle(words.filter(w => !w.codes.includes(code) && w.codes.some(c => RULE[c].cat === cat || !isLesson))).slice(0, 2);
    if (yes && no.length === 2) qs.push({ code, opts: shuffle([yes, ...no]), yes });
  }
  if (!qs.length) return toast('لا أمثلة كافية لهذا الحكم في جزء عمّ بعد');
  let i = 0, right = 0;
  const sh = openSheet(`<div id="qz"></div>`, { onClose: () => A.stop() });
  const step = () => {
    if (!sh.isConnected) return;
    if (i >= qs.length) {
      const pass = right >= 4;
      if (isLesson && pass) { passed.add(codes[0]); store.set('passed', [...passed]); }
      $('qz').innerHTML = `<div class="celebrate"><div class="big">${pass ? '🌟' : '📖'}</div><h2>${arNum(right)} من ${arNum(qs.length)}</h2><p class="muted">${pass ? (isLesson ? 'اجتزت الدرس' : 'أحسنت') : 'راجع الشرح وحاول مرة أخرى'}</p><button class="btn" id="again">مرة أخرى</button></div>`;
      $('again').onclick = () => quiz(codes, isLesson); if (isLesson && location.hash.startsWith('#lessons')) renderLessons(); return;
    }
    const q = qs[i];
    $('qz').innerHTML = `<p class="muted">${arNum(i + 1)} من ${arNum(qs.length)}</p><h3>أيّ هذه الكلمات فيها: ${esc(RULE[q.code].name)}؟</h3>
      <div class="stack">${q.opts.map((w, k) => `<button class="btn ghost" data-k="${k}" style="font-family:AmiriQuran,serif;font-size:30px;min-height:70px">${esc(w.t)}</button>`).join('')}</div>`;
    $('qz').querySelectorAll('[data-k]').forEach(b => b.onclick = () => {
      const w = q.opts[+b.dataset.k], ok = w === q.yes;
      if (ok) right++; else { weak[q.code] = (weak[q.code] || 0) + 1; store.set('weak', weak); }
      b.classList.add(ok ? 'right' : 'wrong'); $('qz').querySelector(`[data-k="${q.opts.indexOf(q.yes)}"]`).classList.add('right');
      $('qz').querySelectorAll('[data-k]').forEach(x => x.disabled = true);
      safe(A.playWord(S.reciter, `${q.yes.s}:${q.yes.a}`, q.yes.w));
      setTimeout(() => { i++; step(); }, 1700);
    });
  };
  step();
}

/* ---------- المختبر ---------- */
function renderLab() {
  const weakList = Object.entries(weak).sort((a, b) => b[1] - a[1]).slice(0, 5).filter(([c]) => RULE[c]);
  view.innerHTML = `<div class="stack">
    <div class="card sec"><h3>⏱ ميزان المدّ</h3><p class="muted" style="margin:0 0 10px">اسمع إيقاع الحركات لنوع المد، ثم انقر معه بقدر ما تمدّ، فيقيس عدد نقراتك وانتظامها. المرتبة الحالية: ${PACE[S.pace][0]}.</p>
      <div class="chips">${SU_MADD.map(m => `<button class="btn ghost" style="min-height:42px;padding:6px 12px" data-m="${m[0]}">${esc(m[1])}</button>`).join('')}</div></div>
    <div class="card sec"><h3>اختبار سريع</h3><p class="muted" style="margin:0 0 10px">خمسة أسئلة من أحكام مختلفة.</p><button class="btn" id="qq">ابدأ</button></div>
    ${weakList.length ? `<div class="card sec"><h3>أحكام تخطئ فيها أكثر</h3>${weakList.map(([c, n]) => `<button class="btn ghost list-item" data-c="${c}" style="min-height:48px"><span style="flex:1">${esc(RULE[c].name)}</span><span class="muted">${arNum(n)} خطأ</span></button>`).join('')}</div>` : ''}
  </div>`;
  view.querySelectorAll('[data-m]').forEach(b => b.onclick = () => maddMeter(b.dataset.m));
  view.querySelectorAll('[data-c]').forEach(b => b.onclick = () => go('lesson/' + b.dataset.c));
  $('qq').onclick = () => quiz(shuffle(CANON.filter(c => c[4] >= 1 && !SKIP_CATS.has(c[3])).map(c => c[0])).slice(0, 5), false);
}
let actx = null;
function click(hi) { try { actx = actx || new (window.AudioContext || window.webkitAudioContext)(); const o = actx.createOscillator(), g = actx.createGain(); o.frequency.value = hi ? 880 : 660; g.gain.value = .15; o.connect(g); g.connect(actx.destination); o.start(); o.stop(actx.currentTime + .06); } catch (e) {} }
function maddMeter(code) {
  const m = SU_MADD.find(x => x[0] === code) || SU_MADD[0]; const ms = PACE[S.pace][1]; const target = m[2];
  const sh = openSheet(`<h2>${esc(m[1])}</h2><p class="muted" style="margin:0">${esc(m[3])}</p>
    <div class="beat" id="bt">٠</div>
    <div class="row"><button class="btn ghost" id="lis">🔊 اسمع الإيقاع (${arNum(target[target.length - 1])})</button></div>
    <p class="muted" style="text-align:center;margin:14px 0 8px">انقر على الزر مع كل حركة وأنت تمدّ بصوتك</p>
    <button class="btn tap" id="tp">انقر هنا</button>
    <div id="res" style="text-align:center;margin-top:12px;line-height:1.9"></div>
    <p class="ref">زمن الحركة في مرتبة ${PACE[S.pace][0]}: ${arNum(ms)} ملّي ثانية تقريباً. غيّر المرتبة من الإعدادات.</p>`);
  const bt = $('bt'); let taps = [], timer = null;
  $('lis').onclick = async () => { const n = target[target.length - 1]; for (let i = 1; i <= n; i++) { if (!sh.isConnected) return; bt.textContent = arNum(i); bt.classList.add('on'); click(i === 1); await new Promise(r => setTimeout(r, 120)); bt.classList.remove('on'); await new Promise(r => setTimeout(r, ms - 120)); } bt.textContent = '✓'; };
  $('tp').onclick = () => {
    const t = performance.now(); taps.push(t); bt.textContent = arNum(taps.length); bt.classList.add('on'); setTimeout(() => bt.classList.remove('on'), 90); click(taps.length === 1);
    clearTimeout(timer); timer = setTimeout(() => {
      const n = taps.length, gaps = taps.slice(1).map((x, i) => x - taps[i]);
      const avg = gaps.length ? gaps.reduce((a, b) => a + b, 0) / gaps.length : 0;
      const spread = gaps.length ? Math.max(...gaps.map(g => Math.abs(g - avg))) / (avg || 1) : 0;
      const ok = target.includes(n);
      $('res').innerHTML = `<b style="font-size:20px;color:${ok ? 'var(--ok)' : 'var(--warn)'}">${ok ? '✓ ' : ''}نقرت ${arNum(n)} ${n === 1 ? 'مرة' : 'مرات'}، والمطلوب ${target.map(arNum).join(' أو ')}</b><br>${gaps.length ? (spread < .25 ? 'إيقاعك منتظم.' : 'إيقاعك غير منتظم: اجعل الحركات متساوية.') : ''}${avg ? ` متوسط حركتك ${arNum(Math.round(avg))} ملّي ثانية.` : ''}`;
      taps = []; bt.textContent = '٠';
    }, Math.max(ms * 1.8, 900));
  };
}

/* ---------- الإعدادات ---------- */
function openSettings() {
  const seg = (name, opts) => `<div class="seg" data-k="${name}">${opts.map(([v, t]) => `<button data-v="${v}" class="${String(S[name]) === String(v) ? 'on' : ''}">${t}</button>`).join('')}</div>`;
  const sh = openSheet(`<h2>الإعدادات</h2>
    <div class="set"><span>مرتبة التلاوة</span>${seg('pace', Object.entries(PACE).map(([k, v]) => [k, v[0]]))}</div>
    <div class="set"><span>ألوان الأحكام</span>${seg('palette', [['std', 'قياسية'], ['hc', 'متباينة']])}</div>
    <div class="set"><span>القارئ</span>${seg('reciter', RECITERS)}</div>
    <div class="set"><span>حجم الخط</span>${seg('size', [[28, 'صغير'], [34, 'متوسط'], [44, 'كبير']])}</div>
    <div class="set"><span>المظهر</span>${seg('theme', [['auto', 'تلقائي'], ['light', 'فاتح'], ['paper', 'ورقي'], ['dark', 'داكن']])}</div>
    <div class="set"><span>نسخة احتياطية</span><div class="row"><button class="btn ghost" id="ex" style="min-height:40px;padding:8px 12px">حفظ</button><button class="btn ghost" id="im" style="min-height:40px;padding:8px 12px">استعادة</button></div></div>
    <h3 style="margin:18px 0 4px">تطبيقات رتّلها الأخرى</h3>
    <div class="family">${FAMILY.map(f => `<a href="${f.url}" target="_blank" rel="noopener"><div><b>${f.name}</b><div class="muted" style="font-size:14px">${f.d}</div></div></a>`).join('')}</div>
    <p class="ref" style="margin-top:14px">المرجع: المنير في أحكام التجويد. علامات الوقف من مصحف المدينة النبوية. الإصدار ${APP_VERSION}</p>`);
  sh.querySelectorAll('.seg').forEach(g => g.querySelectorAll('button').forEach(b => b.onclick = () => {
    const k = g.dataset.k; let v = b.dataset.v; v = isNaN(+v) ? v : +v;
    S[k] = v; applySettings(); g.querySelectorAll('button').forEach(x => x.classList.toggle('on', x === b));
  }));
  $('ex').onclick = () => { const blob = new Blob([JSON.stringify(store.exportAll())], { type: 'application/json' }); const a = document.createElement('a'); a.href = URL.createObjectURL(blob); a.download = 'mizan-backup.json'; a.click(); };
  $('im').onclick = () => { const i = document.createElement('input'); i.type = 'file'; i.accept = '.json'; i.onchange = async () => { try { if (store.importAll(JSON.parse(await i.files[0].text()))) { toast('تمت الاستعادة'); setTimeout(() => location.reload(), 600); } else toast('هذا الملف ليس نسخة من ميزان'); } catch (e) { toast('تعذّرت قراءة الملف'); } }; i.click(); };
}

/* ---------- التشغيل ---------- */
applySettings();
fetch('data/index.json').then(r => r.json()).then(d => { INDEX = d.surahs; render(); })
  .catch(() => { view.innerHTML = '<p class="muted" style="text-align:center">تعذّر فتح البيانات. أعد فتح التطبيق.</p>'; });
if ('serviceWorker' in navigator) addEventListener('load', () => navigator.serviceWorker.register('sw.js').catch(() => {}));
