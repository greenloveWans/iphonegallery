/* lightbox.js : 크게보기(라이트박스), 100% 확대, 좌우 넘김 효과, 상세 정보 패널, 크게보기의 베스트 별 */
/* 라이트박스 */
let ctx=[],idx=0;const lb=$('#lb');
/* 눌린 썸네일 자리에서 사진이 그대로 커지는 효과 (add_lb_grow.py) : 썸네일 복제본(ghost)이 먼저 뜨고, 큰 사진이 준비되면 그 위치로 커진 뒤 바꿔치기 */
let growGhost=null,growRect=null,growSrc=null,growList=null,growIdx=0,srcTimer=0;
function showSrc(fade){
  clearTimeout(srcTimer);window.LB_HOLD=false;const s=growSrc;growSrc=null;if(!s)return;  /* 롤링 재개 */
  if(fade){s.style.transition='none';s.style.opacity='0';s.style.visibility='';void s.offsetWidth;
    s.style.transition='opacity .8s ease';s.style.opacity='1';
    setTimeout(()=>{s.style.transition='';s.style.opacity=''},860)}
  else s.style.visibility='';
}
function killGhost(){if(growGhost){const g=growGhost;growGhost=null;g.remove()}growRect=null}
function openLB(list,i,from){
  ctx=list;idx=i;killGhost();showSrc();
  try{
    if(from&&from.tagName==='IMG'&&!(list[i]&&list[i].video)&&!matchMedia('(prefers-reduced-motion:reduce)').matches){  /* growVideoSafe: 영상은 제외 */
      const r=from.getBoundingClientRect(),src=from.currentSrc||from.src;
      if(r.width>0&&r.height>0&&src){
        const g=document.createElement('img');g.src=src;g.draggable=false;
        g.style.cssText='position:fixed;margin:0;object-fit:cover;pointer-events:none;z-index:120;left:'+r.left+'px;top:'+r.top+'px;width:'+r.width+'px;height:'+r.height+'px';
        document.body.appendChild(g);growGhost=g;growRect=r;growSrc=from;growList=list;growIdx=i;window.LB_HOLD=true;from.style.visibility='hidden'; /* 열려 있는 동안 원본 썸네일은 숨김 */
      }
    }
  }catch(e){killGhost()}
  lb.classList.add('open');showLB(0)
}
function growImg(el){
  const g=growGhost,a=growRect;
  if(!g||!a)return false;
  const b=el.getBoundingClientRect();
  if(!b.width||!b.height){killGhost();return false}
  const fin=()=>{if(growGhost!==g)return;el.style.opacity='';requestAnimationFrame(()=>{if(growGhost===g)killGhost()})};
  const an=g.animate([{left:a.left+'px',top:a.top+'px',width:a.width+'px',height:a.height+'px'},{left:b.left+'px',top:b.top+'px',width:b.width+'px',height:b.height+'px'}],{duration:720,easing:'cubic-bezier(.2,.7,.2,1)',fill:'forwards'});
  an.onfinish=fin;
  return true;
}
const esc=v=>String(v).replace(/[&<>"]/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;'}[c]));
function stopVid(){const v=lb.querySelector('.pic video');v.pause();v.removeAttribute('src');v.load()}
function closeLB(){if(growGhost){const g=growGhost;growGhost=null;g.style.transition='opacity .3s';g.style.opacity='0';setTimeout(()=>g.remove(),320)}growRect=null;clearTimeout(srcTimer);srcTimer=setTimeout(()=>showSrc(true),180);lb.classList.remove('open');stopVid();setTimeout(()=>{if(!lb.classList.contains('open')){pic.classList.remove('zoom');lb.classList.remove('zoomed')}},380);
  if(dirty&&!all_.classList.contains('open')&&!vidEl.classList.contains('open'))setTimeout(()=>location.reload(),450)}
/* 사진 클릭 → 100% 원본 크기로 보기(드래그로 이동), 다시 클릭하면 화면에 맞춤 */
const pic=lb.querySelector('.pic'),lim=pic.querySelector('img');
let pd=null,pmoved=0;
pic.addEventListener('pointerdown',e=>{pmoved=0;if(e.button!==0||!pic.classList.contains('zoom'))return;pd={x:e.clientX,y:e.clientY,sl:pic.scrollLeft,st:pic.scrollTop};pic.classList.add('pan')});
addEventListener('pointermove',e=>{if(!pd)return;const dx=e.clientX-pd.x,dy=e.clientY-pd.y;pmoved=Math.max(pmoved,Math.abs(dx),Math.abs(dy));pic.scrollLeft=pd.sl-dx;pic.scrollTop=pd.st-dy});
const endPan=()=>{pd=null;pic.classList.remove('pan')};
addEventListener('pointerup',endPan);addEventListener('pointercancel',endPan);
lim.addEventListener('click',e=>{
  if(pmoved>5)return;
  if(pic.classList.contains('zoom')){pic.classList.remove('zoom');lb.classList.remove('zoomed');return}
  const r=lim.getBoundingClientRect(),rx=(e.clientX-r.left)/r.width,ry=(e.clientY-r.top)/r.height;
  pic.classList.add('zoom');lb.classList.add('zoomed');
  pic.scrollLeft=rx*lim.naturalWidth-pic.clientWidth/2;
  pic.scrollTop=ry*lim.naturalHeight-pic.clientHeight/2;
});
const VROWS=p=>[['촬영 일시',p.dt||p.date],['길이','<span id="vdur">-</span>',1],['해상도','<span id="vres">-</span>',1],['파일명',p.name],['용량',p.sz]].filter(x=>x[1]);
let infoOpen=false;
const MT={1:'평균 측광',2:'중앙 중점 측광',3:'스팟 측광',4:'멀티 스팟',5:'매트릭스 측광',6:'부분 측광'};
const EP={1:'수동',2:'프로그램 AE',3:'조리개 우선',4:'셔터 우선',5:'크리에이티브',6:'액션',7:'인물',8:'풍경'};
const geo={};
function place(p){
  const key=p.la+','+p.lo,q=()=>lb.querySelector('.addr');
  if(geo[key]!==undefined){if(q())q().textContent=geo[key];return}
  fetch('https://nominatim.openstreetmap.org/reverse?format=jsonv2&zoom=17&accept-language=ko&lat='+p.la+'&lon='+p.lo)
    .then(r=>r.json()).then(j=>{
      const a=j.address||{};
      const t=[...new Set([a.state||a.province,a.city||a.county,a.borough||a.city_district,a.suburb||a.village||a.town,a.road].filter(Boolean))].join(' ')||j.display_name||'';
      geo[key]=t;if(ctx[idx]===p&&q())q().textContent=t;
    }).catch(()=>{geo[key]='';if(ctx[idx]===p&&q())q().textContent=''});
}
function renderLB(p){
  pic.classList.remove('zoom');lb.classList.remove('zoomed');
  const im=lb.querySelector('.pic img'),vd=lb.querySelector('.pic video');
  if(p.video){
    im.style.display='none';vd.style.display='';
    vd.onloadedmetadata=()=>{const d=document.getElementById('vdur'),r=document.getElementById('vres');if(d){const t=Math.round(vd.duration);d.textContent=Math.floor(t/60)+':'+String(t%60).padStart(2,'0')}if(r)r.textContent=vd.videoWidth+' × '+vd.videoHeight+' px'};
    vd.style.opacity='';vd.src=p.src;vd.play().catch(()=>{});
  }else{stopVid();vd.style.display='none';im.style.display='';im.style.opacity=0;im.src=p.src}
  lb.querySelector('.t').textContent=(idx+1)+' / '+ctx.length;
  const sub=p.video?'VIDEO':(p.cam||p.dev);
  const time=p.dt&&p.dt.length>10?p.dt.slice(11):'';
  const hasLoc=p.la!=null&&p.lo!=null&&!isNaN(p.la)&&!isNaN(p.lo);
  const loc=hasLoc?`<span class="addr">주소 확인 중…</span><br>${Math.abs(p.la).toFixed(5)}°${p.la>=0?'N':'S'} ${Math.abs(p.lo).toFixed(5)}°${p.lo>=0?'E':'W'} · <a href="https://www.google.com/maps?q=${p.la},${p.lo}" target="_blank" rel="noopener">지도</a>`:'<span class="dim">위치 정보 없음</span>';
  const EXTRA=new Set(['렌즈','조리개','셔터스피드','ISO','초점거리','노출 보정','노출 모드','측광','화이트밸런스']);
  const rows=p.video?VROWS(p):[['촬영 위치',loc,1],['촬영 시각',time],['렌즈',p.lens],['조리개',p.ap],['셔터스피드',p.ss],['ISO',p.iso],['초점거리',p.fl&&(p.fl+(p.f35?' (35mm 환산 '+p.f35+'mm)':''))],['노출 보정',p.ev],['노출 모드',EP[p.ep]],['측광',MT[p.mt]],['화이트밸런스',p.wb==null?null:(p.wb?'수동':'자동')],['파일명',p.name],['크기',p.w&&p.h?p.w+' × '+p.h+' px':null],['용량',p.sz]].filter(x=>x[1]);
  const hasExtra=rows.some(x=>EXTRA.has(x[0]));
  lb.querySelector('.info').innerHTML=`<div><h3>${esc(p.date)}</h3>${sub?`<div class="cam">${esc(sub)}</div>`:''}</div><div class="ib${infoOpen&&hasExtra?' open':''}">${hasExtra?'<button class="mbtn" aria-label="more"></button>':''}<dl>${rows.map(x=>{const c=EXTRA.has(x[0])?' class="ex"':'';return `<dt${c}>${x[0]}</dt><dd${c}>${x[2]?x[1]:esc(x[1])}</dd>`}).join('')}</dl></div>`;
  lb.querySelector('.info').style.opacity=0;
  if(hasLoc)place(p);
  updLbStar();
  return p.video?vd:im;
}
/* 상세 정보 글씨: 날짜 → 기종 → 항목들이 위에서 아래로 시간차를 두고 떠오름 */
function infoGroups(info){
  const groups=[],h=info.querySelector('h3'),c=info.querySelector('.cam'),ch=[...info.querySelectorAll('dl > *')].filter(el=>el.offsetParent!==null);
  if(h)groups.push([h]);if(c)groups.push([c]);
  for(let i=0;i<ch.length;i+=2)groups.push(ch.slice(i,i+2));
  return groups;
}
/* 사진이 넘어갈 때 기존 글씨도 위로 살짝 올라가며 부드럽게 사라짐 */
function hideInfo(info){
  infoGroups(info).forEach((g,i)=>g.forEach(el=>el.animate([{opacity:1,transform:'none'},{opacity:0,transform:'translateY(-10px)'}],{duration:180,delay:Math.min(i*12,60),easing:'ease-in',fill:'forwards'})));
}
function revealInfo(info,x=0){
  infoGroups(info).forEach((g,i)=>g.forEach(el=>el.animate([{opacity:0,transform:'translateY(14px)'},{opacity:1,transform:'none'}],{duration:700,delay:Math.min(200+i*70,1400)+x,easing:'cubic-bezier(.2,.7,.2,1)',fill:'backwards'})));
}
/* 큰 이미지 전환: 열릴 때는 페이드 인, 좌우로 넘길 때는 페이지가 넘어가듯 옆으로 밀리며 교체 */
let navTok=0;
function showLB(dir){
  const p=ctx[idx],im=lb.querySelector('.pic img'),vd=lb.querySelector('.pic video'),info=lb.querySelector('.info');
  const tok=++navTok,cur=vd.style.display==='none'?im:vd;
  lbs.style.opacity=0;
  const enter=(el,d)=>{
    const kf=d?[{opacity:0,transform:`translateX(${d*90}px)`},{opacity:1,transform:'none'}]:[{opacity:0,transform:'scale(.97)'},{opacity:1,transform:'none'}];
    const go=()=>{if(tok!==navTok)return;const grew=(!d&&el===im)&&growImg(el);if(!grew){killGhost();el.style.opacity='';el.animate(kf,{duration:d?420:500,easing:'cubic-bezier(.2,.7,.2,1)'})}syncPhotoW();info.style.opacity='';revealInfo(info,grew?420:0);setTimeout(()=>{if(tok===navTok){posLbStar();lbs.style.opacity=''}},d?380:(grew?700:300))};
    if(el===im&&im.decode)im.decode().then(go,go);else go();
  };
  if(dir){
    cur.getAnimations().forEach(a=>a.cancel());
    hideInfo(info);
    const out=cur.animate([{opacity:1,transform:'none'},{opacity:0,transform:`translateX(${-dir*90}px)`}],{duration:240,easing:'ease-in',fill:'forwards'});
    out.finished.then(()=>{if(tok!==navTok)return;out.cancel();enter(renderLB(p),dir)}).catch(()=>{});
  }else enter(renderLB(p),0);
}
const step=d=>{idx=(idx+d+ctx.length)%ctx.length;showLB(d>0?1:-1)};
lb.querySelector('.x').onclick=()=>closeLB();
lb.querySelector('.pv').onclick=e=>{e.stopPropagation();step(-1)};
lb.querySelector('.nx').onclick=e=>{e.stopPropagation();step(1)};
lb.onclick=e=>{if(pmoved>5)return;const c=e.target.classList;if(e.target===lb||c.contains('stage')||c.contains('grp')||c.contains('pic'))closeLB()};
addEventListener('keydown',e=>{
  if(lb.classList.contains('open')){if(e.key==='Escape')closeLB();if(e.key==='ArrowLeft')step(-1);if(e.key==='ArrowRight')step(1)}
  else if(e.key==='Escape'){closeAll();closeVid()}
});

/* 크게보기의 별 버튼 */
const lbs=lb.querySelector('.lbs');
lb.querySelector('.info').addEventListener('click',e=>{
  const b=e.target.closest('.mbtn');if(!b)return;
  const ib=b.closest('.ib');infoOpen=!ib.classList.contains('open');ib.classList.toggle('open',infoOpen);
  if(infoOpen)ib.querySelectorAll('dl > .ex').forEach((el,i)=>el.animate([{opacity:0,transform:'translateY(8px)'},{opacity:1,transform:'none'}],{duration:450,delay:Math.floor(i/2)*45,easing:'cubic-bezier(.2,.7,.2,1)',fill:'backwards'}));
});
function updLbStar(){const it=ctx[idx];lbs.style.display=(!it||it.video)?'none':'';lbs.classList.toggle('on',!!it&&isBest(it))}
function syncPhotoW(){
  const im=lb.querySelector('.pic img'),vd=lb.querySelector('.pic video');
  const el=im.style.display==='none'?vd:im;
  const w=el.getBoundingClientRect().width;
  if(w)lb.style.setProperty('--phw',w+'px');
}
function posLbStar(){
  const im=lb.querySelector('.pic img');
  if(im.style.display==='none')return;
  const r=im.getBoundingClientRect();
  if(!r.width)return;
  lbs.style.top=(r.top+8)+'px';lbs.style.left=(r.right-8-28)+'px';
}
addEventListener('resize',()=>{if(lb.classList.contains('open')){syncPhotoW();posLbStar()}});
function syncStars(){grid.querySelectorAll('figure').forEach(f=>{const it=curList[+f.dataset.i],b=f.querySelector('.sb');if(it&&b)b.classList.toggle('on',isBest(it))})}
lbs.addEventListener('click',e=>{e.stopPropagation();if(flipBest(ctx[idx])){updLbStar();syncStars()}});
