(() => {
  'use strict';
  const lines = [
    '咦，盒子里有声音！',
    '当当！是我呀！',
    '我能再拆一次吗？',
    '你不喜欢我吗？',
    '是想再开心一次呀！',
    '那我每天都来敲门！',
    '一整年都来吗？',
    '嗯！明年也来！',
    '那下雨天怎么办？',
    '我带伞，你带小鱼干。',
    '小鱼干分你一半！',
    '蜂蜜也分你一半。',
    '快看，烟花开了！',
    '许个愿吧，别说出来。',
    '想和你年年看烟花！',
    '噗，你怎么说出来啦？',
    '因为得问你愿不愿意呀。',
    '当然愿意！击掌为证！',
    '新年快乐，小棕熊！',
    '也祝屏幕前的你新年快乐！'
  ].map((text,i)=>({speaker:i%2===0?'cat':'bear',text,clap:i===17}));
  const bubble=document.getElementById('speech');
  const speaker=document.getElementById('speaker');
  const words=document.getElementById('words');
  let cursor=-1;
  function show(index){
    const line=lines[index];
    if(!line)return;
    cursor=index;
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
  function clear(){
    bubble.hidden=true;
    bubble.classList.remove('saying');
    speaker.textContent=words.textContent='';
    delete bubble.dataset.speaker;
    delete bubble.dataset.turn;
  }
  function next(){return show(cursor+1<lines.length?cursor+1:2)}
  function reset(){clear();cursor=-1}
  window.ForestTalk={lines,show,clear,next,reset};
})();
