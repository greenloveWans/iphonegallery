/* 메인: 전체 사진 중 랜덤 120장을 화면 전체에 흩뿌림 (js/main-field.js) */
(function(){
  if(typeof scGeo!=='function'||typeof openLB!=='function'){console.warn('main-field: add_theme_scatter.py 가 먼저 필요합니다');document.body.classList.add('mf-off');return}
  const C=window.MF_CFG||{};            /* 값은 js/main-config.js 에서 조절 */
  const MF_COUNT=C.count??120,MF_TILT=C.tilt??35,MF_R0=C.pushR0??.3,MF_RK=C.pushRK??1.3,MF_DRIFT=C.drift??26,MF_VREF=C.vref??1500,MF_PUSH=C.push??6000,MF_SWAP=C.swap??9999;
  const heroEl=document.getElementById('hero');
  if(!heroEl){document.body.classList.add('mf-off');return}
  const field=document.createElement('section');field.className='mf';field.id='mf';
  heroEl.parentNode.insertBefore(field,heroEl);
  heroEl.remove();clearInterval(timer);rollsEl.innerHTML='';rows.length=0;       /* 베스트 슬라이드 / 연도 롤링 / THEMA 구역은 메인에서 제거 (BEST 는 PHOTO 서브페이지 탭) */
  document.body.classList.add('mf-on');
  /* 전체 사진(PHOTO + THEMA, 영상 제외)에서 랜덤 */
  const seen=new Set(),pool=[];
  [...all,...THEMA].forEach(p=>{if(p&&p.path&&p.th&&!p.video&&!seen.has(p.path)){seen.add(p.path);pool.push(p)}});
  const list=shuffle(pool).slice(0,MF_COUNT),n=list.length;
  const gone=new Set();   /* 상세보기에서 삭제한 사진 (다시 나타나지 않게) */
  if(!n){document.body.classList.add('mf-off');return}
  const rnd=m=>Math.round((Math.random()*2-1)*m);
  field.innerHTML=list.map((p,i)=>`<div class="mf-c" data-k="${i}" style="--px:0;--py:0;--r:${rnd(MF_TILT)}deg;--hs:${(Math.random()<.5?-1:1)*(MF_DRIFT*(.6+Math.random()*.8))|0}px;animation-delay:${(Math.random()*600)|0}ms"><img src="${p.th}" alt="" decoding="async" draggable="false"><div class="mf-tag"><div class="mf-tl"><b></b><b></b></div></div></div>`).join('');
  const cards=[...field.children];
  window.__mf={field,list,cards,pool,gone,decode:(...a)=>decodeText(...a),get cw(){return cw}};   /* 메인 타입(우주 등)이 사용 */
  const cw=cards[0].offsetWidth,ch=cards[0].offsetHeight||cw*2/3;
  let W=field.clientWidth,H=field.clientHeight;
  /* 격자에 흔들어 배치: 화면 전체를 고르게 덮고, 가장자리까지 채움 */
  const cols=Math.max(1,Math.round(Math.sqrt(n*W/H))),rws=Math.ceil(n/cols);
  const cells=shuffle(Array.from({length:cols*rws},(_,i)=>i)).slice(0,n);
  const clamp01=v=>Math.max(0,Math.min(1,v));
  const bodies=cards.map((el,i)=>{
    const c=cells[i]%cols,r=(cells[i]/cols)|0;
    const u=clamp01((c+.5+(Math.random()-.5)*.9)/cols),v=clamp01((r+.5+(Math.random()-.5)*.9)/rws);
    const px=(cw/2+u*(W-cw))/W*100,py=(ch/2+v*(H-ch))/H*100;
    el.style.setProperty('--px',px.toFixed(3));el.style.setProperty('--py',py.toFixed(3));
    const r0=parseFloat(el.style.getPropertyValue('--r'))||0;
    return{el,k:i,px,py,x:0,y:0,r0,th:r0*Math.PI/180,vx:0,vy:0,om:0,drag:false,mx:0,my:0,lx:0,ly:0,k:1,w:cw,h:ch};
  });
  /* 회전한 사진이 화면 밖으로 삐져나와 있으면, 처음 밀릴 때 벽 보정으로 한 번에 튀므로 미리 안쪽으로 맞춰 둠 */
  function fit(b){
    const co=Math.abs(Math.cos(b.th)),si=Math.abs(Math.sin(b.th)),hw=(b.w*co+b.h*si)/2,hh=(b.w*si+b.h*co)/2;
    let x=b.px/100*W,y=b.py/100*H;
    x=Math.max(hw,Math.min(W-hw,x));y=Math.max(hh,Math.min(H-hh,y));
    b.px=x/W*100;b.py=y/H*100;b.el.style.setProperty('--px',b.px.toFixed(3));b.el.style.setProperty('--py',b.py.toFixed(3));
  }
  bodies.forEach(fit);
  window.__mfGone=path=>{gone.add(path);const i=pool.findIndex(x=>x.path===path);if(i>=0)pool.splice(i,1);bodies.forEach((b,j)=>{if(list[j]&&list[j].path===path)b.el.style.display='none'})};
  const active=new Set();let raf=0,last=0,moved=false,dragB=null;
  let pvx=0,pvy=0,plx=0,ply=0,plt=0,ps=0,zTop=10;
  const cen=b=>({x:b.px/100*W+b.x,y:b.py/100*H+b.y});
  const apply=b=>{const s=b.el.style;s.setProperty('--dx',b.x.toFixed(2)+'px');s.setProperty('--dy',b.y.toFixed(2)+'px');s.setProperty('--ra',(b.th*180/Math.PI-b.r0).toFixed(2)+'deg')};
  function wake(b){if(!active.has(b)){active.add(b);b.el.classList.add('mv')}if(!raf){last=performance.now();raf=requestAnimationFrame(step)}}
  /* 끄는 카드 주변을 미는 힘: 포인터 속도가 빠를수록 범위(R)와 세기가 커진다 */
  function push(d,dt){
    const f=Math.min(1.6,ps/MF_VREF);if(f<.04)return;
    const R=d.w*(MF_R0+MF_RK*f),c0=cen(d),vl=Math.hypot(pvx,pvy)||1,ux=pvx/vl,uy=pvy/vl;
    for(const o of bodies){
      if(o===d)continue;
      const c=cen(o),dx=c.x-c0.x,dy=c.y-c0.y,dist=Math.hypot(dx,dy);
      if(dist>=R)continue;
      const q=1-dist/R,ax=dx/(dist||1),ay=dy/(dist||1);
      let nx=ax*.55+ux*.45,ny=ay*.55+uy*.45;const nl=Math.hypot(nx,ny)||1;nx/=nl;ny/=nl;
      const dv=MF_PUSH*q*f*dt;
      o.vx+=nx*dv;o.vy+=ny*dv;o.om+=(Math.random()-.5)*dv*.006;
      const sp=Math.hypot(o.vx,o.vy);if(sp>SC_VMAX){o.vx*=SC_VMAX/sp;o.vy*=SC_VMAX/sp}
      wake(o);
    }
  }
  function step(t){
    const dt=Math.min(.033,Math.max(.001,(t-last)/1000));last=t;
    W=field.clientWidth;H=field.clientHeight;
    if(t-plt>60)ps*=Math.exp(-dt*10);                       /* 포인터가 멈추면 속도도 줄어듦 */
    if(dragB)push(dragB,dt);
    for(const b of [...active]){
      let c=cen(b),cx=c.x,cy=c.y;const cx0=cx,cy0=cy,m=1,nn=Math.max(1,Math.ceil(dt/.0042)),h=dt/nn,I=m*(b.w*b.w+b.h*b.h)/12*SC_INERTIA;
      for(let i=0;i<nn;i++){
        if(b.drag){
          const co=Math.cos(b.th),si=Math.sin(b.th),rx=(b.lx*co-b.ly*si)*b.k,ry=(b.lx*si+b.ly*co)*b.k;
          const vpx=b.vx-b.om*ry,vpy=b.vy+b.om*rx;
          const fx=SC_K*(b.mx-(cx+rx))-SC_C*vpx,fy=SC_K*(b.my-(cy+ry))-SC_C*vpy;
          b.vx+=fx/m*h;b.vy+=fy/m*h;b.om+=(rx*fy-ry*fx)/I*h;b.om*=Math.exp(-SC_SPIN*h);
        }else{const f=Math.exp(-SC_FRIC*h);b.vx*=f;b.vy*=f;b.om*=Math.exp(-SC_SPIN_FREE*h)}
        cx+=b.vx*h;cy+=b.vy*h;b.th+=b.om*h;
      }
      b.x+=cx-cx0;b.y+=cy-cy0;
      /* 벽: 회전한 사각형이 차지하는 범위로 충돌 */
      const co=Math.abs(Math.cos(b.th)),si=Math.abs(Math.sin(b.th)),hw=(b.w*co+b.h*si)/2,hh=(b.w*si+b.h*co)/2,e=b.drag?0:SC_REST;
      c=cen(b);
      if(c.x-hw<0){b.x+=hw-c.x;b.vx=Math.abs(b.vx)*e;b.om*=.85}else if(c.x+hw>W){b.x-=c.x+hw-W;b.vx=-Math.abs(b.vx)*e;b.om*=.85}
      if(c.y-hh<0){b.y+=hh-c.y;b.vy=Math.abs(b.vy)*e;b.om*=.85}else if(c.y+hh>H){b.y-=c.y+hh-H;b.vy=-Math.abs(b.vy)*e;b.om*=.85}
      apply(b);
      if(!b.drag&&Math.hypot(b.vx,b.vy)<SC_STOP&&Math.abs(b.om)<.06){b.vx=b.vy=b.om=0;b.el.classList.remove('mv');active.delete(b)}
    }
    raf=(active.size||dragB)?requestAnimationFrame(step):0;
  }
  const rel=e=>{const r=field.getBoundingClientRect();return{x:e.clientX-r.left,y:e.clientY-r.top}};
  field.addEventListener('pointerdown',e=>{
    if(e.pointerType!=='mouse'||e.button!==0||spreading)return;
    const el=e.target.closest('.mf-c');if(!el)return;
    const b=bodies[+el.dataset.k];dragB=b;b.drag=true;moved=false;
    const p=rel(e),c=cen(b),cs=getComputedStyle(el),mt=new DOMMatrix(cs.transform),k=Math.hypot(mt.a,mt.b)||1;
    b.th=Math.atan2(mt.b,mt.a);
    const dx=p.x-c.x,dy=p.y-c.y,co=Math.cos(-b.th),si=Math.sin(-b.th);
    b.k=k;b.lx=(dx*co-dy*si)/k;b.ly=(dx*si+dy*co)/k;     /* 잡은 지점(카드 기준) */
    b.mx=p.x;b.my=p.y;b.vx=b.vy=b.om=0;b.sx=e.clientX;b.sy=e.clientY;
    plx=p.x;ply=p.y;plt=performance.now();pvx=pvy=ps=0;
    try{el.setPointerCapture(e.pointerId)}catch(_){}
    el.style.zIndex=++zTop;wake(b);
  });
  field.addEventListener('pointermove',e=>{
    const b=dragB;if(!b||!b.drag)return;
    if(!moved&&Math.hypot(e.clientX-b.sx,e.clientY-b.sy)>6)moved=true;
    if(!moved)return;
    const p=rel(e),now=performance.now(),dt=Math.max(.004,(now-plt)/1000);
    const ix=(p.x-plx)/dt,iy=(p.y-ply)/dt,a=.35;     /* 포인터 속도(지수 이동 평균) */
    pvx+=(ix-pvx)*a;pvy+=(iy-pvy)*a;ps=Math.hypot(pvx,pvy);
    plx=p.x;ply=p.y;plt=now;b.mx=p.x;b.my=p.y;
  });
  const up=e=>{
    const b=dragB;if(!b)return;b.drag=false;dragB=null;
    try{b.el.releasePointerCapture(e.pointerId)}catch(_){}
    if(!moved){b.vx=b.vy=b.om=0;active.delete(b);b.el.classList.remove('mv');return}
    const sp=Math.hypot(b.vx,b.vy);if(sp>SC_VMAX){b.vx*=SC_VMAX/sp;b.vy*=SC_VMAX/sp}
    wake(b);
  };
  field.addEventListener('pointerup',up);field.addEventListener('pointercancel',up);
  /* 마우스를 올린 사진은 맨 위로 올라오고, 벗어나도 그 위치 유지 */
  field.addEventListener('pointerover',e=>{
    const c=e.target.closest('.mf-c');if(!c)return;c.style.zIndex=++zTop;                               /* 마우스를 올린 사진은 1층(100% 밝기)으로 올라옴 */
    if(c.contains(e.relatedTarget))return;                                      /* 카드 안에서 안으로 옮기는 경우는 제외 */
    const p=list[+c.dataset.k],t=c.querySelectorAll('.mf-tag b');
    if(!p||!t.length)return;
    decodeText(t[0],p.date||'',48,0);decodeText(t[1],p.dev||'',48,140);        /* 촬영날짜 / 촬영기종 을 디코드 효과로 표시 */
  });
  /* 클릭: 끌어서 옮긴 뒤가 아니면 바로 상세보기 (기울어진 모양 그대로에서 커짐) */
  /* 클릭: 누른 사진이 화면 가운데로 와서 반듯하게 커지고, 주변 사진들이 바깥으로 밀려나 빈 공간이 생긴 뒤 상세보기가 열림. 상세보기를 닫으면 모두 제자리로 */
  let spreading=false,spreadK=null;
  const SP_SCALE=1.5;                                                  /* 가운데로 온 사진의 확대 배율 */
  function spreadOpen(c){
    const k=+c.dataset.k,b=bodies[k];spreading=true;spreadK=k;
    W=field.clientWidth;H=field.clientHeight;
    const cx=W/2,cy=H/2,w=cw*SP_SCALE,h=ch*SP_SCALE;
    const rx=w/2+W*.19+cw*.45,ry=h/2+H*.22+ch*.4;                    /* 비워둘 타원 영역 */
    bodies.forEach(o=>{active.delete(o);o.drag=false;o.vx=o.vy=o.om=0;o.el.classList.remove('mv');o.el.classList.add('mf-spread')});
    bodies.forEach(o=>{
      if(o===b)return;
      const p=cen(o),hx=o.px/100*W,hy=o.py/100*H;let dx=p.x-cx,dy=p.y-cy;
      const e=Math.hypot(dx/rx,dy/ry);
      if(e>=1)return;                                                   /* 이미 바깥에 있는 사진은 그대로 */
      if(e<.02){const a=Math.random()*Math.PI*2;dx=Math.cos(a)*rx*.1;dy=Math.sin(a)*ry*.1}
      const f=(1+Math.random()*.14)/Math.max(.02,Math.hypot(dx/rx,dy/ry));
      o.x=cx+dx*f-hx;o.y=cy+dy*f-hy;apply(o);
    });
    const hx=b.px/100*W,hy=b.py/100*H;
    b.x=cx-hx;b.y=cy-hy;b.th=0;apply(b);                              /* 가운데로, 각도 0 */
    c.style.setProperty('--s',SP_SCALE);c.style.setProperty('--k',0);c.style.translate='0 0';c.style.zIndex=++zTop;
  }
  function spreadClose(){
    if(spreadK===null)return;const sel=bodies[spreadK].el;spreadK=null;
    bodies.forEach(o=>{o.x=o.y=0;o.th=o.r0*Math.PI/180;o.el.classList.add('mf-spread');apply(o)});
    sel.style.removeProperty('--s');sel.style.removeProperty('--k');sel.style.translate='';
    setTimeout(()=>{bodies.forEach(o=>o.el.classList.remove('mf-spread'));spreading=false},800);
  }
  if(typeof lb!=='undefined')new MutationObserver(()=>{if(spreadK!==null&&!lb.classList.contains('open'))spreadClose()}).observe(lb,{attributes:true,attributeFilter:['class']});
  field.addEventListener('click',e=>{
    const c=e.target.closest('.mf-c');if(!c)return;
    if(moved){moved=false;return}
    if(spreading)return;
    spreadOpen(c);
    setTimeout(()=>{
      const me=scGeo(c);
      openLB(list,+c.dataset.k,c.querySelector('img'));
      if(growGhost&&growRect){
        const L=me.cx-me.w/2,T=me.cy-me.h/2;
        growGhost.style.left=L+'px';growGhost.style.top=T+'px';growGhost.style.width=me.w+'px';growGhost.style.height=me.h+'px';
        growGhost.style.transform='rotate('+me.a+'deg)';growGhost._rot=me.a;
        growRect={left:L,top:T,width:me.w,height:me.h};
      }
    },820);
  });
  /* 스크롤/창 크기 변경: 동작을 멈추고 모두 원래 자리·각도로 */
  let sy0=scrollY;
  function home(){
    bodies.forEach(b=>{
      if(!(b.x||b.y||Math.abs(b.th*180/Math.PI-b.r0)>.5||b.drag||active.has(b)))return;
      active.delete(b);b.drag=false;b.vx=b.vy=b.om=0;b.x=b.y=0;b.th=b.r0*Math.PI/180;
      const el=b.el;el.classList.remove('mv');el.classList.add('mf-home');apply(b);
      clearTimeout(b.ht);b.ht=setTimeout(()=>el.classList.remove('mf-home'),900);
    });
    dragB=null;
  }
  addEventListener('scroll',()=>{if(Math.abs(scrollY-sy0)>2){sy0=scrollY;home()}},{passive:true});
  addEventListener('resize',home);
  /* 마우스 휠 아래로: 사진이 시간차를 두고 위로 사라지고, 새 사진이 아래에서 위로 올라옴
     마우스 휠 위로:   사진이 아래로 사라지고, 이전 사진이 위에서 아래로 내려옴 (이전 화면 기록이 없으면 새 사진) */
  let swapping=false;
  const hist=[],fwd=[],snap=()=>list.slice();
  const wait=ms=>new Promise(r=>setTimeout(r,ms));
  /* 디코드 효과: 한 글자씩 제자리를 찾고, 글자 뒤의 검은 배경도 글자가 완성될 때마다 가로로 늘어남 (정하는 중인 글자 1개만 랜덤 문자로 순환) */
  function decodeText(el,full,step,delay){
    const CH2='abcdefghijklmnopqrstuvwxyz0123456789',L=full.length,tk=el._dk=(el._dk||0)+1,t0=performance.now()+delay;
    const cls='mf-dcb';
    if(!L){el.textContent='';el.classList.remove(cls);return}
    const cs=getComputedStyle(el),pad=(parseFloat(cs.paddingLeft)||0)+(parseFloat(cs.paddingRight)||0);
    let lk=-2,ls=-1;{const bg=getComputedStyle(el).backgroundColor;if(bg&&bg!=='rgba(0, 0, 0, 0)')el.style.setProperty('--dcc',bg)}
    el.classList.add(cls);el.style.setProperty('--bw','0px');el.textContent=full.replace(/[^\s]/g,' ');
    const tick=now=>{
      if(el._dk!==tk)return;
      const k=Math.floor((now-t0)/step),sl=Math.floor(now/55);
      if(k>=L){el.textContent=full;el.classList.remove(cls);el.style.removeProperty('--bw');el.style.removeProperty('--dcc');return}
      if(k!==lk||sl!==ls){
        lk=k;ls=sl;let o='';
        for(let i=0;i<L;i++){const c=full[i];o+=i<k?c:(i===k&&k>=0?'_':' ')}
        el.textContent=o;el.style.setProperty('--bw',k<0?'0px':'calc('+pad+'px + '+Math.min(L,k+1)+'ch)');
      }
      requestAnimationFrame(tick);
    };
    requestAnimationFrame(tick);
  }
  async function swapPhotos(dir,all){
    if(swapping)return;swapping=true;
    const cur=snap();let tgt=null;
    const stack=dir>0?fwd:hist,other=dir>0?hist:fwd;
    if(!all&&stack.length)tgt=stack.pop();
    else{
      const shown=new Set(cur.map(p=>p.path));
      let fresh=shuffle(pool.filter(p=>!shown.has(p.path)));
      const pick=all?cur.map((_,i)=>i):shuffle(cur.map((_,i)=>i)).slice(0,Math.min(MF_SWAP,n));
      if(fresh.length<pick.length)fresh=fresh.concat(shuffle(pool.filter(p=>shown.has(p.path))));
      tgt=cur.slice();pick.forEach((k,j)=>{tgt[k]=fresh[j]});
    }
    for(let k=0;k<tgt.length;k++)if(tgt[k]&&gone.has(tgt[k].path)){const r=pool.find(x=>!gone.has(x.path)&&!tgt.some(t=>t&&t.path===x.path));if(r)tgt[k]=r;else tgt[k]=cur[k]}
    other.push(cur);if(other.length>30)other.shift();
    const ids=cur.map((_,k)=>k).filter(k=>tgt[k]&&tgt[k]!==cur[k]&&!bodies[k].drag);
    ids.sort((a,b)=>dir>0?bodies[a].py-bodies[b].py:bodies[b].py-bodies[a].py);   /* 가는 쪽 끝의 사진부터 사라짐 */
    const reduce=matchMedia('(prefers-reduced-motion:reduce)').matches;
    const jobs=ids.map((k,j)=>{
      const b=bodies[k],el=b.el,np=tgt[k],cy=b.py/100*H;
      active.delete(b);b.vx=b.vy=b.om=0;el.classList.remove('mv');                  /* 현재 위치/각도 그대로 멈춘 채 사라짐 */
      const out=dir>0?-(cy+b.y+ch*1.7):(H-cy-b.y)+ch*1.7,inn=dir>0?(H-cy)+ch*1.7:-(cy+ch*1.7);
      const d1=j/ids.length*520+Math.random()*160;
      return(async()=>{
        let a1=null;
        if(reduce){await wait(d1)}
        else{a1=el.animate([{'--ey':'0px',opacity:1},{'--ey':out+'px',opacity:0}],{duration:760,delay:d1,easing:'cubic-bezier(.55,0,.85,.4)',fill:'forwards'});await a1.finished.catch(()=>{})}
        const r=rnd(MF_TILT);
        list[k]=np;const img=el.querySelector('img');
        el.style.setProperty('--r',r+'deg');el.style.setProperty('--hs',((Math.random()<.5?-1:1)*(MF_DRIFT*(.6+Math.random()*.8))|0)+'px');
        b.x=b.y=0;b.r0=r;b.th=r*Math.PI/180;fit(b);apply(b);el.style.zIndex='';
        img.src=np.th;try{await img.decode()}catch(_){}
        if(reduce)return;
        const d2=Math.random()*260;
        const a2=el.animate([{'--ey':inn+'px',opacity:0},{'--ey':'0px',opacity:1}],{duration:900,delay:d2,easing:'cubic-bezier(.2,.7,.2,1)',fill:'both'});
        a1.cancel();await a2.finished.catch(()=>{});a2.cancel();
      })();
    });
    await Promise.all(jobs);
    swapping=false;
  }
  window.__mfReload=()=>{if(swapping||spreading)return false;swapPhotos(1,true);return true};   /* reload 버튼: 지금 보이는 사진을 모두 새 사진으로 */
  let wacc=0,wt=0;
  addEventListener('wheel',e=>{
    if(swapping||spreading||e.target.closest('#all,#vid,#lb,#pw'))return;
    if(document.body.style.overflow==='hidden')return;
    wacc+=e.deltaY;clearTimeout(wt);wt=setTimeout(()=>wacc=0,250);
    if(Math.abs(wacc)>=20){const d=wacc>0?1:-1;wacc=0;swapPhotos(d)}
  },{passive:true});
  /* 메뉴 호버: 아래 글자/배경은 그대로 두고, 그 위에 반전된 면이 왼쪽에서 오른쪽으로 펼쳐지며 글자가 디코드됨. 마우스가 벗어나면 사라짐 */
  function stopSweep(el,fade){
    el._sk=(el._sk||0)+1;const ov=el._ov;el._ov=null;if(!ov)return;
    if(fade){ov.classList.add('out');setTimeout(()=>ov.remove(),180)}else ov.remove();
  }
  function sweep(el,full,step){
    stopSweep(el);const L=full.length;if(!L)return;
    const cs=getComputedStyle(el),pad=(parseFloat(cs.paddingLeft)||0)+(parseFloat(cs.paddingRight)||0);
    const ov=document.createElement('i');ov.className='mf-ov';el.appendChild(ov);el._ov=ov;
    const tk=el._sk,t0=performance.now(),CH3='abcdefghijklmnopqrstuvwxyz0123456789';let lk=-2,ls=-1;
    const tick=now=>{
      if(el._sk!==tk)return;
      const k=Math.floor((now-t0)/step),sl=Math.floor(now/55);
      if(k>=L){ov.textContent=full;ov.style.width='calc('+pad+'px + '+L+'ch)';return}   /* 다 펼쳐진 뒤에는 마우스가 벗어날 때까지 유지 */
      if(k!==lk||sl!==ls){lk=k;ls=sl;const c=full[k];ov.textContent=full.slice(0,k)+'_';ov.style.width='calc('+pad+'px + '+(k+1)+'ch)'}
      requestAnimationFrame(tick);
    };
    requestAnimationFrame(tick);
  }
  /* 좌측 메뉴 / 푸터 글자에 디코드 효과 (페이지가 뜰 때 한 번) */
  (function(){
    document.body.classList.add('mf-dc');
    if(matchMedia('(prefers-reduced-motion:reduce)').matches)return;
    const els=[...document.querySelectorAll('.split .pl'),...document.querySelectorAll('footer p'),...document.querySelectorAll('footer .tmb')];
    els.forEach((el,ei)=>{
      if(el.classList.contains('tmb')){el.classList.add('mf-dec');el.textContent=(el.dataset.t||'').toUpperCase()}
      const full=el.textContent,L=full.length;if(!L)return;
      el.dataset.full=full;
      const isT=el.classList.contains('tmb');decodeText(el,full,isT?120:Math.max(45,Math.min(110,1500/L)),isT?700+(ei-els.findIndex(x=>x.classList.contains('tmb')))*260:ei*(ei<3?160:60));
      if(el.closest('.split')){                                                    /* 메뉴: 마우스를 올리면 반전된 면이 왼쪽에서 오른쪽으로 펼쳐지며 글자가 디코드됨 */
        el.addEventListener('pointerenter',()=>{if(!el.classList.contains('mf-dcb'))sweep(el,full,Math.max(35,Math.min(60,360/L)))});
        el.addEventListener('pointerleave',()=>stopSweep(el,true));
      }
    });
  })();
  /* ---- 서브페이지(PHOTO / VIDEO / THEMA) ---- */
  const subs=['all','vid'].map(id=>document.getElementById(id)).filter(Boolean);
  const tr=document.querySelector('body > footer');
  subs.forEach(root=>{
    const head=root.querySelector('.allhead');
    if(head&&!head.querySelector('.mf-brand')){                                     /* 상단 우측: WAN’s GALLERY (누르면 메인으로) */
      const br=document.createElement('button');br.className='mf-brand';br.type='button';br.textContent='WAN’s GALLERY';head.appendChild(br);
    }
    if(tr&&!root.querySelector('.mf-sf')){                                         /* 페이지 맨 아래 푸터 (고정 푸터는 서브페이지가 열려 있는 동안 숨김) */
      const f=document.createElement('div');f.className='mf-sf';
      const p=document.createElement('p');const sp=tr.querySelector('p');p.textContent=sp?(sp.dataset.full||sp.textContent):'';f.appendChild(p);
      const th=document.createElement('div');th.className='theme';
      ['light','dark'].forEach(t=>{const b=document.createElement('button');b.className='tmb';b.dataset.t=t;b.setAttribute('aria-label',t==='dark'?'다크 모드':'라이트 모드');b.classList.add('mf-dec');b.textContent=t.toUpperCase();b.onclick=()=>{const o=tr.querySelector('.tmb[data-t="'+t+'"]');if(o)o.click()};th.appendChild(b)});
      f.appendChild(th);root.appendChild(f);
    }
    /* 탭에도 메뉴와 같은 오버 효과 (반전된 면이 펼쳐지며 글자 디코드, 마우스를 떼면 사라짐) */
    const own=el=>[...el.childNodes].filter(n=>n.nodeType===3).map(n=>n.nodeValue).join('');
    let cx=-99,cy=-99;                                                               /* 탭을 눌러 다시 그려져도(새 요소가 마우스 밑에 생겨도) 오버 효과가 다시 실행되지 않게: 누른 자리에서 움직이기 전까지는 무시 */
    root.addEventListener('pointerdown',e=>{if(e.target.closest('.tab')){cx=e.clientX;cy=e.clientY}},true);
    root.addEventListener('pointerover',e=>{
      const t=e.target.closest('.tab');if(!t||t.contains(e.relatedTarget))return;
      if(Math.hypot(e.clientX-cx,e.clientY-cy)<5)return;
      cx=cy=-99;
      const full=own(t);if(full)sweep(t,full,Math.max(30,Math.min(60,360/full.length)));
    });
    root.addEventListener('pointerout',e=>{const t=e.target.closest('.tab');if(t&&!t.contains(e.relatedTarget))stopSweep(t,true)});
    root.addEventListener('click',e=>{                                                /* WAN’s GALLERY 클릭 → 메인 */
      if(!e.target.closest('.mf-brand'))return;
      if(typeof closeAll==='function'&&all_.classList.contains('open'))closeAll();
      if(typeof closeVid==='function'&&vidEl.classList.contains('open'))closeVid();
      scrollTo(0,0);
    });
  });
  /* 푸터(메인/서브페이지)에도 메뉴와 같은 오버 효과 */
  const ownText=el=>[...el.childNodes].filter(n=>n.nodeType===3).map(n=>n.nodeValue).join('');
  document.addEventListener('pointerover',e=>{
    const t=e.target.closest&&e.target.closest('footer p,.mf-sf p,.tmb');if(!t||t.contains(e.relatedTarget)||t.classList.contains('mf-dcb'))return;
    const full=ownText(t);if(full)sweep(t,full,Math.max(24,Math.min(60,420/full.length)));
  });
  document.addEventListener('pointerout',e=>{const t=e.target.closest&&e.target.closest('footer p,.mf-sf p,.tmb');if(t&&!t.contains(e.relatedTarget))stopSweep(t,true)});
  /* 서브페이지가 열릴 때: 상단 연도/기종 탭과 맨 아래 푸터에 메인 메뉴와 같은 디코드(배경이 늘어남) 효과 */
  const wasOpen=new Map();
  const introSub=root=>{
    if(matchMedia('(prefers-reduced-motion:reduce)').matches)return;
    const els=[...root.querySelectorAll('.tab'),...root.querySelectorAll('.mf-sf p,.mf-sf .tmb')].filter(el=>!el.children.length);
    els.forEach((el,i)=>{const full=el.textContent;if(full)decodeText(el,full,Math.max(40,Math.min(80,420/full.length)),i*45)});
  };
  const syncSub=()=>{
    document.body.classList.toggle('mf-sub',subs.some(r=>r.classList.contains('open')));
    subs.forEach(r=>{const o=r.classList.contains('open');if(o&&!wasOpen.get(r))introSub(r);wasOpen.set(r,o)});
  };
  const mo=new MutationObserver(syncSub);subs.forEach(r=>mo.observe(r,{attributes:true,attributeFilter:['class']}));syncSub();
  addEventListener('keydown',e=>{                                                      /* Esc: 서브페이지 닫기 (상세보기가 열려 있으면 그쪽이 먼저) */
    if(e.key!=='Escape'||(typeof lb!=='undefined'&&lb.classList.contains('open')))return;
    if(typeof closeAll==='function'&&all_.classList.contains('open'))closeAll();
    if(typeof closeVid==='function'&&vidEl.classList.contains('open'))closeVid();
  });
})();
/* 사진 상세보기: 날짜 / 기종 / 항목 글자와 "1 / 80" 번호에 디코드 효과 (글자가 떠오르는 시간차에 맞춰 시작). 아직 안 정해진 글자는 '_' */
(function(){
  if(typeof revealInfo!=='function'||typeof infoGroups!=='function')return;
  if(matchMedia('(prefers-reduced-motion:reduce)').matches)return;
  const CHL='abcdefghijklmnopqrstuvwxyz0123456789',CHK='가나다라마바사아자차카타파하',tk=new WeakMap();
  const rc=c=>/[가-힣]/.test(c)?CHK[(Math.random()*CHK.length)|0]:CHL[(Math.random()*CHL.length)|0];
  function dec(node,delay,dur){
    const full=node.nodeValue;if(!full||!full.trim())return;
    const L=full.length,t0=performance.now()+delay,step=Math.min(45,Math.max(16,dur/L)),id=(tk.get(node)||0)+1;
    tk.set(node,id);let lk=-2,ls=-1;node.nodeValue=full.replace(/\S/g,'_');
    const tick=now=>{
      if(tk.get(node)!==id||!node.isConnected)return;
      const k=Math.floor((now-t0)/step),sl=Math.floor(now/55);
      if(k>=L){node.nodeValue=full;return}
      if(k!==lk||sl!==ls){lk=k;ls=sl;let o='';for(let i=0;i<L;i++){const c=full[i];o+=c===' '?c:(k<0?'_':(i<k?c:(i<k+2?rc(c):'_')))}node.nodeValue=o}
      requestAnimationFrame(tick);
    };
    requestAnimationFrame(tick);
  }
  const textNodes=el=>{const w=document.createTreeWalker(el,NodeFilter.SHOW_TEXT),a=[];let n;while(n=w.nextNode())a.push(n);return a};
  const _rv=revealInfo;
  revealInfo=function(info,x=0){
    _rv(info,x);
    infoGroups(info).forEach((g,i)=>g.forEach(el=>textNodes(el).forEach(n=>dec(n,Math.min(200+i*70,1400)+x,600))));
    const t=lb.querySelector('.t');if(t&&t.firstChild)dec(t.firstChild,x+100,400);
  };
})();
/* 서브페이지가 열려 있어도 좌측 메뉴를 누르면 열려 있던 화면을 닫고 해당 화면을 연다 */
(function(){
  const split=document.querySelector('.split');
  if(!split||typeof closeAll!=='function')return;
  split.addEventListener('click',e=>{
    if(!e.target.closest('.pl'))return;
    if(all_.classList.contains('open'))closeAll();
    if(typeof closeVid==='function'&&vidEl.classList.contains('open'))closeVid();
  },true);
})();
/* 상세보기 위에 썸네일 복제본(확대 효과용 임시 이미지)이 남아 떠 있는 경우를 정리 */
(function(){
  if(typeof lb==='undefined'||typeof killGhost!=='function')return;
  const sweep=()=>{document.querySelectorAll('body>img').forEach(i=>{if(i.style.zIndex==='120'&&i!==growGhost)i.remove()})};
  new MutationObserver(()=>{setTimeout(sweep,900);setTimeout(sweep,1800)}).observe(lb,{attributes:true,attributeFilter:['class']});
  setInterval(()=>{
    if(!lb.classList.contains('open'))return;
    const g=growGhost;if(g){if(!g._t)g._t=performance.now();else if(performance.now()-g._t>2500)killGhost()}
    sweep();
  },1000);
})();

/* 상세보기에서 삭제한 사진을 메인에서 치움 (add_lb_delete.py 가 호출) */
window.mfDeleted=function(path){
  const g=window.__mfGone;if(g)g(path);
};
/* 상세보기 배경: 사진에 포함된 대표 색을 깔고, 배경이 밝으면 글자는 검정으로 */
(function(){
  if(typeof lb==='undefined'||typeof renderLB!=='function')return;
  const cache=new Map();let cur=0;
  const DEF={col:'#0c0c0c',lt:false};
  function pick(img){
    const S=32,c=document.createElement('canvas');c.width=c.height=S;const x=c.getContext('2d',{willReadFrequently:true});
    x.drawImage(img,0,0,S,S);const d=x.getImageData(0,0,S,S).data;
    let R=0,G=0,B=0,W=0;
    for(let i=0;i<d.length;i+=4){
      const r=d[i],g=d[i+1],b=d[i+2],mx=Math.max(r,g,b),mn=Math.min(r,g,b),sat=mx?(mx-mn)/mx:0;
      if(mx<28||mn>235)continue;                                  /* 너무 어둡거나 하얀 곳은 제외 */
      const w=.1+sat*sat*3;R+=r*w;G+=g*w;B+=b*w;W+=w;           /* 채도 높은 색에 가중치 */
    }
    if(!W)return DEF;
    R/=W;G/=W;B/=W;
    const mx=Math.max(R,G,B)/255,mn=Math.min(R,G,B)/255,dl=mx-mn,l=(mx+mn)/2;let h=0;
    if(dl){h=mx===R/255?((G-B)/255/dl)%6:mx===G/255?(B-R)/255/dl+2:(R-G)/255/dl+4;h=(h*60+360)%360}
    const s=l>0&&l<1?dl/(1-Math.abs(2*l-1)):0;
    const lt=l>=.5;                                               /* 밝은 톤이면 밝은 배경 + 검정 글자, 어두운 톤이면 어두운 배경 + 흰 글자 */
    const L=lt?Math.min(.9,.62+(l-.5)*.56):Math.max(.08,l*.5);
    const S2=Math.max(.15,Math.min(.65,s*.9));
    return {col:`hsl(${h.toFixed(0)} ${(S2*100).toFixed(0)}% ${(L*100).toFixed(0)}%)`,lt};
  }
  function paint(v){lb.style.setProperty('--lbbg',v.col);lb.classList.toggle('lb-lt',!!v.lt)}
  function set(p){
    const my=++cur,src=p&&(p.th||p.src);
    if(!src){paint(DEF);return}
    if(cache.has(src)){paint(cache.get(src));return}
    const im=new Image();im.onload=()=>{let v=DEF;try{v=pick(im)}catch(e){}cache.set(src,v);if(my===cur)paint(v)};im.onerror=()=>{if(my===cur)paint(DEF)};im.src=src;
  }
  const o=renderLB;renderLB=function(p){const r=o.apply(this,arguments);try{set(p)}catch(e){}return r};
  new MutationObserver(()=>{if(!lb.classList.contains('open'))setTimeout(()=>{if(!lb.classList.contains('open'))paint(DEF)},900)}).observe(lb,{attributes:true,attributeFilter:['class']});
})();
/* 영상 썸네일: 마우스를 올리면 5초 동안 썸네일 안에서 미리보기 재생 */
(function(){
  if(typeof vgrid==='undefined'||typeof vcur==='undefined')return;
  const SEC=5,DELAY=250;
  let tm=0,cur=null;
  function stop(fade){
    clearTimeout(tm);const c=cur;cur=null;if(!c)return;
    const {v,vt}=c;
    if(fade){v.style.opacity='0';setTimeout(()=>{try{v.pause()}catch(e){}v.remove()},320)}
    else{try{v.pause()}catch(e){}v.remove()}
    vt.classList.remove('mf-vp');
  }
  function start(vt){
    const f=vt.closest('figure');if(!f)return;
    const it=vcur[+f.dataset.i];if(!it||!it.src)return;
    stop();
    const v=document.createElement('video');
    v.className='mf-vprev';v.muted=true;v.playsInline=true;v.preload='auto';v.src=it.src;
    v.addEventListener('playing',()=>{if(cur&&cur.v===v){v.style.opacity='1';vt.classList.add('mf-vp')}},{once:true});
    v.addEventListener('timeupdate',()=>{if(cur&&cur.v===v&&v.currentTime>=SEC)stop(true)});
    v.addEventListener('ended',()=>{if(cur&&cur.v===v)stop(true)});
    v.addEventListener('error',()=>{if(cur&&cur.v===v)stop()});
    vt.insertBefore(v,vt.querySelector('i'));
    cur={v,vt};
    v.play().catch(()=>stop());
  }
  vgrid.addEventListener('pointerover',e=>{
    if(e.pointerType==='touch')return;
    const vt=e.target.closest('.vt');if(!vt||(cur&&cur.vt===vt))return;
    clearTimeout(tm);tm=setTimeout(()=>start(vt),DELAY);
  });
  vgrid.addEventListener('pointerout',e=>{
    const vt=e.target.closest('.vt');if(!vt)return;
    if(e.relatedTarget&&vt.contains(e.relatedTarget))return;
    clearTimeout(tm);if(cur&&cur.vt===vt)stop();
  });
  vgrid.addEventListener('pointerdown',()=>stop());
  vidEl.addEventListener('scroll',()=>stop(),{passive:true});
})();

/* 상세보기 좌우 화살표 / 닫기 X: 1px 선, 크기 +30px */
(function(){
  if(typeof lb==='undefined')return;
  const ar=d=>'<svg viewBox="0 0 20 40" fill="none" stroke="currentColor" stroke-width="1" stroke-linecap="butt" stroke-linejoin="miter" aria-hidden="true"><polyline vector-effect="non-scaling-stroke" points="'+d+'"/></svg>';
  const pv=lb.querySelector('.pv'),nx=lb.querySelector('.nx'),x=lb.querySelector('.x');
  if(pv)pv.innerHTML=ar('19,0.5 0.5,19.5 19,39.5');
  if(nx)nx.innerHTML=ar('1,0.5 19.5,19.5 1,39.5');
  if(x)x.innerHTML='<svg viewBox="0 0 50 50" fill="none" stroke="currentColor" stroke-width="1" aria-hidden="true"><path vector-effect="non-scaling-stroke" d="M6 6L44 44M44 6L6 44"/></svg>';
})();
/* 상세보기: 별 버튼을 사진 모서리로 옮겨 사진과 함께 움직이게 */
(function(){
  if(typeof lb==='undefined')return;
  const pic=lb.querySelector('.pic'),st=lb.querySelector('.lbs');
  if(pic&&st&&st.parentNode!==pic)pic.appendChild(st);
  /* 삭제(휴지통) 버튼도 사진 오른쪽 아래 모서리로 (main-delete.js 가 나중에 만들어도 옮김) */
  const mv=()=>{const b=lb.querySelector(':scope > .lbd');if(pic&&b)pic.appendChild(b)};
  mv();new MutationObserver(mv).observe(lb,{childList:true});
})();
/* 상세보기: 사진+글자+별을 한 덩어리로 보고, 마우스 위치에 따라 3차원으로 기울임 */
(function(){
  if(typeof lb==='undefined')return;
  const grp=lb.querySelector('.grp'),stage=lb.querySelector('.stage'),pic=lb.querySelector('.pic');
  if(!grp||!stage)return;
  stage.style.perspective='1400px';grp.style.willChange='transform';
  let tx=0,ty=0,cx=0,cy=0,run=false;
  /* 원본 보기(확대) 중에는 기울임/원근을 완전히 끔: 변형이 걸려 있으면 확대 화면이 화면 전체가 아닌 일부에만 뜸 */
  const zm=()=>!!pic&&pic.classList.contains('zoom');
  const sync=()=>{if(zm()){stage.style.perspective='';grp.style.willChange='';grp.style.transform='';tx=ty=cx=cy=0}else{stage.style.perspective='1400px';grp.style.willChange='transform'}};
  if(pic)new MutationObserver(sync).observe(pic,{attributes:true,attributeFilter:['class']});
  const open=()=>lb.classList.contains('open');
  const loop=()=>{
    if(zm()){run=false;return}
    cx+=(tx-cx)*.08;cy+=(ty-cy)*.08;
    grp.style.transform=`rotateX(${(-cy*7).toFixed(2)}deg) rotateY(${(cx*11).toFixed(2)}deg)`;
    if(Math.abs(tx-cx)<.002&&Math.abs(ty-cy)<.002&&!tx&&!ty){grp.style.transform='';run=false;return}
    requestAnimationFrame(loop);
  };
  const go=()=>{if(!run){run=true;requestAnimationFrame(loop)}};
  addEventListener('pointermove',e=>{
    if(!open()||(pic&&pic.classList.contains('zoom')))return;
    tx=(e.clientX/innerWidth-.5)*2;ty=(e.clientY/innerHeight-.5)*2;go();
  },{passive:true});
  new MutationObserver(()=>{if(!open()){tx=0;ty=0;go()}}).observe(lb,{attributes:true,attributeFilter:['class']});
})();
/* 상세보기를 닫을 때 '변경됨' 표시를 지워서 메인이 새로고침되지 않게 */
(function(){
  if(typeof closeLB!=='function')return;
  const c=closeLB;
  closeLB=function(){try{dirty=false}catch(e){}return c.apply(this,arguments)};
})();

/* 메인 타입 B (우주): 사진이 3차원 공간에서 회전하며 떠다님 (위치는 앞에서 뒤로 흘러옴)
   선택: js/main-config.js 의 type:'B'  (테스트용: 주소 뒤에 ?type=B). A = 기존 흩뿌림 */
(function(){
  const M=window.__mf;if(!M)return;
  const C=window.MF_CFG||{};
  let saved='';try{saved=localStorage.getItem('mfType')||''}catch(e){}
  const type=String(new URLSearchParams(location.search).get('type')||saved||C.type||'A').trim().toUpperCase();
  /* 좌측 하단 A / B 전환 버튼 */
  {const bar=document.createElement('div');bar.className='mf-types';
   ['A','B','C','D'].forEach(k=>{const b=document.createElement('button');b.type='button';b.textContent=k+' type';
     const on=k===(type==='SPACE'?'B':type);if(on)b.className='on';
     b.onclick=()=>{if(k===(type==='SPACE'?'B':type))return;
       try{localStorage.setItem('mfType',k)}catch(e){}
       const u=new URL(location.href);u.searchParams.delete('type');location.href=u.toString()};
     bar.appendChild(b)});
   document.body.appendChild(bar)
   const rl=document.createElement('button');rl.type='button';rl.className='mf-reload';rl.textContent='reload';rl.title='사진 다시 불러오기';
   rl.onclick=()=>{try{if(window.__mfReload&&window.__mfReload())return}catch(e){}location.reload()};document.body.appendChild(rl)}
  if(type!=='B'&&type!=='SPACE')return;
  const {field,list,cards,pool,gone}=M;
  const SPIN=C.spin??1,FLY=C.fly??1,P=1000;
  const EDGE_MIN=C.edgeMin??.7,C_EDGE0=C.edgeStart??.4;                   /* 모서리 영역 크기 배율 / 줄어들기 시작하는 위치(0=중앙, 1=모서리) */
  const ZMIN=-1600,ZMAX=700,ZSEL=P/3,HOVS=1.55;                      /* 깊이 범위 / 선택 시 깊이(1.5배 크기) */
  let W=field.clientWidth,H=field.clientHeight,cw=cards[0].offsetWidth,ch=cards[0].offsetHeight||cw*2/3;
  field.classList.add('mf-space');field.style.touchAction='none';
  /* 기존(흩뿌림) 동작은 막음: 끌기 / 클릭 확대 / 휠 교체 */
  ['pointerdown','pointermove','pointerup','pointercancel','click'].forEach(t=>field.addEventListener(t,e=>e.stopPropagation(),true));
  const rr=(a,b)=>a+Math.random()*(b-a),sg=()=>Math.random()<.5?-1:1;
  const vis=z=>(P-z)/P;                                    /* 깊이 z 에서 화면 한 변의 실제 길이 배율 */
  /* 화면(정규화) 좌표 u,v 에 놓기. 중앙을 비워 두어 사진들이 화면 모서리 쪽으로 퍼져 나가 사라지게 함 */
  const place=(o,z,edge)=>{
    o.z=z;o.age=0;const f=vis(z);let u,v;
    const t=Math.max(0,Math.min(1,(z-ZMIN)/1600)),R=edge?1.15:.3+.85*t,hole=edge?1.02:.15+.25*t;      /* 멀리 있는 사진일수록 중앙 가까이에 */
    do{u=rr(-R,R);v=rr(-R,R)}while(Math.max(Math.abs(u),Math.abs(v))<hole);
    o.x=u*(W/2)*f;o.y=v*(H/2)*f;
  };
  const S=cards.map((el,i)=>{
    const o={el,k:i,ax:rr(-60,60),ay:rr(0,360),az:rr(-30,30),
      ox:sg()*rr(3,11),oy:sg()*rr(9,26),oz:sg()*rr(2,8),
      vx:sg()*rr(4,14),vy:sg()*rr(4,14),vzf:rr(.6,1.5),
      sc:1,hv:false,spd:1,op:0,fade:0};
    place(o,rr(ZMIN+100,100));
    return o;
  });
  /* 원형 파티클: 사진 사이사이에 같은 공간(원근)으로 떠다님. 개수는 main-config.js 의 dots (0 이면 없음) */
  const NDOT=Math.max(0,C.dots??110);
  const D=Array.from({length:NDOT},()=>{
    const el=document.createElement('i');el.className='mf-dot';field.appendChild(el);
    const o={el,vx:sg()*rr(3,10),vy:sg()*rr(3,10),vzf:rr(.5,1.4),r:Math.pow(Math.random(),2)*4+2,a:rr(.45,1),ph:rr(0,6.28),tw:rr(.8,2.6),ring:false};      /* 하늘의 별처럼 작고 많게, 반짝임 */
    el.style.width=el.style.height=o.r.toFixed(1)+'px';
    if(o.ring){el.style.border='1px solid var(--fg)'}else{el.style.background='var(--fg)'}
    place(o,rr(ZMIN+100,200));return o});
  const fadeZ=z=>Math.max(0,Math.min(1,(z-ZMIN)/260));
  let hov=null,sel=null,tv=0,nx=0,ny=0,cnx=0,cny=0,last=performance.now(),running=true;
  const norm=a=>a-360*Math.round(a/360);
  /* 마우스가 벗어나면 사진을 화면 중앙에서 바깥쪽으로 살짝 밀어냄 */
  const kick=o=>{
    if(o.thr){o.thr=false;return}
    const f=vis(o.z);let dx=o.x/f,dy=o.y/f,d=Math.hypot(dx,dy);
    if(d<40){const a=rr(0,6.283);dx=Math.cos(a);dy=Math.sin(a);d=1}
    o.kx=dx/d*560*f;o.ky=dy/d*560*f;
  };
  let mx=-1e4,my=-1e4,mt=0;                                   /* mt: 마우스가 마지막으로 움직인 시각 */
  /* 끌기: 오버된 사진을 잡고 옮기면 그 자리에 놓이고, 던지듯 놓으면 관성으로 날아감. 거의 안 움직이면 클릭(상세보기) */
  let drag=null,dragged=false;
  addEventListener('pointerdown',e=>{
    if(!hov||sel||e.button>0||drag)return;
    const o=hov,r=o.el.getBoundingClientRect(),f=vis(o.z);
    drag={o,sx:e.clientX,sy:e.clientY,moved:false,ox:e.clientX-(r.left+r.width/2),oy:e.clientY-(r.top+r.height/2),
          bx:(r.left+r.width/2)-o.x/f,by:(r.top+r.height/2)-o.y/f,px:e.clientX,py:e.clientY,pt:performance.now(),vx:0,vy:0};
    o.kx=o.ky=0;dragged=false;
  },true);
  const dragMove=e=>{
    if(!drag)return;const o=drag.o,f=vis(o.z);
    if(!drag.moved&&Math.hypot(e.clientX-drag.sx,e.clientY-drag.sy)>6){drag.moved=true;field.style.cursor='grabbing'}
    if(!drag.moved)return;
    o.x=(e.clientX-drag.ox-drag.bx)*f;o.y=(e.clientY-drag.oy-drag.by)*f;
    const t=performance.now(),dt=Math.max(.008,(t-drag.pt)/1000);
    drag.vx=drag.vx*.6+((e.clientX-drag.px)/dt)*.4;drag.vy=drag.vy*.6+((e.clientY-drag.py)/dt)*.4;drag.px=e.clientX;drag.py=e.clientY;drag.pt=t;
  };
  const dragEnd=()=>{
    if(!drag)return;const d=drag;drag=null;
    if(d.moved){dragged=true;setTimeout(()=>{dragged=false},60);
      const o=d.o,f=vis(o.z),idle=performance.now()-d.pt>90;
      o.kx=idle?0:Math.max(-1800,Math.min(1800,d.vx))*f;o.ky=idle?0:Math.max(-1800,Math.min(1800,d.vy))*f;o.thr=!idle&&Math.hypot(d.vx,d.vy)>300}      /* 던진 게 아니면 마우스 아웃 때 중앙 밖으로 밀려남 */
    field.style.cursor=hov?'pointer':'';
  };
  addEventListener('pointerup',dragEnd,true);addEventListener('pointercancel',dragEnd,true);
  addEventListener('pointermove',e=>{dragMove(e);mt=performance.now();mx=e.clientX;my=e.clientY;nx=(e.clientX/innerWidth-.5)*2;ny=(e.clientY/innerHeight-.5)*2},{passive:true,capture:true});
  /* 휠: 앞/뒤로 비행 */
  addEventListener('wheel',e=>{
    if(e.target.closest('#all,#vid,#lb,#pw')||document.body.style.overflow==='hidden'||sel)return;
    e.stopPropagation();
    tv=Math.max(-1400,Math.min(1400,tv+e.deltaY*1.6*FLY));
  },{capture:true,passive:true});
  addEventListener('resize',()=>{W=field.clientWidth;H=field.clientHeight;cw=cards[0].offsetWidth;ch=cards[0].offsetHeight||cw*2/3});
  /* 사진이 화면 뒤로 사라져 다시 멀리서 나타날 때 새 사진으로 교체 */
  const shown=()=>new Set(list.map(p=>p&&p.path));
  function recycle(o){
    const used=shown(),c=pool.filter(p=>!used.has(p.path)&&!gone.has(p.path));
    if(c.length){const p=c[(Math.random()*c.length)|0];list[o.k]=p;const im=o.el.querySelector('img');im.src=p.th}
  }
  function frame(t){
    if(!running)return;
    const dt=Math.min(.05,(t-last)/1000);last=t;
    tv*=Math.exp(-dt*2.4);
    cnx+=(nx-cnx)*.05;cny+=(ny-cny)*.05;
    field.style.perspectiveOrigin=(50+cnx*9).toFixed(2)+'% '+(50+cny*7).toFixed(2)+'%';        /* 마우스로 시점 이동 */
    /* 호버 판정: 회전 각도와 상관없이 정면 크기 이상의 영역으로 판정, 겹치면 가장 앞 사진 */
    {let best=null,bz=-1e9;const ovl=!!document.querySelector('#all.open,#vid.open,#lb.open,#pw.open');
     if(!sel&&!ovl&&!document.body.classList.contains('mf-off')){
       for(const o of S){
         if(o.op<.25)continue;
         const r=o.el.getBoundingClientRect(),f=P/Math.max(60,P-o.z),mw=cw*f*o.sc,mh=ch*f*o.sc,cx=r.left+r.width/2,cy=r.top+r.height/2;
         const w=Math.max(r.width,mw*.9),h=Math.max(r.height,mh*.9);
         if(Math.abs(mx-cx)<=w/2&&Math.abs(my-cy)<=h/2){const zz=o.z+(o===hov?5000:0);if(zz>bz){bz=zz;best=o}}
       }}
     if(drag)best=drag.o;
     else if(best!==hov&&performance.now()-mt>250)best=null;      /* 마우스가 가만히 있는데 사진이 흘러와 닿는 경우는 오버로 보지 않음 (움직일 때만 새로 오버) */
     if(best!==hov){if(hov){hov.hv=false;hov.el.classList.remove('hv');kick(hov)}hov=best;if(hov){hov.hv=true;hov.el.classList.add('hv');const p=list[hov.k],t=hov.el.querySelectorAll('.mf-tag b');if(p&&t.length&&M.decode){M.decode(t[0],p.date||'',48,0);M.decode(t[1],p.dev||'',48,140)}}field.style.cursor=hov?'pointer':''}}
    const VW=innerWidth,VH=innerHeight;
    for(const o of S){const r=o.el.getBoundingClientRect();o.out=r.right<-4||r.left>VW+4||r.bottom<-4||r.top>VH+4}
    for(const o of S){
      const isSel=o===sel,freeze=o.hv||isSel;
      o.spd+=((freeze?0:1)-o.spd)*.08;
      if(freeze){o.ax+=(Math.round(o.ax/360)*360-o.ax)*.1;o.ay+=(Math.round(o.ay/360)*360-o.ay)*.1;o.az+=(Math.round(o.az/360)*360-o.az)*.1}
      else{const w=dt*o.spd*SPIN;o.ax+=o.ox*w;o.ay+=o.oy*w;o.az+=o.oz*w}
      if(o.ax>3600||o.ax<-3600){o.ax=norm(o.ax);o.ay=norm(o.ay);o.az=norm(o.az)}
      if(isSel){o.x+=(0-o.x)*.1;o.y+=(0-o.y)*.1;o.z+=(ZSEL-o.z)*.1}
      else{
        if(o.hv&&(o.z<0||o.z>150)){const f0=vis(o.z);o.z+=((o.z<0?0:150)-o.z)*.1;const k=vis(o.z)/f0;o.x*=k;o.y*=k}      /* 오버한 사진은 같은 화면 위치에서 앞으로 나와 정상 크기가 됨 */
        if(o.kx||o.ky){o.x+=o.kx*dt;o.y+=o.ky*dt;const kk=Math.exp(-2.6*dt);o.kx*=kk;o.ky*=kk;if(Math.abs(o.kx)+Math.abs(o.ky)<4)o.kx=o.ky=0}
        const mv=o.hv?0:1;o.x+=o.vx*dt*mv;o.y+=o.vy*dt*mv;o.z+=(31*o.vzf*FLY+tv)*dt*mv;
        const f=vis(o.z),dg=Math.hypot(cw,ch)*o.sc/2+30;                                    /* 화면 모서리 밖으로 완전히 나가면 멀리서 다시 등장 */
        const ex=o.x/f,ey=o.y/f;
        o.age=(o.age||0)+dt;
        if((o.out&&o.age>1.2&&(Math.abs(ex)>W*.3||Math.abs(ey)>H*.3))||o.z>ZMAX+400){place(o,ZMIN+rr(0,60));recycle(o);o.op=0}
        else if(o.z<ZMIN){place(o,250-rr(0,60),true);o.op=0}
      }
      const fe=Math.hypot(o.x/vis(o.z)/(W/2),o.y/vis(o.z)/(H/2))/1.4142,et=Math.max(0,Math.min(1,(fe-C_EDGE0)/(1-C_EDGE0))),edge=1-(1-EDGE_MIN)*et*et*(3-2*et);   /* 모서리일수록 작게 (가장자리 영역 최대 EDGE_MIN 배) */
      const tsc=o.hv||isSel?(isSel?1:HOVS):Math.min(edge,1.25*vis(o.z));      /* 가까이 올수록 커지는 정도도 제한 (화면에서 최대 1.25배) */o.sc+=(tsc-o.sc)*.12;
      let ot=isSel||o.hv?1:fadeZ(o.z);
      if(sel&&!isSel)ot*=.18;
      o.op+=(ot-o.op)*.12;
      const s=o.el.style;
      s.transform=`translate3d(${(W/2+o.x-cw/2).toFixed(1)}px,${(H/2+o.y-ch/2).toFixed(1)}px,${o.z.toFixed(1)}px) rotateX(${o.ax.toFixed(2)}deg) rotateY(${o.ay.toFixed(2)}deg) rotateZ(${o.az.toFixed(2)}deg) scale(${o.sc.toFixed(3)})`;
      s.opacity=o.op.toFixed(3);s.zIndex=String(Math.round(o.z+2000)+(o.hv?6000:0)+(isSel?9000:0));
      s.setProperty('--s',(o.sc/Math.max(.2,vis(o.z))).toFixed(3));      /* 라벨은 원근 크기까지 보정해서 항상 같은 크기 */
    }
    for(const d of D){
      d.x+=d.vx*dt;d.y+=d.vy*dt;d.z+=(28*d.vzf*FLY+tv)*dt;
      const f=vis(d.z),ex=d.x/f,ey=d.y/f;
      if(Math.abs(ex)>W/2+d.r+40||Math.abs(ey)>H/2+d.r+40||d.z>ZMAX){place(d,ZMIN+rr(0,60))}
      else if(d.z<ZMIN){place(d,250-rr(0,60),true)}
      const st=d.el.style,fo=Math.max(0,Math.min(1,(ZMAX-d.z)/260));
      st.transform=`translate3d(${(W/2+d.x-d.r/2).toFixed(1)}px,${(H/2+d.y-d.r/2).toFixed(1)}px,${d.z.toFixed(1)}px)`;
      st.opacity=(fadeZ(d.z)*fo*d.a*(.55+.45*Math.sin(t/1000*d.tw+d.ph))*(sel?.25:1)).toFixed(3);st.zIndex=String(Math.round(d.z+2000));
    }
    requestAnimationFrame(frame);
  }
  requestAnimationFrame(frame);
  document.addEventListener('visibilitychange',()=>{if(document.hidden)running=false;else if(!running){running=true;last=performance.now();requestAnimationFrame(frame)}});
  /* 클릭: 선택한 사진이 가운데로 와서 정면으로 멈추고, 나머지는 흐려진 뒤 상세보기 */
  field.addEventListener('click',e=>{
    if(dragged){dragged=false;return}
    if(!hov||sel)return;
    const o=hov,c=o.el;sel=o;o.hv=false;c.classList.remove('hv');
    setTimeout(()=>{
      if(sel!==o)return;
      const r=c.getBoundingClientRect(),me={cx:r.left+r.width/2,cy:r.top+r.height/2,w:r.width,h:r.height};
      openLB(list,o.k,c.querySelector('img'));
      if(growGhost&&growRect){
        const L=me.cx-me.w/2,T=me.cy-me.h/2;
        growGhost.style.left=L+'px';growGhost.style.top=T+'px';growGhost.style.width=me.w+'px';growGhost.style.height=me.h+'px';
        growGhost.style.transform='rotate(0deg)';growGhost._rot=0;
        growRect={left:L,top:T,width:me.w,height:me.h};
      }
    },820);
  },true);                                            /* 위에서 기존 click 을 캡처 단계에서 막았으므로 이것도 캡처 단계로 */
  if(typeof lb!=='undefined')new MutationObserver(()=>{if(sel&&!lb.classList.contains('open')&&performance.now()-(sel.t0||0)>0){const o=sel;sel=null;o.el.classList.remove('hv');place(o,ZMIN+rr(0,60));o.op=0;o.sc=1;recycle(o)}}).observe(lb,{attributes:true,attributeFilter:['class']});
})();

/* 메인 타입 C (흐르는 책장): 사진들이 한 방향으로 비스듬히 겹쳐 있고 왼쪽으로 천천히 흘러감
   선택: js/main-config.js 의 type:'C'  (테스트용: 주소 뒤에 ?type=C)
   얇은 판처럼 사선으로 쌓여 있고, 마우스를 올리면 그 사진만 넓게 펼쳐지며 양쪽 사진이 밀려남(흐름은 잠시 멈춤), 클릭하면 상세보기
   조작: 휠 / 좌우 끌기 / 좌우 방향키 = 흐르는 속도·방향 조절 */
(function(){
  const M=window.__mf;if(!M)return;
  const C=window.MF_CFG||{};
  let saved='';try{saved=localStorage.getItem('mfType')||''}catch(e){}
  const type=String(new URLSearchParams(location.search).get('type')||saved||C.type||'A').trim().toUpperCase();
  if(type!=='C')return;
  const {field,list,cards,pool,gone}=M,N=cards.length;if(!N)return;
  const TILT=C.coverTilt??38,STEP=C.coverStep??.3,PAUSE=C.coverPause??1.6,MOVE=C.coverMove??.9,SPD=C.coverSpeed??1,DARK=C.coverDark??.25,HZ=C.coverHover??1.69,SLOPEC=C.coverSlope!=null?C.coverSlope*Math.PI/180:null,SKEW=(C.coverSkew??26)*Math.PI/180,HSW=.82;
  let W=field.clientWidth,H=field.clientHeight,cw=0,ch=0,gap=0,L=N;
  field.classList.add('mf-space','mf-cover');field.style.touchAction='none';field.style.perspective='none';
  ['pointerdown','pointermove','pointerup','pointercancel','click'].forEach(t=>field.addEventListener(t,e=>e.stopPropagation(),true));
  let sqw=.82,stp=20,SLOPE=.47;
  const size=()=>{W=field.clientWidth;H=field.clientHeight;ch=Math.min(H*.21,220);cw=ch*1.5;sqw=.82;gap=cw*sqw*.1*(STEP/.3);
    SLOPE=SLOPEC!=null?SLOPEC:Math.atan(H/W*.95);                /* 사선이 화면 모서리에서 모서리까지 이어지도록 */
    stp=Math.max(10,gap,W*1.35/(N*Math.cos(SLOPE)));            /* 사진 수가 부족하면 간격을 늘려서라도 브라우저 끝까지 채움 */
    L=N;                                                    /* 사선 한 줄에 모든 사진 */
    cards.forEach((c,i)=>{c.style.width=cw+'px';c.style.height=ch+'px';c.style.setProperty('--s','1');if(i>=L){c.style.opacity='0';c.style.pointerEvents='none'}})};
  size();addEventListener('resize',size);
  const wrapL=d=>((d+L/2)%L+L)%L-L/2;                      /* 가운데를 기준으로 좌우에 사진을 배치하는 고리 */
  let pos=0,wv=0,mv=null,rest=0,hk=-1,drag=null,dragged=false,ppx=-1e4,ppy=-1e4;
  const open=()=>!!document.querySelector('#all.open,#vid.open,#lb.open,#pw.open');
  const prevd=new Array(N).fill(null);
  /* 삭제됐거나 한 바퀴 돌아 다시 나타나는 사진은 새 사진으로 교체 */
  const fresh=k=>{
    const used=new Set(list.map(x=>x&&x.path)),c=pool.filter(x=>!used.has(x.path)&&!gone.has(x.path));
    if(c.length){const q=c[(Math.random()*c.length)|0];list[k]=q;cards[k].querySelector('img').src=q.th}
  };
  const fix=k=>{const p=list[k];if(p&&!gone.has(p.path))return;fresh(k);if(list[k]&&gone.has(list[k].path))cards[k].style.display='none'};
  let wlock=0,wacc=0;
  addEventListener('wheel',e=>{
    if(e.target.closest('#all,#vid,#lb,#pw')||document.body.style.overflow==='hidden')return;
    e.stopPropagation();
    const dl=Math.abs(e.deltaX)>Math.abs(e.deltaY)?e.deltaX:e.deltaY,now=performance.now();
    if(drag||now<wlock)return;wacc=(wacc*dl<0?0:wacc)+dl;                 /* 스크롤하는 만큼 흐름이 이어서 움직임 (한 눈금 = 사진 한 장, 계속 돌리면 계속 이동) */
    if(Math.abs(wacc)<40)return;const n=wacc>0?1:-1;wacc=0;wlock=now+90;
    mv={a:pos,b:(mv?mv.b:Math.round(pos))+n,t:0,d:.42,o:1};rest=0;
  },{capture:true,passive:true});
  addEventListener('keydown',e=>{
    if(open()||/INPUT|TEXTAREA/.test((e.target||{}).tagName||''))return;
    if(e.key==='ArrowRight')wv=Math.min(14,wv+5);else if(e.key==='ArrowLeft')wv=Math.max(-14,wv-5);
  });
  addEventListener('pointerdown',e=>{
    if(e.button>0||open()||!e.target.closest||!e.target.closest('#mf'))return;
    drag={x:e.clientX,y:e.clientY,py:e.clientY,p:pos,px:e.clientX,pt:performance.now(),moved:false,v:0,card:(hk>=0&&inside(gg[hk],e.clientX,e.clientY))?cards[hk]:topAt(e.clientX,e.clientY)};dragged=false;
  },true);
  let mt=0;
  addEventListener('pointermove',e=>{
    ppx=e.clientX;ppy=e.clientY;mt=performance.now();
    if(!drag)return;const dx=e.clientX-drag.x,dy=e.clientY-drag.y,al=(dx*Math.cos(SLOPE)-dy*Math.sin(SLOPE));
    if(!drag.moved&&Math.hypot(dx,dy)>6){drag.moved=true;field.style.cursor='grabbing'}
    if(!drag.moved)return;
    if(drag.card){drag.lift=true;field.style.cursor='grabbing';return}      /* 사진을 잡고 끌면 사진 한 장이 따라와서 놓은 자리로 이동 */
    pos=drag.p-al/stp;wv=0;mv=null;rest=0;
    const t=performance.now(),dt=Math.max(.008,(t-drag.pt)/1000);drag.v=drag.v*.6+(-((e.clientX-drag.px)*Math.cos(SLOPE)-(e.clientY-drag.py)*Math.sin(SLOPE))/stp/dt)*.4;drag.px=e.clientX;drag.py=e.clientY;drag.pt=t;
  },{capture:true,passive:true});
  const act=c=>{                                           /* 클릭: 상세보기 */
    if(!c||open())return;
    const k=+c.dataset.k,r=c.getBoundingClientRect();openLB(list,k,c.querySelector('img'));
    if(growGhost&&growRect){growGhost.style.left=r.left+'px';growGhost.style.top=r.top+'px';growGhost.style.width=r.width+'px';growGhost.style.height=r.height+'px';growGhost.style.transform='rotate(0deg)';growGhost._rot=0;growRect={left:r.left,top:r.top,width:r.width,height:r.height}}
  };
  const end=()=>{if(!drag)return;const d=drag;drag=null;field.style.cursor='';
    if(!d.moved){act(d.card);return}
    if(d.lift){const a=+d.card.dataset.k,t=tgt();reorder(a,t);drop={k:t,x:ppx,y:ppy,q:1};if(hk>=0)cards[hk].classList.remove('hov');hk=-1;hl=t;hS=gP<.01?0:pcur[t]/Math.max(.2,gP);lastH=performance.now()+1500;      /* 놓은 사진 기준으로 앞뒤가 벌어짐 */
    dragged=true;setTimeout(()=>{dragged=false},60);return}
    dragged=true;setTimeout(()=>{dragged=false},60);if(performance.now()-d.pt<90)wv=Math.max(-14,Math.min(14,d.v))};
  addEventListener('pointerup',end,true);addEventListener('pointercancel',end,true);
  const lv=()=>{ppx=ppy=-1e4};document.documentElement.addEventListener('mouseleave',lv);addEventListener('blur',lv);
  document.addEventListener('pointerout',e=>{if(!e.relatedTarget)lv()});
  let drop=null;
  const tgt=()=>{const dd=((ppx-W/2)*Math.cos(SLOPE)-(ppy-H/2)*Math.sin(SLOPE))/stp;return ((Math.round(pos+dd)%N)+N)%N};
  const reorder=(a,t)=>{                                   /* a 번 자리의 사진을 t 번 자리로 끼워 넣음 (사이 사진은 한 칸씩 밀림) */
    if(a===t)return;const tmp=list[a];let k=a;const st=((t-a+N)%N)<=N/2?1:-1;
    while(k!==t){const n=(k+st+N)%N;list[k]=list[n];k=n}list[t]=tmp;
    for(let i=0,k2=a;;i++){const q=list[k2];if(q)cards[k2].querySelector('img').src=q.th;if(k2===t)break;k2=(k2+st+N)%N}
  };
  const gg=[];for(let i=0;i<N;i++)gg.push({x:-1e5,y:0,w:0,h:0,z:0});                  /* 사진별 마지막으로 그려진 평행사변형 (좌표 계산으로 직접 판정) */
  const inside=(g,X,Y)=>Math.abs(X-g.x)<=g.w&&Math.abs(Y-g.y-Math.tan(SKEW)*(X-g.x))<=g.h;
  const topAt=(X,Y)=>{let best=-1,bz=-1e9;for(let i=0;i<N;i++){if(cards[i].style.display==='none')continue;const g=gg[i];if(g.z>bz&&inside(g,X,Y)){bz=g.z;best=i}}return best>=0?cards[best]:null};
  const pick=()=>{
    if(open()||ppx<0)return -1;
    if(drag)return drag.lift?tgt():drag.moved?hk:-1;       /* 끄는 사진이 놓일 자리를 기준으로 앞뒤가 벌어짐 */                       /* 잡고 끄는 동안에는 잡은 사진이 그대로 커진 채 따라옴 */
    if(mv&&hk<0)return -1;                                 /* 움직이는 동안에는 오버 안 잡음 (멈췄을 때만) */
    if(hk>=0&&cards[hk].style.display!=='none'&&inside(gg[hk],ppx,ppy))return hk;
    if(performance.now()-mt>220)return -1;                 /* 마우스가 가만히 있는데 사진이 밀려오거나 흘러와 닿는 경우는 오버로 보지 않음 */
    let best=-1,bz=-1e9;for(let i=0;i<N;i++){if(cards[i].style.display==='none')continue;const g=gg[i];if(g.z>bz&&inside(g,ppx,ppy)){bz=g.z;best=i}}
    return best;
  };
  const gtag=document.createElement('div');gtag.className='mf-gtag';gtag.innerHTML='<b></b><b></b>';document.body.appendChild(gtag);
  const gtb=gtag.querySelectorAll('b');
  const ctag=document.createElement('div');ctag.className='mf-gtag';ctag.innerHTML='<b></b><b></b>';document.body.appendChild(ctag);
  const ctb=ctag.querySelectorAll('b');let ck=-1,ca=0;
  let hl=-1,gP=0,lastH=-1e9;const PUSH=C.coverPush??.55;                /* 마지막으로 오버한 사진 / 이웃이 밀리는 정도(전체) */
  const IDLE=C.coverIdleGap??0;                              /* 오버 안 했을 때 중앙 양옆 간격 (오버하면 확대 + 벌어짐) */
  const hs=new Array(N).fill(0),hE=new Array(N).fill(0),pcur=new Array(N).fill(0);let hS=0;                            /* 사진별 확대 정도 (0~1, 부드럽게) */
  let last=performance.now(),mx=0,my=0,ox=0,oy=0;
  addEventListener('pointermove',e=>{mx=e.clientX/innerWidth-.5;my=e.clientY/innerHeight-.5},{passive:true,capture:true});
  (function frame(t){
    const dt=Math.min(.05,(t-last)/1000);last=t;
    const nk=pick();
    if(nk!==hk){
      if(hk>=0)cards[hk].classList.remove('hov');hk=nk;
      if(hk>=0){hS=(gP<.01||(drag&&drag.lift))?0:pcur[hk]/Math.max(.2,gP);cards[hk].classList.add('hov');const p=list[hk];if(p&&M.decode){M.decode(gtb[0],p.date||'',48,0);M.decode(gtb[1],p.dev||'',48,140)}}
    }
    if(hk>=0){hl=hk;lastH=t}
    const hold=hk>=0||t-lastH<350;                        /* 오버가 풀려도 잠깐은 벌어진 배치 유지 (옆 사진으로 옮겨갈 때 밑에서 사진이 밀려와 엉뚱한 사진이 잡히는 것 방지) */
    gP+=((hold?1:0)-gP)*(1-Math.exp(-dt*(hold?5:3)));if(gP<.003&&!hold){gP=0;hl=-1;hS=0}
    /* 멈췄다 → 한 장 이동 → 멈췄다 → 이동 */
    wv*=Math.exp(-dt*2.2);if(Math.abs(wv)<.01)wv=0;
    const busy=hold||drag||open()||wv!==0;
    if(drag){mv=null;rest=0}
    else if(wv!==0){pos+=wv*dt;mv=null;rest=0}
    else if(mv){mv.t+=dt;const q=Math.min(1,mv.t/mv.d),e=mv.o?1-Math.pow(1-q,3):(q<.5?4*q*q*q:1-Math.pow(-2*q+2,3)/2);pos=mv.a+(mv.b-mv.a)*e;if(q>=1){pos=mv.b;mv=null;rest=0}}
    else if(!busy){
      if(Math.abs(pos-Math.round(pos))>.002)mv={a:pos,b:Math.round(pos),t:0,d:.5};            /* 조작 후에는 가까운 사진 자리에 맞춰 멈춤 */
      else{rest+=dt;if(rest>=PAUSE)mv={a:pos,b:pos+1,t:0,d:MOVE}}
    }else rest=0;
    const hdl=hl>=0?wrapL(hl-pos):0;
    const cy=H/2,cs=Math.cos(SLOPE),sn=Math.sin(SLOPE),tk=Math.tan(SKEW);let hx=0,hy=0,hw=0,hh=0,cI=-1,cw2=0,ch2=0,cx2=0,cy2=0;
    for(let i=0;i<N;i++){
      const el=cards[i];
      if(i>=L)continue;
      const d=wrapL(i-pos);
      if(prevd[i]!==null&&d-prevd[i]>L/2){fresh(i)}else if(prevd[i]!==null&&prevd[i]-d>L/2){fresh(i)}      /* 한 바퀴 돌아 반대편에서 나타날 때 새 사진 */
      prevd[i]=d;fix(i);
      const K=Math.max(stp,cw*sqw*(HZ+1)/2*.9/cs-stp+stp*.15)*(PUSH/.55),R=1,sq=1,sm=v=>{const q=Math.min(1,Math.abs(v)/R);return (v<0?-1:1)*K/sq*q*q*(3-2*q)},pf=v=>v===0?0:sm(v);
      const dh=hl>=0?d-wrapL(hl-pos):0;let hT=pf(dh)+hS;if(gP<.01)hE[i]=hT;else hE[i]+=(hT-hE[i])*(1-Math.exp(-dt*6));const pu=pf(d)*IDLE*(1-gP)+hE[i]*gP;pcur[i]=pu;      /* 정중앙(또는 오버된) 사진 기준으로 양쪽이 벌어짐. 마지막 항: 오버된 사진이 손 밑에서 움직이지 않게 */
      const s=d*stp+pu,x=s*cs,y=-s*sn,sx=Math.min(1,Math.abs(x)/(W/2));      /* 사선(왼쪽 아래 → 오른쪽 위) 위의 위치 */
      const target=i===hk&&!(drag&&drag.lift)?1:0;hs[i]+=(target-hs[i])*(1-Math.exp(-dt*(target?5:3)));
      const h=hs[i];      /* 정중앙에 온 사진도 오버된 것처럼 커짐 */
      const sc=1+(HZ-1)*h,sw=sqw;      /* 왼쪽 아래(가까운 쪽)는 크고 오른쪽 위(먼 쪽)는 작게 */
      const px=W/2+x,py=cy+y;{const g=gg[i];g.x=px;g.y=py;g.w=cw*sw*sc/2;g.h=ch*sc/2;g.z=1000-Math.round(d*10)}
      el.style.transform=`translate(${(px-cw/2).toFixed(1)}px,${(py-ch/2).toFixed(1)}px) skewY(${(SKEW*180/Math.PI).toFixed(2)}deg) scale(${(sw*sc).toFixed(3)},${sc.toFixed(3)})`;
      if(Math.abs(d)<.01){cI=i;cw2=cw*sw*sc/2;ch2=ch*sc/2;cx2=px-cw2;cy2=py+ch2-cw2*tk}
      if(i===hl){hw=cw*sw*sc/2;hh=ch*sc/2;hx=px-hw;hy=py+hh-hw*tk}      /* 오버된 사진의 왼쪽 아래 꼭짓점 */
      if(drag&&drag.lift&&drag.card===el){el.style.transform=`translate(${(ppx-cw/2).toFixed(1)}px,${(ppy-ch/2).toFixed(1)}px) skewY(${(SKEW*180/Math.PI).toFixed(2)}deg) scale(${(sw*HZ).toFixed(3)},${HZ})`;el.style.zIndex='6000'}
      else if(drop&&drop.k===i){const q=drop.q*drop.q,X=px*(1-q)+drop.x*q,Y=py*(1-q)+drop.y*q;el.style.transform=`translate(${(X-cw/2).toFixed(1)}px,${(Y-ch/2).toFixed(1)}px) skewY(${(SKEW*180/Math.PI).toFixed(2)}deg) scale(${(sw*sc).toFixed(3)},${sc.toFixed(3)})`}
      el.style.opacity='1';const br=1-(1-DARK)*Math.min(1,sx)*(1-h);el.style.filter=br>.995?'':`brightness(${br.toFixed(3)})`;      /* 좌우로 멀어질수록 어두워짐 (투명도 X) */
      if(!(drag&&drag.lift&&drag.card===el))el.style.zIndex=String(1000-Math.round(d*10)+(drop&&drop.k===i?3000:0));      /* 한 방향으로만 겹침 (왼쪽 아래가 위), 커진 사진도 순서 그대로 (마우스 아웃 때 튀지 않게) */el.style.pointerEvents='auto';
    }
    /* 날짜 / 기종 라벨: 오버된 사진의 왼쪽 아래에 걸쳐서 (기울어지지 않은 글자) */
    if(drop){drop.q-=dt/.28;if(drop.q<=0)drop=null}
    const rested=false&&!mv&&wv===0&&!drag&&!open()&&hk<0&&gP<.02&&cI>=0&&Math.abs(pos-Math.round(pos))<.003;
    if(rested&&cI!==ck){ck=cI;const p=list[ck];if(p&&M.decode){M.decode(ctb[0],p.date||'',48,0);M.decode(ctb[1],p.dev||'',48,140)}}
    ca+=((rested?1:0)-ca)*(1-Math.exp(-dt*(rested?6:12)));if(!rested&&ca<.01)ck=-1;
    if(ca>.003){ctag.style.setProperty('--gl',(cw2*2*.07)+'px');ctag.style.transform='translate('+cx2+'px,'+cy2+'px)';ctag.style.opacity=String(Math.min(1,ca))}else ctag.style.opacity='0';
    if(hl>=0&&hk>=0&&!(drag&&drag.lift)){
      gtag.style.setProperty('--gl',(hw*2*.07)+'px');gtag.style.transform='translate('+hx+'px,'+hy+'px)';gtag.style.opacity=String(Math.min(1,hs[hl]*1.6))}
    else gtag.style.opacity='0';
    requestAnimationFrame(frame);
  })(last);
})();

/* 메인 타입 D (지구본): 구 표면에 작은 썸네일이 붙어 천천히 돌아감
   순수 HTML5 Canvas 2D + 바닐라 JS 만 사용 (WebGL / Three.js / Pixi.js 등 라이브러리 없음)
   선택: js/main-config.js 의 type:'D'  (테스트용: 주소 뒤에 ?type=D)
   조작: 마우스 오버 = 그 사진이 튀어나오며 확대(회전 잠시 멈춤), 클릭 = 상세보기, 끌기 = 구 돌리기, 휠 = 확대/축소 */
(function(){
  const M=window.__mf;if(!M)return;
  const C=window.MF_CFG||{};
  let saved='';try{saved=localStorage.getItem('mfType')||''}catch(e){}
  const type=String(new URLSearchParams(location.search).get('type')||saved||C.type||'A').trim().toUpperCase();
  if(type!=='D')return;
  const {field,list,pool,gone}=M;
  const SPIN=C.globeSpeed??.12,COUNT=Math.max(12,C.globeCount??180),RF=C.globeRadius??.36,SZ=C.globeSize??1;
  field.classList.add('mf-globe');
  ['pointerdown','pointermove','pointerup','pointercancel','click'].forEach(t=>field.addEventListener(t,e=>e.stopPropagation(),true));
  const cv=document.createElement('canvas');cv.className='mf-globe-cv';field.appendChild(cv);
  const g=cv.getContext('2d');
  const tag=document.createElement('div');tag.className='mf-gtag';tag.innerHTML='<b></b><b></b>';document.body.appendChild(tag);
  const tb=tag.querySelectorAll('b');
  /* 사진 목록: 메인 목록 + 나머지 풀에서 COUNT 장 */
  const seen=new Set(),ph=[];
  for(const p of list.concat(pool)){if(!p||seen.has(p.path)||gone.has(p.path))continue;seen.add(p.path);ph.push(p);if(ph.length>=COUNT)break}
  const n=ph.length;
  const load=p=>{const im=new Image();im.decoding='async';im.src=p.th;return im};
  const imgs=ph.map(load);
  /* 피보나치 구 분포 */
  const pts=ph.map((_,i)=>{const y=1-2*(i+.5)/n,r=Math.sqrt(1-y*y),t=i*2.399963229728653;return {x:Math.cos(t)*r,y,z:Math.sin(t)*r,h:0}});
  let W=0,H=0,dpr=1,R=300,cx=0,cy=0,zoom=1;
  const resize=()=>{dpr=Math.min(2,devicePixelRatio||1);W=field.clientWidth;H=field.clientHeight;cv.width=Math.round(W*dpr);cv.height=Math.round(H*dpr);R=Math.min(W,H)*RF;cx=W/2;cy=H/2+4};
  resize();addEventListener('resize',resize);
  let ay=0,ax=-.32,vy=0,vx=0,gS=1,fg='#000',fgT=0,hov=-1,mx=-1e4,my=-1e4,mt=0,drag=null;
  const open=()=>!!document.querySelector('#all.open,#vid.open,#lb.open,#pw.open');
  /* 이벤트 */
  const rel=e=>{const r=cv.getBoundingClientRect();return [e.clientX-r.left,e.clientY-r.top]};
  addEventListener('pointermove',e=>{
    [mx,my]=rel(e);mt=performance.now();
    if(!drag)return;
    const dx=e.clientX-drag.x,dy=e.clientY-drag.y;
    if(!drag.moved&&Math.hypot(dx,dy)>6){drag.moved=true;cv.style.cursor='grabbing'}
    if(!drag.moved)return;
    ay=drag.ay+dx/R*1.1;ax=Math.max(-1.2,Math.min(1.2,drag.ax-dy/R*1.1));
    const t=performance.now(),dt=Math.max(.008,(t-drag.pt)/1000);
    vy=vy*.6+((e.clientX-drag.px)/R*1.1/dt)*.4;vx=0;drag.px=e.clientX;drag.pt=t;
  },{capture:true,passive:true});
  addEventListener('pointerdown',e=>{
    if(e.button>0||open()||!e.target.closest||!e.target.closest('#mf'))return;
    drag={x:e.clientX,y:e.clientY,ay,ax,px:e.clientX,pt:performance.now(),moved:false,k:hov,hp:hp};vy=0;
  },true);
  let lastEl=null,hideK=-1;
  const act=k=>{
    if(k<0||open())return;
    const q=pts[k],pr=proj[k];if(!pr)return;
    if(lastEl)lastEl.remove();
    const sz=pr.size,el=document.createElement('img');el.src=ph[k].th;el.draggable=false;
    const r=cv.getBoundingClientRect();
    el.style.cssText='position:fixed;margin:0;object-fit:cover;pointer-events:none;opacity:0;z-index:1;left:'+(r.left+pr.sx-sz/2)+'px;top:'+(r.top+pr.sy-sz/2)+'px;width:'+sz+'px;height:'+sz+'px';
    document.body.appendChild(el);lastEl=el;
    let done=false;
    const go=()=>{
      if(done)return;done=true;hideK=k;
      openLB(ph,k,el);
      /* 기울어진 구 위의 모양 그대로에서 시작해 반듯하게 펼쳐지며 커짐 */
      const g=growGhost;if(g&&g.animate){
        g.style.left=(r.left+pr.sx-sz/2)+'px';g.style.top=(r.top+pr.sy-sz/2)+'px';g.style.width=sz+'px';g.style.height=sz+'px';
        growRect={left:r.left+pr.sx-sz/2,top:r.top+pr.sy-sz/2,width:sz,height:sz};
        const m='matrix('+(pr.ux/sz)+','+(pr.uy/sz)+','+(pr.vx/sz)+','+(pr.vy/sz)+',0,0)';
        g.style.transformOrigin='50% 50%';g.style.transform=m;
        g.animate([{transform:m},{transform:'none'}],{duration:720,easing:'cubic-bezier(.2,.7,.2,1)',fill:'forwards'})}};
    if(el.complete&&el.naturalWidth)go();else{el.onload=go;el.onerror=go}
  };
  new MutationObserver(()=>{const l=document.getElementById('lb');if(l&&!l.classList.contains('open')){mx=my=-1e4;hideK=-1;const e=lastEl;lastEl=null;if(e)setTimeout(()=>e.remove(),400)}}).observe(document.getElementById('lb'),{attributes:true,attributeFilter:['class']});
  const end=()=>{if(!drag)return;const d=drag;drag=null;cv.style.cursor='';
    if(!d.moved){if(d.hp&&d.hp.pe&&window.__openPerson&&window.__openPerson(d.hp.pe.id))return;act(hov);return}
    if(performance.now()-d.pt>90)vy=0;vy=Math.max(-3,Math.min(3,vy))};
  addEventListener('pointerup',end,true);addEventListener('pointercancel',end,true);
  addEventListener('wheel',e=>{
    if(e.target.closest('#all,#vid,#lb,#pw')||document.body.style.overflow==='hidden')return;
    e.stopPropagation();zoom=Math.max(.6,Math.min(1.5,zoom*Math.exp(-e.deltaY*.0012)));
  },{capture:true,passive:true});
  const lv=()=>{mx=my=-1e4};document.documentElement.addEventListener('mouseleave',lv);addEventListener('blur',lv);
  document.addEventListener('pointerout',e=>{if(!e.relatedTarget)lv()});
  /* 별 파티클 (B 타입과 같은 개수 설정 dots) */
  const rr=(a,b)=>a+Math.random()*(b-a),sg=()=>Math.random()<.5?-1:1;
  const stars=Array.from({length:Math.max(0,C.dots??110)},()=>({x:Math.random(),y:Math.random(),vx:sg()*rr(3,10),vy:sg()*rr(3,10),r:(Math.pow(Math.random(),2)*4+2)/2,a:rr(.45,1),ph:rr(0,6.28),tw:rr(.8,2.6)}));
  /* 플렉서스: 구 바깥을 감싸는 점들과 그 사이 선 (main-config.js 의 globeLines, 0 이면 없음) */
  const NSH=Math.max(0,C.globeLines??70),LD=.7;
  const sh=Array.from({length:NSH},()=>{const u=rr(-1,1),t=rr(0,6.2832),r=Math.sqrt(1-u*u),m=rr(1.12,1.4);return {x:Math.cos(t)*r*m,y:u*m,z:Math.sin(t)*r*m,p:null,near:-1,ph:rr(0,6.28),f:rr(.4,.9),w:rr(.04,.09)}});
  sh.forEach(a=>{let b=9,bk=-1;pts.forEach((q,k)=>{const dd=Math.hypot(a.x-q.x*1.0,a.y-q.y,a.z-q.z);if(dd<b){b=dd;bk=k}});a.near=bk});
  const pairs=[];for(let i=0;i<NSH;i++)for(let j=i+1;j<NSH;j++){const a=sh[i],b=sh[j],dd=Math.hypot(a.x-b.x,a.y-b.y,a.z-b.z);if(dd<LD)pairs.push([i,j,dd])}
  /* 인물 노드: 플렉서스 점 몇 개가 동그란 인물 썸네일로 바뀜 (people.js, globePeople = 최대 개수, 0 이면 없음) */
  const NPPL=C.globePeople??7,pimg={};let hp=null,pInit=false;
  const pface=p=>pimg[p.id]||(pimg[p.id]=Object.assign(new Image(),{src:encodeURI(p.face)}));
  const pickPeople=()=>{
    sh.forEach(a=>{a.pe=null;a.he=0;a.hit=null});
    const all=((window.PEOPLE&&window.PEOPLE.people)||[]).filter(p=>!p.h&&p.face&&p.n>0);
    const m=Math.min(all.length,NPPL);if(!m)return;
    for(let i=all.length-1;i>0;i--){const j=(Math.random()*(i+1))|0;[all[i],all[j]]=[all[j],all[i]]}
    const idx=sh.map((_,i)=>i);for(let i=idx.length-1;i>0;i--){const j=(Math.random()*(i+1))|0;[idx[i],idx[j]]=[idx[j],idx[i]]}
    const chosen=[];for(const i of idx){if(chosen.length>=m)break;if(chosen.every(c=>Math.hypot(sh[c].x-sh[i].x,sh[c].y-sh[i].y,sh[c].z-sh[i].z)>.7))chosen.push(i)}
    for(const i of idx){if(chosen.length>=m)break;if(!chosen.includes(i))chosen.push(i)}
    chosen.forEach((i,k)=>{sh[i].pe=all[k];pface(all[k])})};
  /* 년도별 팝: 같은 년도의 사진들이 구 중심에서 바깥으로 잠깐 튀어나왔다 들어감 (globePop = 평균 간격 초, 0 이면 없음) */
  const POP=C.globePop??2.2,yr=ph.map(p=>String(p.date||'').slice(0,4)||'?'),years=[...new Set(yr)],pops=[];
  const fl=new Float32Array(ph.length),rf=new Array(ph.length).fill(null);let rbusy=false;
  /* reload 버튼: 구에 붙은 사진을 모두 새 사진으로 (사라졌다가 새 사진으로 나타남) */
  window.__mfReload=()=>{
    if(rbusy)return true;
    const shown=new Set(ph.map(p=>p.path)),sh=a=>{for(let i=a.length-1;i>0;i--){const j=(Math.random()*(i+1))|0;[a[i],a[j]]=[a[j],a[i]]}return a};
    let fresh=sh(pool.filter(p=>p.th&&!shown.has(p.path)&&!gone.has(p.path)));
    if(fresh.length<n)fresh=fresh.concat(sh(pool.filter(p=>p.th&&shown.has(p.path)&&!gone.has(p.path))));
    if(!fresh.length)return false;
    pickPeople();
    rbusy=true;for(let k=0;k<n;k++){const p=fresh[k%fresh.length];rf[k]={t:-Math.random()*.8,p,im:load(p),w:0}}
    return true};
  let popT=1,gl=new Float32Array(n),gd=new Float32Array(n),gt=0;
  const GLN=C.globeGlint??1;
  /* 투영 */
  const proj=new Array(n).fill(null);
  const PERS=3.2;
  const rrect=(x,y,w,h,r)=>{g.beginPath();g.moveTo(x+r,y);g.arcTo(x+w,y,x+w,y+h,r);g.arcTo(x+w,y+h,x,y+h,r);g.arcTo(x,y+h,x,y,r);g.arcTo(x,y,x+w,y,r);g.closePath()};
  const rot=(x,y,z,ca,sa,cb,sb)=>{const x1=x*ca+z*sa,z1=-x*sa+z*ca;return [x1,y*cb-z1*sb,y*sb+z1*cb]};
  let last=performance.now(),hl=-1;
  (function frame(t){
    const dt=Math.min(.05,(t-last)/1000);last=t;
    if(--fgT<=0){fgT=40;try{fg=getComputedStyle(document.body).getPropertyValue('--fg').trim()||'#000'}catch(e){}}
    if(!pInit&&(window.PEOPLE||t>3000)){pInit=true;pickPeople()}          /* people.js 는 이 파일보다 늦게 읽힐 수 있어서 올 때까지 기다림 */
    hp=null;
    if(!drag&&!open()&&mx>-1e3){for(const a of sh){if(a.pe&&a.hit&&Math.hypot(mx-a.hit.x,my-a.hit.y)<=a.hit.r+3){hp=a;break}}}
    for(const a of sh)if(a.pe)a.he+=((a===hp?1:0)-a.he)*(1-Math.exp(-dt*10));
    /* 오버 판정: 마우스를 움직일 때만 새로 잡고, 이미 잡은 것은 마우스가 그 위에 있는 동안 유지 */
    if(!drag){
      let nh=-1;
      if(!open()&&mx>-1e3){
        const hit=k=>{const p=proj[k];if(!p||p.z<0)return false;const dx=mx-p.sx,dy=my-p.sy,det=p.ux*p.vy-p.uy*p.vx;if(!det)return false;
          const u=(dx*p.vy-dy*p.vx)/det,v=(-dx*p.uy+dy*p.ux)/det;return Math.abs(u)<=.5&&Math.abs(v)<=.5};
        if(hov>=0&&hit(hov))nh=hov;
        else if(performance.now()-mt<220){let bz=-9;for(let k=0;k<n;k++){if(hit(k)&&proj[k].z>bz){bz=proj[k].z;nh=k}}}
      }
      if(hp)nh=-1;
      if(nh!==hov){hov=nh;if(hov>=0){hl=hov;const p=ph[hov];if(M.decode){M.decode(tb[0],p.date||'',48,0);M.decode(tb[1],p.dev||'',48,140)}else{tb[0].textContent=p.date||'';tb[1].textContent=p.dev||''}}}
    }else if(drag.moved)hov=-1;
    gS+=((hov>=0||hp||drag||open()?0:1)-gS)*(1-Math.exp(-dt*(hov>=0?6:1.8)));
    if(!drag){ay+=(-SPIN*gS+vy)*dt;vy*=Math.exp(-dt*1.6);if(Math.abs(vy)<.002)vy=0}
    /* 그리기 */
    g.setTransform(dpr,0,0,dpr,0,0);g.clearRect(0,0,W,H);
    g.strokeStyle=fg;g.fillStyle=fg;
    for(const s of stars){
      s.x+=s.vx*dt/W;s.y+=s.vy*dt/H;if(s.x<-.02)s.x+=1.04;else if(s.x>1.02)s.x-=1.04;if(s.y<-.02)s.y+=1.04;else if(s.y>1.02)s.y-=1.04;
      g.globalAlpha=s.a*(.55+.45*Math.sin(t/1000*s.tw+s.ph));g.beginPath();g.arc(s.x*W,s.y*H,s.r,0,6.2832);g.fill()}
    const Rz=R*zoom,ca=Math.cos(ay),sa=Math.sin(ay),cb=Math.cos(ax),sb=Math.sin(ax);
    const persp=Rz*PERS;
        /* 구: 은은한 면 + 테두리 + 경위선 */
    g.globalAlpha=.05;g.beginPath();g.arc(cx,cy,Rz,0,6.2832);g.fill();
    g.globalAlpha=.28;g.lineWidth=1;g.beginPath();g.arc(cx,cy,Rz,0,6.2832);g.stroke();
    g.globalAlpha=.1;
    const ln=(f)=>{g.beginPath();let on=false;for(let i=0;i<=64;i++){const [x,y,z]=f(i/64*6.2832),[a,b,c]=rot(x,y,z,ca,sa,cb,sb);
        if(c>=0){const s=persp/(persp-c*Rz),px=cx+a*Rz*s,py=cy+b*Rz*s;if(!on){g.moveTo(px,py);on=true}else g.lineTo(px,py)}else on=false}g.stroke()};
    for(let k=0;k<6;k++){const th=k*Math.PI/6;ln(t=>[Math.cos(t)*Math.cos(th),Math.sin(t),Math.cos(t)*Math.sin(th)])}
    for(let k=-2;k<=2;k++){const y=k/3,r=Math.sqrt(1-y*y);ln(t=>[Math.cos(t)*r,y,Math.sin(t)*r])}
    g.globalAlpha=1;
    const sa2=Math.sin(ay*1.35),ca2=Math.cos(ay*1.35);
    const T=t/1000;
    for(const a of sh){const b=T*a.f+a.ph,br=1+a.w*Math.sin(b),ox=a.w*Math.sin(b*1.7+1),oy=a.w*Math.sin(b*1.3+2),oz=a.w*Math.sin(b*1.1+4);
      const [x,y,z]=rot(a.x*br+ox,a.y*br+oy,a.z*br+oz,ca2,sa2,cb,sb),s=persp/(persp-z*Rz);a.p={x:cx+x*Rz*s,y:cy+y*Rz*s,z,k:.65+.35*Math.sin(b*1.5)}}
    const links=front=>{
      g.lineWidth=1;g.fillStyle=fg;g.strokeStyle=fg;
      for(const [i,j,dd] of pairs){const a=sh[i].p,b=sh[j].p,zz=(a.z+b.z)/2;if((zz>=0)!==front)continue;
        g.globalAlpha=(1-dd/LD)*(front?.5:.2)*(.6+.4*(a.k+b.k));g.beginPath();g.moveTo(a.x,a.y);g.lineTo(b.x,b.y);g.stroke()}
      for(const a of sh){const q=proj[a.near];if(!q||(a.p.z>=0)!==front)continue;
        g.globalAlpha=front?.22:.1;g.beginPath();g.moveTo(a.p.x,a.p.y);g.lineTo(q.sx,q.sy);g.stroke()}
      for(const a of sh){if((a.p.z>=0)!==front)continue;
        if(a.pe){                                                            /* 동그란 인물 썸네일 (크지 않게, 누군지 알아볼 정도) */
          const r=(front?15:10)*(.85+.3*a.p.k)*(1+.55*a.he),im=pimg[a.pe.id];
          g.save();g.globalAlpha=front?.95:.35;g.beginPath();g.arc(a.p.x,a.p.y,r,0,6.2832);g.clip();
          if(im&&im.complete&&im.naturalWidth)g.drawImage(im,a.p.x-r,a.p.y-r,r*2,r*2);else{g.globalAlpha=.25;g.fill()}
          g.restore();
          g.globalAlpha=front?.9:.3;g.lineWidth=front?1.6:1;g.strokeStyle=fg;g.beginPath();g.arc(a.p.x,a.p.y,r+1.3,0,6.2832);g.stroke();
          a.hit=front?{x:a.p.x,y:a.p.y,r:r}:null;
          if(front&&a===hp){g.globalAlpha=1;g.fillStyle=fg;g.font='700 12px "Roboto Mono","Noto Sans KR",monospace';g.textAlign='center';g.fillText(a.pe.name||('인물 '+a.pe.id),a.p.x,a.p.y+r+16);g.textAlign='start'}
          continue}
        g.globalAlpha=(front?.85:.35)*(.5+.5*a.p.k);g.beginPath();g.arc(a.p.x,a.p.y,(front?2.2:1.6)*(.8+.4*a.p.k),0,6.2832);g.fill()}
      g.globalAlpha=1};
    if(POP>0&&years.length&&!open()){popT-=dt;if(popT<=0){popT=rr(.6,1.4)*POP;const y=years[(Math.random()*years.length)|0];if(!pops.some(o=>o.y===y))pops.push({y,t:0,d:rr(1.6,2.4)})}}
    const pe={};for(let i=pops.length-1;i>=0;i--){const o=pops[i];o.t+=dt;if(o.t>=o.d){pops.splice(i,1);continue}const u=o.t/o.d;pe[o.y]=Math.pow(Math.sin(Math.PI*u),2)}
    if(GLN>0){gt-=dt;if(gt<=0){gt=.1/GLN;for(let c=0;c<2;c++){const k=(Math.random()*n)|0;if(gd[k]<=0)gd[k]=rr(1.1,1.9)}}
      for(let k=0;k<n;k++)if(gd[k]>0){gl[k]+=dt;if(gl[k]>=gd[k]){gl[k]=0;gd[k]=0}}}
    if(rbusy){let live=0;
      for(let k=0;k<n;k++){const r=rf[k];if(!r){fl[k]=0;continue}live++;r.t+=dt;
        if(r.t<0){fl[k]=0;continue}
        if(r.t<.3){fl[k]=r.t/.3;continue}                 /* 하얗게 번쩍이며 올라감 */
        if(r.p){if(r.im.complete&&r.im.naturalWidth||r.t>3){if(r.im.naturalWidth){ph[k]=r.p;imgs[k]=r.im}r.p=null;r.t=.3}else{r.t=.3;fl[k]=1;continue}}   /* 가장 밝은 순간에 새 사진으로 */
        fl[k]=Math.max(0,1-(r.t-.3)/.55);if(r.t>=.85){fl[k]=0;rf[k]=null}}
      if(!live)rbusy=false}
    const base=Math.sqrt(4*Math.PI/n)*.84*SZ;       /* 단위 구 기준 썸네일 한 변 */
    const order=[];
    for(let k=0;k<n;k++){
      const p=pts[k];p.h+=((k===hov?1:0)-p.h)*(1-Math.exp(-dt*(k===hov?9:4.5)));
      const up=Math.abs(p.y)>.999?[1,0,0]:[0,1,0];
      /* 접평면의 동서/남북 방향 */
      let nx=-p.x*p.y,ny=1-p.y*p.y,nz=-p.z*p.y;let nl=Math.hypot(nx,ny,nz);
      if(nl<1e-4){nx=0;ny=0;nz=1;nl=1}nx/=nl;ny/=nl;nz/=nl;
      const ex=ny*p.z-nz*p.y,ey=nz*p.x-nx*p.z,ez=nx*p.y-ny*p.x;
      const pp=pe[yr[k]]||0,lift=1+.16*p.h+.13*pp;
      const [px,py,pz]=rot(p.x*lift,p.y*lift,p.z*lift,ca,sa,cb,sb);
      const [e1,e2]=rot(ex,ey,ez,ca,sa,cb,sb),[n1,n2]=rot(nx,ny,nz,ca,sa,cb,sb);
      const s=persp/(persp-pz*Rz),size=base*Rz*s*(1+1.1*p.h+.1*pp);
      proj[k]={sx:cx+px*Rz*s,sy:cy+py*Rz*s,z:pz,size,ux:e1*size,uy:e2*size,vx:n1*size,vy:n2*size,s};
      order.push(k);
    }
    order.sort((a,b)=>proj[a].z-proj[b].z);
    links(false);
    for(const k of order){
      if(k===hideK)continue;
      const q=proj[k],front=q.z>=0,h=pts[k].h;
      const a=front?(.55+.45*Math.min(1,q.z*1.6+.2)):.22;
      g.save();g.globalAlpha=Math.min(1,a+h);
      g.setTransform(dpr*q.ux/1,dpr*q.uy/1,dpr*q.vx/1,dpr*q.vy/1,dpr*q.sx,dpr*q.sy);
      rrect(-.5,-.5,1,1,.07);
      const im=imgs[k];
      if(im.complete&&im.naturalWidth){
        g.save();g.clip();
        const iw=im.naturalWidth,ih=im.naturalHeight,m=Math.min(iw,ih);
        g.drawImage(im,(iw-m)/2,(ih-m)/2,m,m,-.5,-.5,1,1);
        if(!front){g.fillStyle='#fff';g.globalAlpha=.35;g.fillRect(-.5,-.5,1,1)}
        if(fl[k]>0){g.fillStyle='#fff';g.globalAlpha=.97*fl[k];g.fillRect(-.5,-.5,1,1)}
        else if(front&&gd[k]>0){const e=Math.pow(Math.sin(Math.PI*gl[k]/gd[k]),2);g.fillStyle='#fff';g.globalAlpha=.55*e;g.fillRect(-.5,-.5,1,1)}
        g.restore();
      }else{g.globalAlpha=.15;g.fill()}
      g.restore();
    }
    links(true);g.globalAlpha=1;
    /* 라벨 */
    if(hl>=0&&proj[hl]){const q=proj[hl],r=cv.getBoundingClientRect();
      tag.style.opacity=hov>=0?'1':'0';
      const k=1/q.size,g=0;tag.style.setProperty('--gl',(q.size*.073)+'px');const ox=r.left+q.sx-.5*q.ux+(.5+g)*q.vx,oy=r.top+q.sy-.5*q.uy+(.5+g)*q.vy;
      tag.style.transformOrigin='0 0';tag.style.transform='matrix('+(q.ux*k)+','+(q.uy*k)+','+(q.vx*k)+','+(q.vy*k)+','+ox+','+oy+')'}
    else tag.style.opacity='0';
    if(hov<0&&pts[hl>=0?hl:0].h<.02)hl=-1;
    cv.style.cursor=drag&&drag.moved?'grabbing':(hov>=0||hp?'pointer':'grab');
    requestAnimationFrame(frame);
  })(last);
})();

/* reload 버튼 (B / C 타입): 보이는 사진을 모두 새 사진으로, 사진만 서서히 바뀜 */
(function(){
  const M=window.__mf;if(!M)return;
  const C=window.MF_CFG||{};let saved='';try{saved=localStorage.getItem('mfType')||''}catch(e){}
  const type=String(new URLSearchParams(location.search).get('type')||saved||C.type||'A').trim().toUpperCase();
  if(type!=='B'&&type!=='SPACE'&&type!=='C')return;
  const {list,cards,pool,gone}=M;let busy=false;
  const sh=a=>{for(let i=a.length-1;i>0;i--){const j=(Math.random()*(i+1))|0;[a[i],a[j]]=[a[j],a[i]]}return a};
  window.__mfReload=()=>{
    if(busy)return true;
    const shown=new Set(list.map(p=>p&&p.path));
    let fresh=sh(pool.filter(p=>p.th&&!shown.has(p.path)&&!gone.has(p.path)));
    if(fresh.length<list.length)fresh=fresh.concat(sh(pool.filter(p=>p.th&&shown.has(p.path)&&!gone.has(p.path))));
    if(!fresh.length)return false;
    busy=true;
    const jobs=cards.map(async(c,k)=>{
      const im=c.querySelector('img'),np=fresh[k%fresh.length];if(!im||!np||c.style.display==='none')return;
      const a1=im.animate([{opacity:1},{opacity:0}],{duration:380,delay:Math.random()*800,easing:'ease-in',fill:'forwards'});
      await a1.finished.catch(()=>{});
      list[k]=np;im.src=np.th;try{await im.decode()}catch(e){}
      const a2=im.animate([{opacity:0},{opacity:1}],{duration:520,easing:'ease-out',fill:'forwards'});
      await a2.finished.catch(()=>{});a2.cancel();a1.cancel()});
    Promise.all(jobs).then(()=>{busy=false});
    return true};
})();

/* 상세보기: 좌우로 넘길 때 사진과 함께 좋아요(별) / 휴지통 / 사진 수(1 / 60)도 같이 밀려나가고 같이 들어옴 */
(function(){
  if(typeof lb==='undefined'||typeof showLB!=='function')return;
  const orig=showLB;let tok=0;
  const els=()=>['.lbs','.lbd','.pic .t'].map(q=>lb.querySelector(q)).filter(e=>e&&getComputedStyle(e).display!=='none');
  showLB=function(dir){
    if(!dir){tok++;els().forEach(e=>e.getAnimations().forEach(a=>a.cancel()));return orig.apply(this,arguments)}
    const my=++tok,list=els(),im=lb.querySelector('.pic img'),vd=lb.querySelector('.pic video');
    list.forEach(e=>{e.getAnimations().forEach(a=>a.cancel());e.animate([{opacity:1,transform:'none'},{opacity:0,transform:'translateX('+(-dir*90)+'px)'}],{duration:240,easing:'ease-in',fill:'forwards'})});
    const r=orig.apply(this,arguments);
    /* 새 사진이 들어오기 시작하는 순간(사진에 새 애니메이션이 붙을 때)에 같이 들어옴 */
    const t0=performance.now();
    const go=()=>{
      if(my!==tok)return;
      const cur=vd.style.display==='none'?im:vd,now=performance.now()-t0;
      if(now>1800||(now>250&&cur.getAnimations().length)){
        const L=els();
        L.forEach(e=>{e.getAnimations().forEach(a=>a.cancel());
          const a=e.animate([{opacity:0,transform:'translateX('+(dir*90)+'px)'},{opacity:1,transform:'none'}],{duration:420,easing:'cubic-bezier(.2,.7,.2,1)',fill:'backwards'});
          a.onfinish=()=>{if(e.style.opacity==='0')e.style.opacity=''}});
        return}
      requestAnimationFrame(go)};
    requestAnimationFrame(go);
    return r};
})();
