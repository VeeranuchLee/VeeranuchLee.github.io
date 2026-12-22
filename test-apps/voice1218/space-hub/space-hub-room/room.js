/* The Space room's one source of truth: all three existing app links appear once in
   the painted room and once in Cards. Percent polygons follow the visible objects. */
window.SPACE_ROOM_ITEMS=[
    {id:'storybook',name:'Ari & Dot',desc:'A story about the planets',href:'https://veeranuchlee.github.io/solar-storybook-feedback/',tile:'./assets/ari-and-dot.webp',points:[[3,47],[8,43],[27,43],[32,50],[31,68],[26,72],[6,70],[3,64]]},
    {id:'solar-system',name:'Planets & Moons',desc:'Planets in order, moons at home, then the dwarf planets',href:'https://veeranuchlee.github.io/solar-system-game/',tile:'./assets/planets-and-moons.webp',points:[[34,42],[43,36],[58,35],[68,42],[71,57],[66,70],[58,74],[41,72],[34,64]]},
    {id:'space-trivia',name:'Space Trivia',desc:'Space questions in two little missions',href:'https://veeranuchlee.github.io/space-trivia/',tile:'./assets/space-trivia.webp',points:[[74,46],[81,42],[95,44],[98,51],[97,72],[91,76],[73,72],[70,64]]}
  ];
(function(){
  'use strict';
  var items=window.SPACE_ROOM_ITEMS;
  var spots=document.getElementById('roomHotspots'),grid=document.getElementById('cardGrid');
  /* Spoken labels from narration/just-in-case-1218.json. One element, so a new line
     stops the one before it. The first pointerdown or touchend plays it muted and
     pauses, which is what lets a later line start on iPad. The music button is the
     bed only (off until a child asks); these lines are speech and stay independent.
     A missing file or a blocked play() is silence: no device voice, no network. */
  var VOICE_DIR='./assets/voice/v1218/';
  var VOICE={
    storybook:{desc:'a-story-about-the-planets-d6ba9f'},
    'solar-system':{name:'planets-moons-835795',desc:'planets-in-order-moons-at-home-then-the-01d23d'},
    'space-trivia':{desc:'space-questions-in-two-little-missions-a8b963'}
  };
  var INTRO='stories-and-planets-to-explore-38dbf4';
  var voiceEl=null,voiceBlessed=false,voiceToken=0,pendingIntro=false;
  function voiceNode(){
    if(voiceEl)return voiceEl;
    try{voiceEl=new Audio();}catch(e){return null;}
    voiceEl.preload='none';
    voiceEl.playsInline=true;
    return voiceEl;
  }
  function voiceStop(){
    voiceToken++;
    if(!voiceEl)return;
    try{voiceEl.pause();voiceEl.muted=false;}catch(e){}
  }
  function voiceBless(){
    var el=voiceNode();
    if(!el||voiceBlessed)return;
    voiceBlessed=true;
    var token=voiceToken;
    try{
      if(!el.getAttribute('src'))el.src=VOICE_DIR+INTRO+'.m4a';
      el.muted=true;
      var p=el.play();
      var finish=function(){
        if(voiceToken!==token)return;
        try{el.pause();}catch(e){}
      };
      finish();
      if(p&&p.then)p.then(finish,function(){});
    }catch(e){}
  }
  function voiceSay(id){
    if(!id)return;
    var el=voiceNode();
    if(!el)return;
    voiceBlessed=true;
    voiceToken++;
    try{
      el.pause();
      el.muted=false;
      el.src=VOICE_DIR+id+'.m4a';
      var p=el.play();
      if(p&&p.catch)p.catch(function(){});
    }catch(e){}
  }
  function clipFor(item,target){
    var v=VOICE[item.id]||{};
    var node=target&&target.closest?target:null;
    if(node&&node.closest('small'))return v.desc||v.name||'';
    if(node&&node.closest('strong'))return v.name||v.desc||'';
    return v.name||v.desc||'';
  }
  function poly(ps){return'polygon('+ps.map(function(p){return p[0]+'% '+p[1]+'%';}).join(',')+')';}
  items.forEach(function(d){
    var a=document.createElement('a');a.className='room-hotspot';a.href=d.href;a.dataset.id=d.id;a.setAttribute('aria-label',d.name+'. '+d.desc);a.style.clipPath=poly(d.points);a.style.webkitClipPath=poly(d.points);
    a.addEventListener('click',function(){pendingIntro=false;voiceSay(clipFor(d,null));});
    spots.appendChild(a);
    var c=document.createElement('a');c.className='card';c.href=d.href;c.dataset.id=d.id;c.innerHTML='<img alt="" width="104" height="104"><strong></strong><small></small>';c.querySelector('img').src=d.tile;c.querySelector('strong').textContent=d.name;c.querySelector('small').textContent=d.desc;
    c.addEventListener('click',function(e){pendingIntro=false;voiceSay(clipFor(d,e.target));});
    grid.appendChild(c);
  });
  var room=document.getElementById('roomView'),cards=document.getElementById('cardsView'),buttons=[].slice.call(document.querySelectorAll('[data-view]')),key='space_hub_view';
  var sub=cards?cards.querySelector('.sub'):null;
  if(sub)sub.addEventListener('click',function(){pendingIntro=false;voiceSay(INTRO);});
  function show(view,save,fromGesture){
    var isCards=view==='cards',opening=isCards&&cards.hidden;
    room.hidden=isCards;cards.hidden=!isCards;
    buttons.forEach(function(b){b.setAttribute('aria-pressed',String(b.dataset.view===view));});
    if(save)try{localStorage.setItem(key,view);}catch(e){}
    if(!isCards){pendingIntro=false;voiceStop();return;}
    if(!opening)return;
    if(fromGesture)voiceSay(INTRO);else pendingIntro=true;
  }
  buttons.forEach(function(b){b.addEventListener('click',function(){show(b.dataset.view,true,true);});});
  var initial='room';try{if(localStorage.getItem(key)==='cards')initial='cards';}catch(e){}show(initial,false);
  document.addEventListener('pointerdown',function(e){
    voiceBless();
    if(!pendingIntro||cards.hidden)return;
    var t=e.target;
    if(!t||!t.closest)return;
    if(t.closest('a')||t.closest('.sub'))return;
    var vb=t.closest('[data-view]');
    if(vb&&vb.dataset.view!=='cards')return;
    pendingIntro=false;
    voiceSay(INTRO);
  },true);
  document.addEventListener('touchend',function(){voiceBless();},{capture:true,passive:true});
  document.addEventListener('visibilitychange',function(){if(document.hidden)voiceStop();});
  window.addEventListener('pagehide',voiceStop);
})();
