/* Shared, portable metadata for a gift and its sending screen. */
(() => {
  'use strict';
  const name = s => Array.from((s || '').replace(/[\x00-\x1f\x7f-\x9f\u202a-\u202e\u2066-\u2069]/g,'').trim()).slice(0,10).join('');
  const safeScene = id => GIFT.scenes.some(s=>s.id===id) ? id : 'duo';
  function entry(id) {
    const scene = safeScene(id);
    return scene === 'duo' ? 'index.html' : scene+'.html';
  }
  function describe(params) {
    const to=name(params.get('to')), from=name(params.get('from'));
    const scene=safeScene(params.get('scene'));
    const title=to ? to+'，有一份 2027 新年礼物给你' : '你收到了一份 2027 新年礼物';
    const desc=from ? from+' 为你藏了一场烟花。打开声音，亲手拆开这份祝福。' : '有些祝福，想让你亲手打开。轻触礼盒，听一场新年烟花。';
    return {to,from,scene,title,desc,cover:'assets/share/'+scene+'.jpg'};
  }
  function apply(params) {
    const {title,desc,cover}=describe(params);
    document.title=title;
    const image=new URL(cover, document.baseURI).href;
    const url=new URL(location.href);url.hash='';
    for(const [key,value] of Object.entries({title,description:desc,image,url:url.href})){
      const element=document.querySelector('meta[property="og:'+key+'"]');
      if(element)element.content=value;
    }
    document.querySelector('meta[name="description"]').content=desc;
    document.getElementById('share-cover').src=image;
  }
  window.GiftShare={describe,entry,apply};
})();
