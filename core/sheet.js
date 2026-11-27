// نواة رتّلها 1.0.0 — لوحة سفلية تُغلق بالسحب أو بالخلفية أو بزر الرجوع
export function openSheet(html, { onClose } = {}){
  closeSheet();
  const back = document.createElement('div'); back.className = 'sheet-back'; back.id = 'sheetBack';
  back.innerHTML = `<section class="sheet" role="dialog" aria-modal="true"><div class="grip"></div>${html}</section>`;
  document.body.appendChild(back); requestAnimationFrame(()=>back.classList.add('on'));
  back.addEventListener('click', e=>{ if(e.target===back) closeSheet(); });
  const sh = back.querySelector('.sheet'); let y0=null;
  sh.addEventListener('touchstart', e=>{ if(sh.scrollTop<=0) y0 = e.touches[0].clientY; }, {passive:true});
  sh.addEventListener('touchmove', e=>{ if(y0!==null && e.touches[0].clientY - y0 > 90){ y0=null; closeSheet(); } }, {passive:true});
  back._onClose = onClose; history.pushState({sheet:1}, ''); return sh;
}
export function closeSheet(fromPop){
  const b = document.getElementById('sheetBack'); if(!b) return;
  b.classList.remove('on'); setTimeout(()=>b.remove(), 200); b._onClose && b._onClose();
  if(!fromPop && history.state && history.state.sheet) history.back();
}
addEventListener('popstate', ()=>closeSheet(true));
