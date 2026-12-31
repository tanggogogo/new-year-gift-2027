(() => {
  'use strict';
  const $=id=>document.getElementById(id);
  const {scenes,tracks,wishes}=window.GIFT;
  const params=new URLSearchParams(location.search);
  if(!params.has('scene')){
    const pathScene=location.pathname.split('/').pop().replace(/\.html$/i,'');
    if(scenes.some(s=>s.id===pathScene))params.set('scene',pathScene);
  }
  const card=$('card'), touch=$('touch'), audio=$('audio');
  const motion=matchMedia('(prefers-reduced-motion: reduce)');
  const cue=$('cue');
  const random=list=>list[Math.floor(Math.random()*list.length)];
  const {to,from}=GiftShare.describe(params);
  GiftShare.apply(params);
  const sky=window.GiftSky?new GiftSky($('sky')):null;
  const requested=scenes.find(s=>s.id===params.get('scene'));
  const scene=requested||(params.get('scene')==='random'?random(scenes):scenes[0]);
  let opened=false, started=-1, currentWish=-1, timer=0;
  let musicOn=true, track, playlist=[], pausedByPage=false;
  let pair, frameId=0, lastFrame=-Infinity, assetsReady=false;
  let action=null,heartTimer=0,questionTimer=0;
  const talk=window.ForestTalk;
  const pairLayer=$('pair').parentElement;
  const pawArea=document.querySelector('.paw-actions');
  const staticPose=$('pair-photo');
  const localArt=window.forestImages||{};
  const imagePath=id=>localArt[id]||'assets/'+id+'.webp';
  const steps=[0,150,260,360,440,530,610,690,770,845,940,1060,1220,1470,1710,1860,2010,2160,2330,2490,2680,2900,3070,3270,3930];
  const film=new Image();
  film.alt='';film.id='film';film.hidden=true;
  const viewport=document.createElement('div');
  viewport.className='sequence';viewport.append(film);pairLayer.append(viewport);
  const reactions=new Image(),stage=document.createElement('div');
  reactions.alt='';reactions.id='reaction-film';reactions.hidden=true;
  stage.className='responses';stage.append(reactions);pairLayer.append(stage);
  const poseIndex={ear:0,head:2,face:3,scarf:5,paw:6,belly:8,foot:9,tail:11,bow:11};
  // Invert the orthographic projection. The same coordinates work with the
  // prerendered actors and with a dynamically resized 3D canvas.
  function hitAt(e){
    if(!e?.detail)return null;
    const r=pairLayer.getBoundingClientRect();
    const x=((e.clientX-r.left)/r.width-.5)*5.52;
    const y=5.65-(e.clientY-r.top)/r.height*5.8;
    if(!Number.isFinite(x+y)||y<-.05||y>3.04)return null;
    const actor=x<0?'cat':'bear',cat=actor==='cat';
    if(!cat&&!opened)return null;
    const dx=x-(cat?-1.165:1.165),a=Math.abs(dx),side=dx<0?-1:1;
    const hit=(part,s=side)=>({actor,part,side:s});
    // A paw or foot that has already left its rest position remains tappable.
    if(pair){
      const subject=pair.buddies[cat?0:1];
      const near=(object,radius)=>{
        const p=object.matrixWorld.elements;
        return (x-p[12])**2+(y-p[13])**2<radius*radius;
      };
      for(const arm of subject.arms){
        if(arm.paw.position.y>1.12&&near(arm.paw,.247))return hit('paw',arm.sign);
      }
      for(const [i,foot] of subject.feet.entries()){
        if(foot.position.y>.4&&near(foot,.275))return hit('foot',i===0?-1:1);
      }
    }
    if(cat&&dx<-.81&&y<1.43)return hit('tail',-1);
    if(a>1.075)return null;
    if(!cat&&dx>.32&&dx<.891&&y>2.285&&y<2.776)return hit('bow',1);
    if(y>2.25&&a>.31)return hit('ear');
    if(y>2.12)return hit('head');
    if(y>1.316)return hit('face');
    if(a>.84)return null;
    if(y>1.042)return hit('scarf');
    if(y<.52)return hit('foot');
    if(a>=.157&&y>.624)return hit('paw');
    return hit('belly');
  }
  function rememberHit(hit){
    if(hit){
      pairLayer.dataset.actor=hit.actor;pairLayer.dataset.part=hit.part;
      pairLayer.dataset.side=String(hit.side);
    }else{
      delete pairLayer.dataset.actor;delete pairLayer.dataset.part;delete pairLayer.dataset.side;
    }
  }
  const loadPoses=()=>{
    if(!film.src&&!motion.matches&&!pair){
      film.fetchPriority='low';film.src=imagePath('unbox');
    }
    if((opened||action?.part)&&!reactions.src&&!motion.matches&&!pair){
      reactions.fetchPriority='low';reactions.src=imagePath('reactions');
    }
  };
  setTimeout(loadPoses,650);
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
  function setBackdrop(){
    const src='assets/scenes/'+(scene.background||scene.id)+'.webp';
    card.dataset.scene=scene.id;
    document.querySelector('meta[name="theme-color"]').content=scene.id==='pink'?'#ef93ad':'#04272a';
    $('view').src=src;
    card.style.setProperty('--art','url("'+src+'")');
    if(sky){sky.scene=scene.id;sky.restY=.62}
  }
  setBackdrop();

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
  // Resolve the sender's preset or the random greeting once for this visit.
  function chooseWish(index){
    if(currentWish!==-1)return;
    const pool={pink:[0,1,4,5,8,11],pine:[0,0,1,2,5,6],peach:[3,4,5,7,8],glow:[0,8,9,11,11]};
    currentWish=Number.isInteger(index)&&wishes[index]?index:random(pool[scene.id]);
    $('wishes').textContent=wishes[currentWish].join('\n');
  }

  // Each small frame comes from exactly the same articulated scene as the WebGL version.
  // Never expose the bear while the card is still closed, even during a network stall.
  function fallback(elapsed,gesture){
    const useFilm=opened&&!motion.matches&&elapsed<4120&&film.complete&&film.naturalWidth>0;
    const responding=!useFilm&&!motion.matches&&gesture?.part&&gesture.age<1350
      &&reactions.complete&&reactions.naturalWidth>0;
    film.hidden=!useFilm;
    reactions.hidden=!responding;
    staticPose.hidden=useFilm||responding;
    if(responding){
      const sided=['ear','face','paw','foot'].includes(gesture.part)&&gesture.side>0;
      const frame=poseIndex[gesture.part]+Number(sided)+(gesture.id==='bear'?12:0)
        +(opened?(Math.floor(gesture.age/286)%2)*24:48);
      reactions.style.transform='translate('+(-(frame%6)*100/6)+'%,'+(-Math.floor(frame/6)*10)+'%)';
      return;
    }
    if(useFilm){
      const index=Math.max(0,steps.filter(ms=>ms<=elapsed).length-1);
      film.style.transform='translate('+(-(index%5)*20)+'%,'+(-Math.floor(index/5)*20)+'%)';
      return;
    }
    const id=!opened?'curious':motion.matches?'pals':
      elapsed<205?'curious':elapsed<915?'reach':elapsed<1950?'peek':
      elapsed<2650?'jump':elapsed<3170?'pals':elapsed<3930?'together':
      gesture&&gesture.age<1240?({cat:'wave',bear:'bow',both:'together'}[gesture.id]||'pals'):'pals';
    if(staticPose.dataset.pose!==id){
      staticPose.dataset.pose=id;
      staticPose.src=imagePath(id);
    }
  }
  function drawOnce(t=performance.now()){
    const elapsed=opened?Math.max(0,t-started):-1;
    if(action&&t-action.start>1920)action=null;
    const gesture=action?{...action,age:t-action.start}:null;
    if(pair){
      try{pair.draw(t,elapsed,motion.matches,gesture);return}
      catch(_){pair=null;pairLayer.classList.remove('live');loadPoses()}
    }
    fallback(elapsed,gesture);
  }
  function animate(t){
    frameId=0;
    if(document.hidden)return;
    const active=action||opened&&t-started<4300;
    if(t-lastFrame>=(active?27:42)||motion.matches){drawOnce(t);lastFrame=t}
    if(!motion.matches&&(pair||active))frameId=requestAnimationFrame(animate);
  }
  function wake(){
    cancelAnimationFrame(frameId);
    lastFrame=-Infinity;
    if(!document.hidden)frameId=requestAnimationFrame(animate);
  }
  function startModel(){
    if(!assetsReady||document.hidden||pair)return;
    if(window.ForestPair){
      // Avoid a shader compilation pause in the middle of the surprise.
      if(opened&&!motion.matches&&performance.now()-started<4210)return;
      try{
        pair=new ForestPair($('pair'));
        pair.draw(performance.now(),opened?4600:-1,motion.matches);
        pairLayer.classList.add('live');
      }catch(_){pair=null;pairLayer.classList.remove('live')}
    }
    if(!pair)loadPoses();
    wake();
  }
  $('pair').addEventListener('webglcontextlost',e=>{
    e.preventDefault();pair=null;loadPoses();drawOnce();pairLayer.classList.remove('live');wake();
  });
  $('pair').addEventListener('webglcontextrestored',startModel);
  window.addEventListener('DOMContentLoaded',()=>{
    assetsReady=true;requestAnimationFrame(()=>requestAnimationFrame(startModel));
  });
  window.addEventListener('resize',()=>{pair?.resize();drawOnce()});
  if(motion.addEventListener)motion.addEventListener('change',wake);
  function background(){
    if(!audio.paused)pausedByPage=true;
    audio.pause();cue.pause();cancelAnimationFrame(frameId);
  }
  function foreground(){
    if(pausedByPage)play();
    pausedByPage=false;
    if(!pair&&assetsReady)startModel();
    wake();
  }
  document.addEventListener('visibilitychange',()=>document.hidden?background():foreground());
  window.addEventListener('pagehide',background);
  window.addEventListener('pageshow',e=>{if(e.persisted)foreground()});

  function heart(delay){
    clearTimeout(heartTimer);
    heartTimer=setTimeout(()=>{
      const r=pairLayer.getBoundingClientRect();
      sky?.heart(r.left+r.width*.5,r.top+r.height*.51,{
        speech:$('speech'),centerY:r.top+r.height*.554,radius:r.width*.098
      });
    },motion.matches?0:delay);
  }
  function converse(id,point,hit=null){
    if(!opened){openGift();return}
    clearTimeout(questionTimer);
    const now=performance.now(),line=talk.next();
    const settled=motion.matches||now-started>=4110;
    if(!settled)hit=null;
    rememberHit(hit);
    const clap=!hit&&(id==='both'||line.clap);
    // The speaking turn always advances, even while the bear is still emerging.
    // Never interrupt the unboxing pose or the first high-five to wave.
    action={id:settled?(hit?.actor||(clap?'both':line.speaker)):'voice',
      speaker:line.speaker,part:hit?.part,side:hit?.side,start:now};
    if(settled&&clap)heart(500);
    else if(hit){
      if(hit.part==='scarf'||hit.part==='bow'){
        const r=pairLayer.getBoundingClientRect();
        sky?.burst(r.left+r.width*(hit.actor==='cat' ? .14 : .86),r.top+r.height*.24);
      }
    }
    else if(settled&&point)sky?.burst(point.x,point.y);
    else if(settled&&id){
      const bounds=pairLayer.getBoundingClientRect();
      sky?.burst(bounds.left+bounds.width*(id==='cat' ? .15 : .85),bounds.top+bounds.height*.29);
    }
    wake();
  }
  for(const id of ['cat','both','bear','clap'])$(id).onclick=e=>{
    const hit=id==='clap'?null:hitAt(e);
    converse(id==='clap'?'both':id,null,hit);
  };
  let launchTimer,afterTimer;
  function openGift(){
    if(opened)return;
    opened=true;started=performance.now();rememberHit(null);
    clearTimeout(questionTimer);
    talk.show(0);
    action={id:'voice',speaker:'cat',start:started};
    questionTimer=setTimeout(talk.clear,1880);
    loadPoses();
    if(musicOn&&cue.readyState>=2){
      cue.currentTime=0;
      const effect=cue.play();
      if(effect)effect.catch(()=>{});
    }
    play();
    const preset=Number(params.get('wish')||'1')-1;
    chooseWish(preset);
    card.classList.add('opening');
    document.querySelector('.letter').setAttribute('aria-hidden','false');
    document.querySelector('.intro').setAttribute('aria-hidden','true');
    touch.setAttribute('aria-label','轻点继续对话，长按放烟花');
    $('next').hidden=false;
    drawOnce();wake();
    launchTimer=setTimeout(()=>{
      const rect=pairLayer.getBoundingClientRect();
      if(sky)sky.open(rect.left+rect.width*.69,rect.top+rect.height*.71);
      heart(2790);
    },motion.matches?0:490);
    afterTimer=setTimeout(()=>{
      pawArea.hidden=false;
      document.querySelector('.after').hidden=false;
      if(!pair)startModel();
    },motion.matches?0:4270);
  }
  let pressed=0, long=false, spot;
  function endPress(){clearTimeout(pressed);pressed=0}
  touch.addEventListener('pointerdown',e=>{
    if(!opened||!e.isPrimary)return;
    long=false;spot=[e.clientX,e.clientY];
    if(motion.matches)return;
    touch.setPointerCapture(e.pointerId);
    pressed=setTimeout(function shoot(){
      long=true;
      sky?.burst(spot[0]+Math.random()*80-40,spot[1]+Math.random()*80-40);
      pressed=setTimeout(shoot,335);
    },420);
  });
  touch.addEventListener('pointermove',e=>{if(pressed)spot=[e.clientX,e.clientY]});
  for(const type of ['pointerup','pointercancel','lostpointercapture'])touch.addEventListener(type,endPress);
  window.addEventListener('blur',endPress);
  document.addEventListener('visibilitychange',endPress);
  touch.oncontextmenu=e=>e.preventDefault();
  touch.onclick=e=>{
    const hit=hitAt(e);
    if(!opened){
      if(hit?.actor==='cat'){
        rememberHit(hit);
        action={id:'cat',speaker:'cat',part:hit.part,side:hit.side,start:performance.now()};
        talk.greet(hit.part);loadPoses();
        clearTimeout(questionTimer);questionTimer=setTimeout(talk.clear,2300);
        wake();return;
      }
      openGift();return;
    }
    if(!long||!e.detail)converse(null,e.detail?{x:e.clientX,y:e.clientY}:null,hit);
    long=false;
  };
  $('again').onclick=()=>{
    clearTimeout(launchTimer);clearTimeout(afterTimer);clearTimeout(heartTimer);clearTimeout(questionTimer);endPress();
    action=null;long=false;pawArea.hidden=true;talk.reset();rememberHit(null);
    opened=false;started=-1;pausedByPage=false;long=false;
    audio.pause();cue.pause();shuffledFirst(random(tracks.filter(t=>t!==track)));
    card.classList.remove('opening');
    $('next').hidden=true;
    document.querySelector('.after').hidden=true;
    document.querySelector('.letter').setAttribute('aria-hidden','true');
    document.querySelector('.intro').setAttribute('aria-hidden','false');
    touch.setAttribute('aria-label','让小橘猫拆礼物');
    touch.focus({preventScroll:true});
    if(sky)sky.reset();
    if(!pair)startModel();
    drawOnce();wake();
  };
})();
