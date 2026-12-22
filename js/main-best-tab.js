/* PHOTO 서브페이지에 BEST 탭 추가 (js/main-best-tab.js) */
(function(){
  if(typeof renderAll!=='function'||typeof openAllView!=='function'||typeof isBest!=='function')return;
  let bestMode=false;
  const _ra=renderAll,_oa=openAllView,_ot=openThemeView;
  openAllView=function(y,m){bestMode=false;return _oa(y,m)};
  openThemeView=function(n){bestMode=false;return _ot(n)};
  renderAll=function(){
    _ra();
    if(themeMode)return;
    tabs.insertAdjacentHTML('afterbegin','<button class="tab'+(bestMode?' on':'')+'" data-y="'+esc(sel)+'" data-best="1">BEST</button>');
    if(!bestMode)return;
    tabs.querySelectorAll('.tab:not([data-best])').forEach(t=>t.classList.remove('on'));
    devsEl.innerHTML='';
    const list=years.flatMap(y=>PHOTOS[y]||[]).filter(isBest).sort((a,b)=>(a.dt||a.date).localeCompare(b.dt||b.date));
    curList=list;layoutGrid(list);
    grid.onclick=e=>{const sb=e.target.closest('.sb');if(sb){toggleBest(sb,list);return}const xb=e.target.closest('.xb');if(xb){togglePick(xb,list);return}const nb=e.target.closest('.mnav button');if(nb){gotoMonth(all_,grid,+nb.dataset.m,true);return}const f=e.target.closest('figure');if(f)openLB(list,+f.dataset.i,f.querySelector('img'))};
    all_.scrollTop=0;
  };
  tabs.addEventListener('click',e=>{const b=e.target.closest('.tab');if(b)bestMode=!!b.dataset.best},true);
})();
