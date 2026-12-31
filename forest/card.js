(() => {
  'use strict';
  const $=id=>document.getElementById(id);
  const {scenes,tracks,wishes}=window.GIFT;
  const params=new URLSearchParams(location.search);
  if(!params.has('scene')){
    const pathScene=location.pathname.split('/').pop().replace(/\.html$/i,'');
    if(scenes.some(s=>s.id===pathScene))params.set('scene',pathScene);
  }
  const card=$('card'), present=$('present'), touch=$('touch'), audio=$('audio');
  const motion=matchMedia('(prefers-reduced-motion: reduce)');
  const cue=$('cue');
  const random=list=>list[Math.floor(Math.random()*list.length)];
  const {to,from}=GiftShare.describe(params);
  GiftShare.apply(params);
  const sky=window.GiftSky?new GiftSky($('sky')):null;
  const requested=scenes.find(s=>s.id===params.get('scene'));
  let scene=requested||(params.get('scene')==='random'?random(scenes):scenes[0]);
  let opened=false, started=-1, currentWish=-1, timer=0;
  let musicOn=true, track, playlist=[], pausedByPage=false;
  let model, pair, frameId=0, lastFrame=-Infinity, assetsReady=false;
  let action=null,heartTimer=0,poseTimer=0;
  const pairLayer=$('pair').parentElement;
  let menuReady=false;
  if(to||from)card.classList.add('personal');
  if(to){
    $('address').textContent=to+'，亲启';
    $('dedication').textContent='致 '+to;
  }
  if(from)$('signature').textContent='—— '+from;
  function toast(text){
    clearTimeout(timer);
    $('notice').textContent=text;
    $('notice').classList.add('show');
    timer=setTimeout(()=>$('notice').classList.remove('show'),1800);
  }
  function chooseScene(next){
    scene=next;
    const src='assets/scenes/'+(scene.background||scene.id)+'.webp';
    card.dataset.scene=scene.id;
    $('view').src=src;
    card.style.setProperty('--art','url("'+src+'")');
    if(sky){sky.scene=scene.id;sky.restY=.61}
    for(const b of $('scene-list').children)b.setAttribute('aria-pressed',String(b.dataset.id===scene.id));
    if(model||pair)requestAnimationFrame(()=>{model?.resize();pair?.resize();drawOnce()});
  }
  chooseScene(scene);
  function closeMenu(){
    $('veil').hidden=true;
    $('land').setAttribute('aria-expanded','false');
    $('land').focus({preventScroll:true});
  }
  function showMenu(){
    if(!menuReady){
      for(const s of scenes){
        const b=document.createElement('button'),photo=new Image(),caption=document.createElement('span');
        b.type='button';b.dataset.id=s.id;
        b.setAttribute('aria-pressed',String(s===scene));photo.alt='';
        photo.src='assets/share/'+s.id+'.jpg';caption.textContent=s.name;
        b.append(photo,caption);
        b.onclick=()=>{chooseScene(s);closeMenu()};
        $('scene-list').append(b);
      }
      menuReady=true;
    }
    $('veil').hidden=false;
    $('land').setAttribute('aria-expanded','true');
    $('dismiss').focus({preventScroll:true});
  }
  $('dismiss').onclick=closeMenu;
  $('land').onclick=showMenu;
  $('veil').onclick=e=>{if(e.target===$('veil'))closeMenu()};
  document.addEventListener('keydown',e=>{
    if($('veil').hidden)return;
    if(e.key==='Escape')closeMenu();
    if(e.key==='Tab'){
      const first=$('dismiss'), last=$('scene-list').lastElementChild;
      if(e.shiftKey&&document.activeElement===first){last.focus();e.preventDefault()}
      else if(!e.shiftKey&&document.activeElement===last){first.focus();e.preventDefault()}
    }
  });

  // The first audio play is issued synchronously in the opening click.
  function showSound(){
    $('music').setAttribute('aria-pressed',String(musicOn));
    $('music').setAttribute('aria-label',musicOn?'关闭配乐':'开启配乐');
  }
  function setTrack(next){
    track=next;
    audio.src='assets/music/'+track.id+'.mp3';
    $('next').setAttribute('aria-label','正在播放《'+track.name+'》，切换下一首');
  }
  function shuffledFirst(pick){
    playlist=tracks.filter(t=>t!==pick);
    setTrack(pick);
  }
  shuffledFirst(tracks.find(t=>t.id===params.get('music'))||random(tracks));
  function play(){
    if(!musicOn||!opened||document.hidden)return;
    const attempt=audio.play();
    if(attempt)attempt.catch(err=>{
      if(err.name==='AbortError'||!opened||!musicOn||document.hidden)return;
      musicOn=false;showSound();toast('轻触右上角音符开启音乐');
    });
  }
  function skip(manual){
    if(!playlist.length)playlist=tracks.slice();
    const next=random(playlist.filter(t=>t!==track));
    playlist=playlist.filter(t=>t!==next);
    setTrack(next);
    if(manual){musicOn=true;showSound();toast('♫  '+track.name)}
    play();
  }
  $('next').onclick=()=>skip(true);
  audio.onended=()=>skip(false);
  $('music').onclick=()=>{
    musicOn=!musicOn;
    showSound();
    if(musicOn){play();toast(opened?'♫  '+track.name:'拆开时将播放音乐')}
    else{audio.pause();cue.pause();toast('已静音')}
  };
  function chooseWish(index){
    if(index===undefined||!wishes[index]){
      let list=wishes.map((_,i)=>i);
      if(currentWish===-1)list={pine:[0,0,1,2,5,6],peach:[3,4,5,7,8],glow:[0,8,9,11,11]}[scene.id]||list;
      index=random(list.filter(i=>i!==currentWish));
    }
    currentWish=index;
    $('wishes').textContent=wishes[index].join('\n');
  }
  $('wish').onclick=()=>{
    chooseWish();
    const el=$('wishes');
    el.classList.remove('swap');void el.offsetWidth;el.classList.add('swap');
    if(sky)sky.burst(card.clientWidth*.81,card.clientHeight*.29);
  };

  // Keep the prerendered layers available if WebGL is blocked or the context is lost.
  function posePhoto(id,ms){
    clearTimeout(poseTimer);
    $('pair-photo').src='assets/'+id+'.webp';
    poseTimer=setTimeout(()=>{$('pair-photo').src='assets/pals.webp'},ms);
  }
  function drawOnce(t=performance.now()){
    const elapsed=opened?Math.max(0,t-started):-1;
    if(action&&t-action.start>1920)action=null;
    const gesture=action?{id:action.id,age:t-action.start}:null;
    if(model&&elapsed<1900){
      try{model.draw(t,motion.matches&&opened?2500:elapsed,motion.matches)}
      catch(_){model=null;present.classList.remove('live-model')}
    }
    if(pair){
      try{pair.draw(t,elapsed,motion.matches,gesture)}
      catch(_){pair=null;pairLayer.classList.remove('live')}
    }
  }
  function animate(t){
    frameId=0;if((!model&&!pair)||document.hidden)return;
    const interval=action||opened&&t-started<2200?29:43;
    if(t-lastFrame>=interval||motion.matches){drawOnce(t);lastFrame=t}
    if(!motion.matches&&(pair||model&&(!opened||t-started<1900)))frameId=requestAnimationFrame(animate);
  }
  function wake(){
    cancelAnimationFrame(frameId);
    if((model||pair)&&!document.hidden)frameId=requestAnimationFrame(animate);
  }
  function startModel(){
    if(!assetsReady||document.hidden)return;
    if(window.ForestPair&&!pair){
      try{pair=new ForestPair($('pair'));pairLayer.classList.add('live')}
      catch(_){pair=null;pairLayer.classList.remove('live')}
    }
    if(window.GiftModel&&!opened&&!model){
      try{model=new GiftModel($('model'));present.classList.add('live-model')}
      catch(_){model=null;present.classList.remove('live-model')}
    }
    drawOnce();wake();
  }
  $('model').addEventListener('webglcontextlost',e=>{e.preventDefault();model=null;present.classList.remove('live-model')});
  $('pair').addEventListener('webglcontextlost',e=>{e.preventDefault();pair=null;pairLayer.classList.remove('live')});
  $('pair').addEventListener('webglcontextrestored',startModel);
  $('model').addEventListener('webglcontextrestored',startModel);
  window.addEventListener('DOMContentLoaded',()=>{
    assetsReady=true;
    requestAnimationFrame(()=>requestAnimationFrame(startModel));
  });
  window.addEventListener('resize',()=>{model?.resize();pair?.resize();drawOnce()});
  if(motion.addEventListener)motion.addEventListener('change',wake);
  function background(){
    if(!audio.paused)pausedByPage=true;
    audio.pause();cue.pause();cancelAnimationFrame(frameId);
  }
  function foreground(){
    if(pausedByPage)play();
    pausedByPage=false;
    if((!model||!pair)&&assetsReady)startModel();
    wake();
  }
  document.addEventListener('visibilitychange',()=>document.hidden?background():foreground());
  window.addEventListener('pagehide',background);
  window.addEventListener('pageshow',e=>{if(e.persisted)foreground()});

  function heart(delay){
    clearTimeout(heartTimer);
    heartTimer=setTimeout(()=>{
      const r=pairLayer.getBoundingClientRect();
      sky?.heart(r.left+r.width*.5,r.top+r.height*.21);
      if(!pair&&!motion.matches)posePhoto('together',1050);
    },motion.matches?0:delay);
  }
  function greet(id){
    const now=performance.now();
    if(opened&&now-started<1900)return;
    if(action&&now-action.start<520)return;
    action={id,start:now};
    if(id==='both'){
      if(!opened){action=null;openGift();return}
      heart(500);
    }else{
      if(!pair&&!motion.matches)posePhoto(id==='cat'?'wave':'bow',1190);
      const rect=pairLayer.getBoundingClientRect();
      const x=rect.left+rect.width*(id==='cat'?.19:.81);
      burst(x,rect.top+rect.height*.14,opened);
    }
    wake();
  }
  for(const id of ['cat','both','bear','clap'])$(id).onclick=()=>greet(id==='clap'?'both':id);
  let launchTimer,afterTimer;
  function openGift(){
    if(opened)return;
    opened=true;started=performance.now();action=null;
    clearTimeout(poseTimer);$('pair-photo').src='assets/pals.webp';
    if(musicOn&&cue.readyState>=2){
      cue.currentTime=0;
      const effect=cue.play();
      if(effect)effect.catch(()=>{});
    }
    play();
    const preset=Number(params.get('wish'))-1;
    chooseWish(currentWish===-1&&Number.isInteger(preset)&&wishes[preset]?preset:undefined);
    card.classList.add('opening');
    document.querySelector('.letter').setAttribute('aria-hidden','false');
    document.querySelector('.intro').setAttribute('aria-hidden','true');
    touch.setAttribute('aria-label','点一下放烟花，长按连续绽放');
    $('next').hidden=false;
    drawOnce();
    launchTimer=setTimeout(()=>{
      const rect=present.getBoundingClientRect();
      if(sky)sky.open(card.clientWidth/2,rect.y+rect.height*.452);
      heart(700);
    },motion.matches?0:410);
    afterTimer=setTimeout(()=>{
      document.querySelector('.after').hidden=false;
    },motion.matches?0:2400);
  }
  const tokens=['如愿','平安','欢喜','好运','常相见','自在如风','好事发生','健康','拥抱','顺遂'];
  let pressed=0, long=false, spot, lastToken='',lastTag=0;
  function burst(x,y,tag=true){
    if(sky)sky.burst(x,y);
    if(!tag||motion.matches||performance.now()-lastTag<470)return;
    lastTag=performance.now();
    const p=document.createElement('span');
    p.className='token';p.setAttribute('aria-hidden','true');
    lastToken=random(tokens.filter(t=>t!==lastToken));
    p.textContent=lastToken;
    p.style.left=Math.max(68,Math.min(card.clientWidth-68,x))+'px';
    p.style.top=Math.max(114,Math.min(card.clientHeight-58,y))+'px';
    card.append(p);
    setTimeout(()=>p.remove(),1660);
  }
  function endPress(){clearTimeout(pressed);pressed=0}
  touch.addEventListener('pointerdown',e=>{
    if(!opened||!e.isPrimary)return;
    long=false;spot=[e.clientX,e.clientY];
    if(motion.matches)return;
    touch.setPointerCapture(e.pointerId);
    pressed=setTimeout(function shoot(){
      long=true;burst(spot[0]+Math.random()*80-40,spot[1]+Math.random()*80-40);
      pressed=setTimeout(shoot,335);
    },420);
  });
  touch.addEventListener('pointermove',e=>{if(pressed)spot=[e.clientX,e.clientY]});
  for(const type of ['pointerup','pointercancel','lostpointercapture'])touch.addEventListener(type,endPress);
  window.addEventListener('blur',endPress);
  document.addEventListener('visibilitychange',endPress);
  touch.oncontextmenu=e=>e.preventDefault();
  touch.onclick=e=>{
    if(!opened){openGift();return}
    if(!long||!e.detail)burst(e.detail?e.clientX:card.clientWidth*.5,e.detail?e.clientY:card.clientHeight*.3);
    long=false;
  };
  $('again').onclick=()=>{
    clearTimeout(launchTimer);clearTimeout(afterTimer);clearTimeout(heartTimer);clearTimeout(poseTimer);endPress();
    $('pair-photo').src='assets/pals.webp';action=null;
    opened=false;started=-1;pausedByPage=false;long=false;
    audio.pause();cue.pause();shuffledFirst(random(tracks.filter(t=>t!==track)));
    card.classList.remove('opening');
    $('next').hidden=true;
    document.querySelector('.after').hidden=true;
    document.querySelector('.letter').setAttribute('aria-hidden','true');
    document.querySelector('.intro').setAttribute('aria-hidden','false');
    $('wishes').classList.remove('swap');
    card.querySelectorAll('.token').forEach(el=>el.remove());
    touch.setAttribute('aria-label','拆开新年礼盒');
    touch.focus({preventScroll:true});
    if(sky)sky.reset();
    if(!model||!pair)startModel();
    drawOnce();wake();
  };
})();
