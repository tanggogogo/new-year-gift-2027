(() => {
  'use strict';
  const $=id=>document.getElementById(id);
  const panel=$('sender'),poster=$('poster'),qr=$('qrImage'),save=$('saveArt');
  let counter=0, fileCover;
  // Directly opened files may not be drawn back out of a canvas. Use a local
  // image bundle in that case; hosted pages request only one cover.
  async function coverFor(info){
    if(location.protocol==='file:'){
      if(!fileCover)fileCover=new Promise((resolve,reject)=>{
        const bundle=document.createElement('script');
        bundle.onload=resolve;bundle.onerror=reject;
        bundle.src='./assets/share/offline.js';
        document.head.append(bundle);
      });
      await fileCover;
    }
    const img=new Image();
    await new Promise((resolve,reject)=>{
      img.onload=resolve;img.onerror=reject;
      img.src=window.giftOfflineCovers?.[info.scene]||info.cover;
    });
    return img;
  }
  function drawPoster(info,art,code) {
    const canvas=document.createElement('canvas');
    canvas.width=1080;canvas.height=1540;
    const ctx=canvas.getContext('2d');
    const bg=ctx.createLinearGradient(0,900,1080,1540);
    bg.addColorStop(0,'#ffedec');bg.addColorStop(1,'#ffd4df');
    ctx.fillStyle=bg;ctx.fillRect(0,0,1080,1540);
    ctx.drawImage(art,0,0,1080,1080);
    const fade=ctx.createLinearGradient(0,1040,0,1080);
    fade.addColorStop(0,'#ffedec00');fade.addColorStop(1,'#ffedecaf');
    ctx.fillStyle=fade;ctx.fillRect(0,1040,1080,40);
    ctx.fillStyle='#bc6d8055';ctx.fillRect(54,1080,972,2);
    ctx.fillStyle='#802349';
    const font='"Songti SC","STSong","SimSun",serif';
    ctx.font='bold 52px '+font;
    ctx.fillText(info.to?info.to+'，亲启':'小橘猫的新年礼物',57,1199,535);
    ctx.font='40px '+font;
    ctx.fillStyle='#632641';
    ctx.fillText('猜猜礼盒里藏着什么？',57,1281,530);
    ctx.fillStyle='#922d52';
    ctx.font='36px '+font;
    ctx.fillText(info.from?'—— '+info.from:'✦   新年快乐   ✦',57,1351,535);
    ctx.fillStyle='#71495b';
    ctx.font='34px "PingFang SC","Microsoft YaHei",sans-serif';
    ctx.fillText('微信扫码或长按识别，拆开礼盒',57,1468,536);
    const units=Number(code.dataset.units);
    const side=units*Math.floor(398/units);
    const posX=Math.round(827-side/2),posY=Math.round(1310-side/2);
    ctx.fillStyle='#dba3b2';ctx.fillRect(626,1109,402,402);
    ctx.fillStyle='#fff';ctx.fillRect(628,1111,398,398);
    ctx.imageSmoothingEnabled=false;
    ctx.drawImage(code,posX,posY,side,side);
    return canvas.toDataURL('image/png');
  }
  function display(kind) {
    const asPoster=kind==='poster';
    poster.hidden=!asPoster;
    qr.hidden=asPoster;
    $('posterMode').setAttribute('aria-pressed',String(asPoster));
    $('qrMode').setAttribute('aria-pressed',String(!asPoster));
    save.textContent=asPoster?'保存海报':'保存二维码';
    save.href=(asPoster?poster:qr).src;
    save.download=asPoster?'2027-forest-poster.png':'2027-forest-qr.png';
  }
  function close(){
    ++counter;
    panel.hidden=true;
    document.body.classList.remove('sending');
    $('sendGift').focus({preventScroll:true});
  }
  $('posterMode').onclick=()=>display('poster');
  $('qrMode').onclick=()=>display('qr');
  $('exit').onclick=close;
  panel.onclick=event=>{if(event.target===panel)close()};
  document.addEventListener('keydown',event=>{
    if(panel.hidden)return;
    if(event.key==='Escape')close();
    if(event.key!=='Tab')return;
    const first=$('exit'),last=$('manual').hidden?$('copy'):$('manual');
    if(event.shiftKey&&document.activeElement===first){last.focus();event.preventDefault()}
    else if(!event.shiftKey&&document.activeElement===last){first.focus();event.preventDefault()}
  });
  save.onclick=event=>{
    if(/MicroMessenger/i.test(navigator.userAgent)){
      event.preventDefault();
      $('status').textContent='请长按上面的图片，选择「保存图片」。';
    }
  };
  window.openGiftSender=async (url,info)=>{
    const key=++counter;
    panel.classList.remove('artError');
    $('posterMode').disabled=true;
    poster.removeAttribute('src');
    qr.removeAttribute('src');
    $('status').textContent='';
    $('manual').hidden=true;
    save.hidden=false;
    panel.hidden=false;
    document.body.classList.add('sending');
    $('sheet').scrollTop=0;$('exit').focus({preventScroll:true});
    let code;
    try{
      code=window.makeGiftQR(url);
      const units=Number(code.dataset.units);
      qr.src=code.toDataURL('image/png');
      qr.style.width=units*Math.max(3,Math.floor(278/units))+12+'px';
      display('qr');
    }catch(_){
      panel.classList.add('artError');
      save.hidden=true;
      $('status').textContent='暂时无法生成二维码，可以复制链接发给朋友。';
      return;
    }
    try{
      const art=await coverFor(info);
      if(key!==counter)return;
      poster.src=drawPoster(info,art,code);
      $('posterMode').disabled=false;
    }catch(_){
      $('status').textContent='海报暂时无法生成，仍可使用二维码或复制链接。';
    }
  };
})();
