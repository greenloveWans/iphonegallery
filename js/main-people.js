/* PHOTO 서브페이지에 PEOPLE 탭 추가 (js/main-people.js) : 인물별 모아보기 / 이름 변경 / 합치기 / 숨기기 / 사진에서 제외 */
(function(){
  if(typeof renderAll!=='function'||typeof openAllView!=='function'||typeof layoutMonths!=='function'||typeof photoCell!=='function')return;
  const API='http://127.0.0.1:8001/api/people/';
  let P=(window.PEOPLE&&window.PEOPLE.people)?window.PEOPLE:{people:[],map:{}};
  let pMode=false,pSel=null,showHidden=false;
  const say=m=>{try{if(typeof toast==='function')toast(m);else alert(m)}catch(e){alert(m)}};
  const nm=p=>p.name||('인물 '+p.id);
  const byId=id=>P.people.find(p=>p.id===id);
  const allPhotos=()=>{const seen=new Set(),out=[];for(const p of all.concat(typeof THEMA!=='undefined'?THEMA:[])){if(!p.path||seen.has(p.path))continue;seen.add(p.path);out.push(p)}return out};
  const _ra=renderAll,_oa=openAllView,_ot=openThemeView;
  openAllView=function(y,m){pMode=false;pSel=null;return _oa(y,m)};
  openThemeView=function(n){pMode=false;pSel=null;return _ot(n)};

  async function post(body){
    try{
      const r=await fetch(API,{method:'POST',headers:{'Content-Type':'text/plain'},body:JSON.stringify(body)});
      const j=await r.json().catch(()=>({}));
      if(!r.ok||!j.ok){say('저장하지 못했습니다');return null}
      P=j.data;window.PEOPLE=P;return j.data;
    }catch(e){say('관리자 서버(8001)에 연결하지 못했습니다. 서버시작.bat 을 실행하세요');return null}
  }

  const card=(p,extra)=>'<button class="pp'+(p.h?' hid':'')+'" data-id="'+p.id+'" type="button"><span class="pf"><img src="'+esc(p.face)+'" alt="" loading="lazy"></span><b>'+esc(nm(p))+'</b><i>'+p.n+'장</i>'+(extra||'')+'</button>';

  function stop(){grid._tok=(grid._tok||0)+1;grid._pend=[]}   /* 연도 사진 배치가 아직 이어서 그려지는 중이면 멈춤 */

  function renderList(){
    stop();
    const vis=P.people.filter(p=>!p.h),hid=P.people.filter(p=>p.h);
    devsEl.innerHTML=hid.length?'<button class="pbtn" data-a="hidden" type="button">'+(showHidden?'숨긴 인물 닫기':'숨긴 인물 '+hid.length+'명')+'</button>':'';
    let h='';
    if(vis.length)h+='<div class="pp-list">'+vis.map(p=>card(p)).join('')+'</div>';
    else h+='<p class="pp-empty">아직 인물이 없습니다.<br>사진등록.bat 또는 얼굴분석.bat 을 실행하면 사진 속 얼굴을 찾아 인물별로 묶어 줍니다.</p>';
    if(showHidden&&hid.length)h+='<div class="pp-sub">숨긴 인물 (누르면 다시 표시)</div><div class="pp-list">'+hid.map(p=>card(p)).join('')+'</div>';
    grid.innerHTML=h;
    grid.onclick=async e=>{
      const c=e.target.closest('.pp');if(!c)return;
      const p=byId(+c.dataset.id);if(!p)return;
      if(p.h){if(await post({action:'hide',id:p.id,hidden:false}))renderAll();return}
      pSel=p.id;renderAll();
    };
    all_.scrollTop=0;
  }

  function personPhotos(id){
    return allPhotos().filter(ph=>(P.map[ph.path]||[]).includes(id)).sort((a,b)=>(a.dt||a.date).localeCompare(b.dt||b.date));
  }
  const xcell=(p,i)=>photoCell(p,i).replace('<div class="th">','<div class="th"><button class="pxx" data-path="'+esc(p.path)+'" type="button" aria-label="이 인물 아님" title="이 사진은 이 인물이 아님 (제외)"></button>');

  function renderPerson(){
    const p=byId(pSel);
    if(!p){pSel=null;renderList();return}
    devsEl.innerHTML='<button class="pbtn" data-a="back" type="button">← PEOPLE</button><span class="pname">'+esc(nm(p))+'</span>'
      +'<button class="pbtn" data-a="rename" type="button">이름 변경</button><button class="pbtn" data-a="merge" type="button">합치기</button><button class="pbtn" data-a="hide" type="button">숨기기</button>';
    const list=personPhotos(p.id);
    curList=list;layoutMonths(grid,all_,list,photoAr,xcell,false);
    grid.onclick=async e=>{
      const xx=e.target.closest('.pxx');
      if(xx){
        e.stopPropagation();
        if(!confirm('이 사진을 "'+nm(p)+'" 에서 뺄까요?\n(다른 사람 얼굴이 잘못 묶인 경우에 사용합니다)'))return;
        if(await post({action:'exclude',path:xx.dataset.path,person:p.id}))renderAll();
        return;
      }
      const sb=e.target.closest('.sb');if(sb){toggleBest(sb,list);return}
      const xb=e.target.closest('.xb');if(xb){togglePick(xb,list);return}
      const nb=e.target.closest('.mnav button');if(nb){gotoMonth(all_,grid,+nb.dataset.m,true);return}
      const f=e.target.closest('figure');if(f)openLB(list,+f.dataset.i,f.querySelector('img'));
    };
    all_.scrollTop=0;
  }

  function mergeDialog(from){
    const others=P.people.filter(p=>!p.h&&p.id!==from.id);
    if(!others.length){say('합칠 다른 인물이 없습니다');return}
    const d=document.createElement('div');d.className='pp-dlg';
    d.innerHTML='<div class="pp-box"><p>"'+esc(nm(from))+'" 을(를) 합칠 인물을 고르세요</p><div class="pp-list">'+others.map(p=>card(p)).join('')+'</div><button class="pbtn" type="button" data-a="x">취소</button></div>';
    document.body.appendChild(d);
    const close=()=>{d.remove();removeEventListener('keydown',esc_)};
    const esc_=e=>{if(e.key==='Escape')close()};addEventListener('keydown',esc_);
    d.onclick=async e=>{
      if(e.target===d||e.target.closest('[data-a="x"]')){close();return}
      const c=e.target.closest('.pp');if(!c)return;
      const to=byId(+c.dataset.id);if(!to)return;
      if(!confirm('"'+nm(from)+'" 의 사진을 모두 "'+nm(to)+'" 로 합칠까요?'))return;
      close();
      if(await post({action:'merge',from:from.id,to:to.id})){pSel=to.id;renderAll()}
    };
  }

  devsEl.addEventListener('click',async e=>{
    if(!pMode)return;
    const b=e.target.closest('.pbtn');if(!b)return;
    const a=b.dataset.a,p=byId(pSel);
    if(a==='hidden'){showHidden=!showHidden;renderAll();return}
    if(a==='back'){pSel=null;renderAll();return}
    if(!p)return;
    if(a==='rename'){
      const v=prompt('이름을 입력하세요 (비우면 이름 없음)',p.name||'');
      if(v===null)return;
      if(await post({action:'rename',id:p.id,name:v}))renderAll();
    }else if(a==='merge'){mergeDialog(p)}
    else if(a==='hide'){
      if(!confirm('"'+nm(p)+'" 을(를) 목록에서 숨길까요?\n(PEOPLE 탭 아래의 "숨긴 인물"에서 다시 표시할 수 있습니다)'))return;
      if(await post({action:'hide',id:p.id,hidden:true})){pSel=null;renderAll()}
    }
  });

  renderAll=function(){
    _ra();
    if(themeMode)return;
    const best=tabs.querySelector('[data-best]');
    const html='<button class="tab'+(pMode?' on':'')+'" data-y="'+esc(sel)+'" data-people="1">PEOPLE</button>';
    if(best)best.insertAdjacentHTML('afterend',html);else tabs.insertAdjacentHTML('afterbegin',html);
    if(!pMode)return;
    tabs.querySelectorAll('.tab:not([data-people])').forEach(t=>t.classList.remove('on'));
    if(pSel==null)renderList();else renderPerson();
  };
  /* 메인의 지구본(타입 D) 인물 썸네일을 누르면 PHOTO > PEOPLE 에서 그 인물을 바로 연다 */
  window.__openPerson=id=>{if(!byId(id))return false;_oa();pMode=true;pSel=id;renderAll();return true};
  tabs.addEventListener('click',e=>{const b=e.target.closest('.tab');if(b){pMode=!!b.dataset.people;if(pMode)pSel=null}},true);
})();
