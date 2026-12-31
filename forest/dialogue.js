(() => {
  'use strict';
  const lines = [
    '咦，谁来拜年啦？',
    '小熊来啦！新年快乐！',
    '小熊，新年许什么愿呀？',
    '愿大家都健康平安！',
    '我也有个愿望！',
    '让我猜，天天有鱼吃？',
    '还想天天见到你呀！',
    '那就祝大家团团圆圆！',
    '你罐子里装着什么呀？',
    '蜂蜜！给新年添点甜。',
    '那我送一串呼噜声！',
    '祝大家每晚都有好梦！',
    '快看！烟花开了！',
    '这一朵送给谁呢？',
    '送给屏幕前的你呀！',
    '祝你新年心想事成！',
    '小熊，还有好运没送呢！',
    '来，击掌把好运送过去！',
    '愿你每天都开开心心！',
    '也祝你年年万事如意！'
  ].map((text,i)=>({speaker:i%2===0?'cat':'bear',text,clap:i===17}));
  const bubble=document.getElementById('speech');
  const speaker=document.getElementById('speaker');
  const words=document.getElementById('words');
  let cursor=-1;
  function render(line,index){
    bubble.dataset.speaker=line.speaker;
    bubble.dataset.turn=String(index);
    speaker.textContent=line.speaker==='cat'?'小橘猫说，':'小棕熊说，';
    words.textContent=line.text;
    bubble.hidden=false;
    // Replay the pop even if the reader taps twice in quick succession.
    bubble.classList.remove('saying');
    void bubble.offsetWidth;
    bubble.classList.add('saying');
    return line;
  }
  function show(index){
    if(!lines[index])return;
    cursor=index;
    return render(lines[index],index);
  }
  function greet(part){
    const greetings={
      ear:'听！有好运在敲门！',
      head:'摸摸头，好运到！',
      face:'蹭一蹭，新年笑嘻嘻！',
      scarf:'叮铃铃，新年好呀！',
      paw:'握握爪，祝你万事顺心！',
      belly:'好痒呀！祝你天天开心！',
      foot:'迈开小脚，走好运喽！',
      tail:'尾巴一摇，烦恼跑掉！'
    };
    document.getElementById('card').classList.add('hello');
    return render({speaker:'cat',text:greetings[part]||'新年快乐！'},-1);
  }
  function clear(){
    document.getElementById('card').classList.remove('hello');
    bubble.hidden=true;
    bubble.classList.remove('saying');
    speaker.textContent=words.textContent='';
    delete bubble.dataset.speaker;
    delete bubble.dataset.turn;
  }
  function next(){return show(cursor+1<lines.length?cursor+1:2)}
  function reset(){clear();cursor=-1}
  window.ForestTalk={lines,show,clear,next,reset,greet};
})();
