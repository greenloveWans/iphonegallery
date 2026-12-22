/* total.js : PHOTO 전체보기, 월별 구역과 4열 배치, VIDEO 모아보기, THEMA 메뉴와 테마별 보기 */
/* 전체보기 + 연도 선택 */
const all_=$('#all'),tabs=$('#tabs'),grid=$('#grid');
let sel=null,dsel='ALL',curList=[],themeMode=false;
const MN=['JANUARY','FEBRUARY','MARCH','APRIL','MAY','JUNE','JULY','AUGUST','SEPTEMBER','OCTOBER','NOVEMBER','DECEMBER'];
const mOf=p=>parseInt(p.date.slice(5,7),10);
/* 위치 조회·표시 코드(SHOW_LOC, hasGeo, locIO 등)는 hero.js 맨 위에 있음 */
/* 순차 등장: 화면에 들어오는 썸네일을 읽는 순서대로 차례차례 나타냄 */
const revIO=new IntersectionObserver(es=>{
  es.filter(e=>e.isIntersecting).sort((a,b)=>a.boundingClientRect.top-b.boundingClientRect.top||a.boundingClientRect.left-b.boundingClientRect.left)
    .forEach((e,i)=>{e.target.style.transitionDelay=Math.min(i*45,360)+'ms';e.target.classList.add('in');revIO.unobserve(e.target)});
},{rootMargin:'0px 0px -40px 0px',threshold:.05});
function reveal(root,instant){root.querySelectorAll('figure').forEach(f=>{f.classList.add('rv2');if(instant)f.classList.add('in');else revIO.observe(f)});root.querySelectorAll('.loc').forEach(el=>locIO.observe(el))}
/* 월별 구역 + 4열 배치 (사진 전체보기 / 영상 모아보기 공통) */
function addSec(box,instant){
  const [,fn]=box._pend.shift();
  box.insertAdjacentHTML('beforeend',fn());
  reveal(box.lastElementChild,instant);
}
function flushUntil(box,m){while(box._pend&&box._pend.length&&box._pend[0][0]<=m)addSec(box,false)}
function layoutMonths(box,scr,list,ar,cell,instant){
  const cs=getComputedStyle(box);
  const W=(box.clientWidth-parseFloat(cs.paddingLeft)-parseFloat(cs.paddingRight))||innerWidth-32;
  const small=innerWidth<700;
  const N=small?2:(W>=1000?4:3);
  const G=small?16:Math.round(Math.min(74,Math.max(32,W*.043)));
  const cw=(W-G*(N-1))/N;
  const by={};
  list.forEach((p,i)=>{(by[mOf(p)]=by[mOf(p)]||[]).push([p,i])});
  const ms=Object.keys(by).map(Number).sort((a,b)=>a-b);
  const nav=m=>'<nav class="mnav">'+ms.map(k=>`<button data-m="${k}" class="${k===m?'on':''}">${k}월</button>`).join('<i>/</i>')+'</nav>';
  const sec=m=>{
    const cols=Array.from({length:N},()=>({h:0,html:''}));
    by[m].forEach(([p,i])=>{
      let c=cols[0];for(const k of cols)if(k.h<c.h-.5)c=k;
      c.h+=cw/ar(p)+(small?76:111)+(SHOW_LOC&&hasGeo(p)?18:0);
      c.html+=cell(p,i);
    });
    return `<section class="mon" data-m="${m}"><h2>${m}월<span>${MN[m-1]}</span>${nav(m)}</h2><div class="mrow" style="gap:${G}px">`+cols.map(c=>`<div class="mcol">${c.html}</div>`).join('')+'</div></section>';
  };
  /* 처음에는 앞쪽 월만 그려 바로 보여주고, 나머지 월은 빈 시간에 하나씩 이어서 그림 */
  let k=0,cnt=0;
  while(k<ms.length&&(k===0||cnt<40)){cnt+=by[ms[k]].length;k++}
  box.innerHTML=ms.slice(0,k).map(sec).join('');
  const tok=(box._tok=(box._tok||0)+1);
  box._pend=ms.slice(k).map(m=>[m,()=>sec(m)]);
  const pump=()=>{
    if(box._tok!==tok||!box._pend.length)return;
    addSec(box,instant);
    (window.requestIdleCallback||setTimeout)(pump,{timeout:250});
  };
  if(box._pend.length)(window.requestIdleCallback||setTimeout)(pump,{timeout:250});
  reveal(box,instant);
  scr.style.setProperty('--hh',scr.querySelector('.allhead').offsetHeight+'px');
  updateCur(scr,box);
}
/* 월 이동 메뉴는 화면 맨 위에 붙어 있는(현재) 월 제목에서만, 스크롤이 멈춘 뒤 0.2초 후에 보이게 */
function updateCur(scr,box){
  const hh=scr.querySelector('.allhead').offsetHeight,secs=[...box.querySelectorAll('.mon')];
  let cur=secs[0];
  for(const sc of secs){if(sc.getBoundingClientRect().top<=hh+2)cur=sc;else break}
  secs.forEach(sc=>sc.classList.toggle('cur',sc===cur));
}
function bindScroll(scr,box){
  let raf=0,st;
  scr.addEventListener('scroll',()=>{
    if(!raf)raf=requestAnimationFrame(()=>{raf=0;updateCur(scr,box)});
    scr.classList.add('scrolling');clearTimeout(st);st=setTimeout(()=>scr.classList.remove('scrolling'),200);
  },{passive:true});
}
function gotoMonth(scr,box,m,smooth){
  if(m)flushUntil(box,m);
  const t=m?box.querySelector('.mon[data-m="'+m+'"]'):null;
  const top=t?t.offsetTop-scr.querySelector('.allhead').offsetHeight:0;
  const far=Math.abs(top-scr.scrollTop)>scr.clientHeight*1.5;
  scr.scrollTo({top,behavior:(smooth&&!far)?'smooth':'auto'});
  updateCur(scr,box);
}
bindScroll(all_,grid);

/* ---- 사진 전체보기 ---- */
const photoAr=p=>p.w&&p.h?p.w/p.h:(p.port?.8:1.5);
const photoCell=(p,i)=>`<figure data-i="${i}"><div class="th"><img src="${p.th}" alt="${p.date}" loading="lazy" style="aspect-ratio:${photoAr(p).toFixed(4)}"><button class="sb ${isBest(p)?'on':''}" aria-label="best"></button><button class="xb ${picked.has(p.path)?'on':''}" aria-label="select"></button></div><div class="cap">${p.date}${p.dev?' · '+esc(p.dev):''}</div>${SHOW_LOC&&hasGeo(p)?`<div class="loc" data-la="${p.la}" data-lo="${p.lo}"></div>`:''}</figure>`;
const layoutGrid=(list,instant)=>layoutMonths(grid,all_,list,photoAr,photoCell,instant);
const devsEl=document.getElementById('devs');
function renderAll(){
  const names=themeMode?themeNames:years;
  if(!names.includes(sel))sel=names[0];
  const ofYear=(themeMode?THEMES[sel]:PHOTOS[sel])||[];
  const devs=themeMode?[]:[...new Set(ofYear.map(p=>p.dev).filter(Boolean))].sort();
  if(dsel!=='ALL'&&!devs.includes(dsel))dsel='ALL';
  tabs.innerHTML=names.map(y=>`<button class="tab ${y===sel?'on':''}" data-y="${esc(y)}">${esc(y)}</button>`).join('');
  devsEl.innerHTML=devs.length?['ALL',...devs].map(d=>`<button class="tab ${d===dsel?'on':''}" data-d="${esc(d)}">${esc(d)}</button>`).join(''):'';
  const list=ofYear.filter(p=>dsel==='ALL'||p.dev===dsel).sort((a,b)=>(a.dt||a.date).localeCompare(b.dt||b.date));
  curList=list;layoutGrid(list);
  grid.onclick=e=>{const sb=e.target.closest('.sb');if(sb){toggleBest(sb,list);return}const xb=e.target.closest('.xb');if(xb){togglePick(xb,list);return}const nb=e.target.closest('.mnav button');if(nb){gotoMonth(all_,grid,+nb.dataset.m,true);return}const f=e.target.closest('figure');if(f)openLB(list,+f.dataset.i,f.querySelector('img'))};
  all_.scrollTop=0;
}
tabs.onclick=e=>{const b=e.target.closest('.tab');if(b){sel=b.dataset.y;renderAll()}};
devsEl.onclick=e=>{const b=e.target.closest('.tab');if(b){dsel=b.dataset.d;renderAll()}};
function closeAll(){all_.classList.remove('open');document.body.style.overflow='';endAdmin()}
function openAllView(y,m){
  themeMode=false;all_.classList.remove('tm');
  if(y){sel=String(y);dsel='ALL'}
  all_.classList.add('open');document.body.style.overflow='hidden';renderAll();
  gotoMonth(all_,grid,m||0,false);
}
function openThemeView(n){
  themeMode=true;all_.classList.add('tm');sel=n;dsel='ALL';
  all_.classList.add('open');document.body.style.overflow='hidden';renderAll();gotoMonth(all_,grid,0,false);
}
/* PHOTO 하위 메뉴(연도) */
$('#photoList').innerHTML=years.map((y,i)=>`<button class="ti" style="--i:${i}" data-y="${esc(y)}">${esc(y)}</button>`).join('');
$('#openAll').onclick=e=>{
  const t=e.target.closest('.ti');
  if(t){openAllView(t.dataset.y);return}
  if(matchMedia('(hover:none)').matches&&years.length>1){$('#openAll').classList.toggle('open');return}
  openAllView();
};
$('#closeAll').onclick=closeAll;

/* ---- 영상 모아보기 (사진 전체보기와 같은 구성) ---- */
const VIDS=(window.VIDEOS||[]).map(g=>({video:true,w:g.w,h:g.h,path:g.f,tpath:g.t,th:g.t?encodeURI(g.t):null,month:parseInt(g.d.slice(5,7),10),year:g.y,dev:g.v,date:g.d,dt:g.dt,name:g.n,sz:g.s,src:encodeURI(g.f)}));
const vidEl=$('#vid'),vtabs=$('#vtabs'),vdevs=$('#vdevs'),vgrid=$('#vgrid');
let vy=null,vds='ALL',vcur=[];
const vio=new IntersectionObserver(es=>es.forEach(e=>{if(e.isIntersecting){const v=e.target;v.addEventListener('loadedmetadata',()=>{if(v.videoWidth)v.parentElement.style.aspectRatio=v.videoWidth+'/'+v.videoHeight},{once:true});v.src=v.dataset.src+'#t=0.1';v.load();vio.unobserve(v)}}),{rootMargin:'300px'});
function vthFail(img){
  const v=document.createElement('video');
  v.muted=true;v.setAttribute('playsinline','');v.preload='metadata';v.dataset.src=img.dataset.src;
  img.replaceWith(v);vio.observe(v);
}
const vidAr=v=>v.w&&v.h?v.w/v.h:16/9;
const vcell=(v,i)=>`<figure data-i="${i}"><div class="vt" style="aspect-ratio:${vidAr(v).toFixed(4)}">${v.th?`<img src="${v.th}" alt="" loading="lazy" decoding="async" data-src="${v.src}" onerror="vthFail(this)">`:`<video muted playsinline preload="metadata" data-src="${v.src}"></video>`}<i></i><button class="xb ${picked.has(v.path)?'on':''}" aria-label="select"></button></div><div class="cap">${v.date}${v.dev?' · '+esc(v.dev):''}</div></figure>`;
const layoutVid=(list,instant)=>layoutMonths(vgrid,vidEl,list,vidAr,vcell,instant);
function renderVid(){
  const yrs=[...new Set(VIDS.map(v=>String(v.year)))].sort((a,b)=>b-a);
  if(!yrs.includes(vy))vy=yrs[0];
  const ofYear=VIDS.filter(v=>String(v.year)===vy);
  const devs=[...new Set(ofYear.map(v=>v.dev).filter(Boolean))].sort();
  if(vds!=='ALL'&&!devs.includes(vds))vds='ALL';
  vtabs.innerHTML=yrs.map(y=>`<button class="tab ${y===vy?'on':''}" data-y="${y}">${y}</button>`).join('');
  vdevs.innerHTML=devs.length?['ALL',...devs].map(d=>`<button class="tab ${d===vds?'on':''}" data-d="${esc(d)}">${esc(d)}</button>`).join(''):'';
  const list=ofYear.filter(v=>vds==='ALL'||v.dev===vds).sort((a,b)=>a.dt.localeCompare(b.dt));
  vcur=list;layoutVid(list);
  vgrid.querySelectorAll('video').forEach(v=>vio.observe(v));
  vgrid.onclick=e=>{const xb=e.target.closest('.xb');if(xb){togglePick(xb,list);return}const nb=e.target.closest('.mnav button');if(nb){gotoMonth(vidEl,vgrid,+nb.dataset.m,true);return}const f=e.target.closest('figure');if(f)openLB(list,+f.dataset.i,f.querySelector('img'))};
  vidEl.scrollTop=0;
}
vtabs.onclick=e=>{const b=e.target.closest('.tab');if(b){vy=b.dataset.y;renderVid()}};
vdevs.onclick=e=>{const b=e.target.closest('.tab');if(b){vds=b.dataset.d;renderVid()}};
bindScroll(vidEl,vgrid);
let rt;addEventListener('resize',()=>{clearTimeout(rt);rt=setTimeout(()=>{if(all_.classList.contains('open'))layoutGrid(curList,true);if(vidEl.classList.contains('open')){layoutVid(vcur,true);vgrid.querySelectorAll('video').forEach(v=>vio.observe(v))}},150)});
function closeVid(){vidEl.classList.remove('open');document.body.style.overflow='';endAdmin()}
if(VIDS.length)$('#openVid').hidden=false;
/* VIDEO 하위 메뉴(연도) */
const openVidView=y=>{if(y){vy=String(y);vds='ALL'}vidEl.classList.add('open');document.body.style.overflow='hidden';renderVid()};
const vidYears=[...new Set(VIDS.map(v=>String(v.year)))].sort((a,b)=>b-a);
$('#vidList').innerHTML=vidYears.map((y,i)=>`<button class="ti" style="--i:${i}" data-y="${esc(y)}">${esc(y)}</button>`).join('');
$('#openVid').onclick=e=>{
  const t=e.target.closest('.ti');
  if(t){openVidView(t.dataset.y);return}
  if(matchMedia('(hover:none)').matches&&vidYears.length>1){$('#openVid').classList.toggle('open');return}
  openVidView();
};
$('#closeVid').onclick=closeVid;

/* ---- THEMA 메뉴 (내용은 추후 연결) ---- */
const themaList=$('#themaList');
themaList.innerHTML=themeNames.map((n,i)=>`<button class="ti" style="--i:${i}" data-n="${esc(n)}">${esc(n)}</button>`).join('');
$('#openThema').onclick=e=>{
  const t=e.target.closest('.ti');
  if(t){openThemeView(t.dataset.n);return}
  if(matchMedia('(hover:none)').matches&&themeNames.length){$('#openThema').classList.toggle('open');return}
  if(themeNames.length)openThemeView(themeNames[0]);
  else toast('thema 폴더 안에 테마별 폴더를 만들고 사진을 넣은 뒤 update_gallery.bat 을 실행해 주세요');
};
