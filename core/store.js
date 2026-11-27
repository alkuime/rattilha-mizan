// نواة رتّلها 1.0.0 — حفظ على الجهاز ببادئة التطبيق حتى لا تتصادم التطبيقات على نطاق github.io واحد
export function makeStore(prefix){
  const k = n => prefix + n;
  return {
    get(n, fallback){ try{ const v = localStorage.getItem(k(n)); return v === null ? fallback : JSON.parse(v); }catch(e){ return fallback; } },
    set(n, v){ try{ localStorage.setItem(k(n), JSON.stringify(v)); }catch(e){} },
    remove(n){ try{ localStorage.removeItem(k(n)); }catch(e){} },
    exportAll(){ const o = {}; try{ for(let i=0;i<localStorage.length;i++){ const key = localStorage.key(i); if(key.startsWith(prefix)) o[key] = localStorage.getItem(key); } }catch(e){} return { app: prefix, savedAt: new Date().toISOString(), data: o }; },
    importAll(obj){ if(!obj || obj.app !== prefix || !obj.data) return false; for(const [key,v] of Object.entries(obj.data)){ if(key.startsWith(prefix)) try{ localStorage.setItem(key, v); }catch(e){} } return true; }
  };
}
