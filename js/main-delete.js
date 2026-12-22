/* main-delete.js : 상세보기에서 사진/영상 삭제 (add_lb_delete.py) */
(function(){
  if(typeof lb==='undefined'||typeof ctx==='undefined')return;
  const API='http://127.0.0.1:8001/api/delete/';
  const b=document.createElement('button');b.className='lbd';b.type='button';b.setAttribute('aria-label','삭제');b.title='삭제';
  b.innerHTML='<svg viewBox="0 0 24 24" width="17" height="17" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><path d="M4 7h16M10 11v6M14 11v6M6 7l1 13h10l1-13M9 7V4h6v3"/></svg>';
  lb.appendChild(b);
  const say=m=>{try{if(typeof toast==='function')toast(m);else alert(m)}catch(e){alert(m)}};
  const rm=(a,p)=>{if(!a)return;const i=a.findIndex(x=>x&&x.path===p);if(i>=0)a.splice(i,1)};
  let busy=false;
  b.onclick=async e=>{
    e.stopPropagation();if(busy)return;
    const it=ctx[idx];if(!it||!it.path){say('샘플 이미지는 삭제할 수 없습니다');return}
    if(!confirm((it.video?'이 영상을':'이 사진을')+' 삭제할까요?\n\n'+(it.name||it.path)+'\n\n파일은 _trash 폴더로 옮겨지고, 갤러리에서는 사라집니다.'))return;
    busy=true;
    try{
      const r=await fetch(API,{method:'POST',headers:{'Content-Type':'text/plain'},body:JSON.stringify({path:it.path,video:!!it.video})});
      const j=await r.json().catch(()=>({}));
      if(!r.ok||!j.ok){say(r.status===404?'DB 에서 찾지 못했습니다 (이미 삭제됐거나 미등록)':'삭제하지 못했습니다');busy=false;return}
    }catch(err){say('관리자 서버(8001)에 연결하지 못했습니다. 서버시작.bat 을 실행하세요');busy=false;return}
    /* 화면에서도 바로 제거 */
    const p=it.path;
    try{killGhost()}catch(e){}
    document.querySelectorAll('body>img').forEach(i=>{if(i.style.zIndex==='120')i.remove()});   /* 확대 효과용 임시 이미지가 남아 있으면 제거 */
    const at=ctx.findIndex(x=>x&&x.path===p);
    ctx=ctx.filter(x=>!(x&&x.path===p));                       /* 메인의 사진 목록(번호로 연결됨)은 건드리지 않도록 복사본으로 교체 */
    rm(typeof all!=='undefined'?all:null,p);rm(typeof THEMA!=='undefined'?THEMA:null,p);rm(typeof VIDS!=='undefined'?VIDS:null,p);
    try{if(typeof bestSet!=='undefined')bestSet.delete(p)}catch(e){}
    try{if(window.mfDeleted)window.mfDeleted(p)}catch(e){}
    try{if(typeof all_!=='undefined'&&all_.classList.contains('open')&&typeof renderAll==='function')renderAll();
        if(typeof vidEl!=='undefined'&&vidEl.classList.contains('open')&&typeof renderVid==='function')renderVid()}catch(e){}
    if(!ctx.length){closeLB()}
    else{idx=Math.min(at<0?idx:at,ctx.length-1);showLB(0)}
    say('삭제했습니다 (_trash 폴더로 이동)');
    busy=false;
  };
})();
