// نواة رتّلها 1.0.0 — تشغيل آيات القارئ مع توقيت الكلمات، وتشغيل كلمة واحدة، والتسجيل.
// الصوت يُحفظ في ذاكرة الجهاز بعد أول تشغيل، فيعمل دون إنترنت بعدها.
const AUDIO_CACHE = 'rattilha-audio-v1';   // مشتركة بين التطبيقات عمداً: نفس الملفات، ولا يمسحها أي تطبيق
const metaMem = new Map(), blobMem = new Map();
const el = new Audio(); el.preload = 'auto';
let token = 0;

function parseSeg(s){ if(!s) return null; if(s.length===4) return {pos:s[1],start:s[2],end:s[3]}; if(s.length===3) return {pos:s[0],start:s[1],end:s[2]}; return null; }

async function cachedJson(url){
  try{ const c = await caches.open(AUDIO_CACHE); const hit = await c.match(url); if(hit) return hit.json();
       const r = await fetch(url); if(!r.ok) throw 0; c.put(url, r.clone()); return r.json(); }
  catch(e){ const r = await fetch(url); if(!r.ok) throw new Error('net'); return r.json(); }
}

export async function ayahMeta(reciter, key){
  const id = reciter+'|'+key; if(metaMem.has(id)) return metaMem.get(id);
  const j = await cachedJson(`https://api.quran.com/api/v4/recitations/${reciter}/by_ayah/${key}?fields=segments`);
  const f = j.audio_files && j.audio_files[0]; if(!f) throw new Error('no audio');
  let url = f.url; if(url.startsWith('//')) url = 'https:'+url; if(!url.startsWith('http')) url = 'https://audio.qurancdn.com/'+url;
  const segs = (f.segments||[]).map(parseSeg).filter(Boolean);
  const zero = segs.reduce((m,s)=>Math.min(m,s.pos), Infinity) === 0;
  const meta = { url, segs: segs.map(s=>({ word: zero ? s.pos+1 : s.pos, start:s.start, end:s.end })) };
  metaMem.set(id, meta); return meta;
}

async function audioSrc(url){
  if(blobMem.has(url)) return blobMem.get(url);
  try{
    const c = await caches.open(AUDIO_CACHE); let r = await c.match(url);
    if(!r){ r = await fetch(url, {mode:'cors'}); if(!r.ok) throw 0; await c.put(url, r.clone()); }
    const src = URL.createObjectURL(await r.blob()); blobMem.set(url, src); return src;
  }catch(e){ return url; }   // إن تعذّر الحفظ نشغّل من الرابط مباشرة
}

export function stop(){ token++; el.pause(); }
export function isPlaying(){ return !el.paused; }

// تشغيل الآية كاملة، أو مقطع كلمات من..إلى. onWord(n) تُستدعى عند كل كلمة.
export async function playAyah(reciter, key, { rate=1, from=null, to=null, onWord=()=>{} } = {}){
  const my = ++token; el.pause();
  const meta = await ayahMeta(reciter, key); if(my!==token) return false;
  el.src = await audioSrc(meta.url); if(my!==token) return false;
  el.playbackRate = rate; try{ el.preservesPitch = true; }catch(e){}
  const fs = from ? meta.segs.find(s=>s.word===from) : null, ts = to ? meta.segs.find(s=>s.word===to) : null;
  const startMs = fs ? fs.start : 0, endMs = ts ? ts.end : Infinity;
  await new Promise(res=>{ if(el.readyState>=1) res(); else el.addEventListener('loadedmetadata', res, {once:true}); });
  el.currentTime = startMs/1000;
  let last = 0;
  return new Promise(resolve=>{
    const tick = ()=>{
      if(my!==token){ cleanup(); return resolve(false); }
      const ms = el.currentTime*1000;
      const s = meta.segs.find(s=>ms>=s.start && ms<s.end); if(s && s.word!==last){ last=s.word; onWord(s.word); }
      if(ms >= endMs){ el.pause(); cleanup(); onWord(0); return resolve(true); }
      raf = requestAnimationFrame(tick);
    };
    let raf; const done = ()=>{ cleanup(); onWord(0); resolve(my===token); };
    const cleanup = ()=>{ cancelAnimationFrame(raf); el.removeEventListener('ended', done); el.removeEventListener('error', done); };
    el.addEventListener('ended', done); el.addEventListener('error', done);
    el.play().then(()=>{ raf = requestAnimationFrame(tick); }).catch(()=>{ cleanup(); resolve(false); });
  });
}
export const playWord = (reciter, key, n, rate=1, onWord) => playAyah(reciter, key, { rate, from:n, to:n, onWord });

export function playBlob(blob){
  const my = ++token; el.pause(); el.src = URL.createObjectURL(blob); el.playbackRate = 1;
  return new Promise(r=>{ el.onended = ()=>r(my===token); el.play().catch(()=>r(false)); });
}

// التسجيل من الميكروفون. التسجيل يبقى على الجهاز ولا يُرفع لأي مكان.
export async function startRecording(){
  const stream = await navigator.mediaDevices.getUserMedia({ audio:true });
  const type = ['audio/mp4','audio/webm;codecs=opus','audio/webm'].find(t=>window.MediaRecorder && MediaRecorder.isTypeSupported(t)) || '';
  const rec = new MediaRecorder(stream, type ? { mimeType:type } : undefined); const parts = [];
  rec.ondataavailable = e => e.data.size && parts.push(e.data); rec.start();
  return { stop: () => new Promise(r=>{ rec.onstop = ()=>{ stream.getTracks().forEach(t=>t.stop()); r(new Blob(parts, { type: rec.mimeType || 'audio/webm' })); }; rec.stop(); }) };
}

// تنزيل صوت آيات مسبقاً للعمل دون إنترنت
export async function preload(reciter, keys, onStep=()=>{}){
  let ok=0; for(const k of keys){ try{ const m = await ayahMeta(reciter,k); await audioSrc(m.url); ok++; }catch(e){} onStep(ok, keys.length); } return ok;
}
