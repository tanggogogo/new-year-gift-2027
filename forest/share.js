/* Shared, portable metadata for a gift and its sending screen. */
(() => {
  'use strict';
  const name = s => Array.from((s || '').replace(/[\x00-\x1f\x7f-\x9f\u202a-\u202e\u2066-\u2069]/g,'').trim()).slice(0,10).join('');
  const safeScene = id => GIFT.scenes.some(s=>s.id===id) ? id : 'pink';
  function entry(id) {
    const scene = safeScene(id);
    return scene === 'pink' ? 'index.html' : scene+'.html';
  }
  function describe(params) {
    const to=name(params.get('to')), from=name(params.get('from'));
    const scene=safeScene(params.get('scene'));
    const title='小橘猫的新年礼物';
    const desc=(to?to+'，':'')+(from?from+'送来了一份新年礼物。':'森林里来了一份新年礼物。')+'和小橘猫一起拆开，看看里面藏着什么。';
    return {to,from,scene,title,desc,cover:'assets/share/'+scene+'-gift.jpg'};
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
