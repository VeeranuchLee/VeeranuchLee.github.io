(()=>{'use strict';
const L=window.SorobanLogic,KEY='soroban-garden-progress-v1';
const steps=[
 {name:'Earth beads',sub:'1 to 4',kind:'make',rods:1,targets:[1,3,4],rule:'Move earth beads up to the bar.'},
 {name:'Heaven bead',sub:'The bead worth 5',kind:'make',rods:1,targets:[5,5,5],rule:'The heaven bead touching the bar is 5.'},
 {name:'Six to nine',sub:'5 and some more',kind:'make',rods:1,targets:[6,8,9],rule:'Use 5, then add earth beads.'},
 {name:'Read a rod',sub:'What number is it?',kind:'read',rods:1,targets:[7,4,9],choices:[[6,7,8],[3,4,5],[7,8,9]],rule:'Count 5 for the top bead, then the earth beads.'},
 {name:'Tens and ones',sub:'Two rods',kind:'make',rods:2,targets:[12,30,45],rule:'The left rod is tens. The right rod is ones.'},
 {name:'Make to 99',sub:'Two-digit numbers',kind:'make',rods:2,targets:[27,64,99],rule:'Make the tens first, then the ones.'},
 {name:'Hundreds',sub:'Three rods',kind:'make',rods:3,targets:[105,320,504],rule:'The left rod is hundreds.'},
 {name:'Make to 999',sub:'Three-digit numbers',kind:'make',rods:3,targets:[246,708,999],rule:'Set hundreds, tens, then ones.'},
 {name:'Set and read',sub:'Mixed practice',kind:'mixed',rods:3,targets:[381,507,694,829],rule:'Read each rod from left to right.'}
];
// Exact on-screen words -> Alice clip (narration/just-in-case-1218.json). One tap speaks one line.
// 2026-12-29: the home card and the Free play screen are gone, so "Learn the real soroban"
// and "Make any number" are no longer on screen and never speak.
const CLIP={
  'Earth beads':'earth-beads-fa6e40',
  'Heaven bead':'heaven-bead-d11820',
  'Six to nine':'six-to-nine-b9d731',
  'Read a rod':'read-a-rod-4519df',
  'Two rods':'two-rods-6e4b07',
  'Make to 99':'make-to-99-0d25e0',
  'Three rods':'three-rods-68d7b8',
  'Make to 999':'make-to-999-7a84a9',
  'Set and read':'set-and-read-5fa3ca',
  'Tap beads, then Check.':'tap-beads-then-check-dad534',
  'Keep going. The digits show each rod.':'keep-going-the-digits-show-each-rod-05bfbb',
  'Step complete.':'step-complete-79e3f1',
  'Hide numbers':'hide-numbers-c3f3ec'
};
let saved=load(),current=0,q=0,misses=0,rods=[],muted=false,readMode=false,revealing=false,mode='play',makeStage=0,makeTarget=0,makeStreak=0,makeLocked=false,makeTimer=0,greetA=0,greetB=0,advanceTimer=0,completeTimer=0,submissionLocked=false;
const $=s=>document.querySelector(s),screens=[...document.querySelectorAll('.screen')];
function load(){try{return Object.assign({completed:[],makeStage:0,greeted:false},JSON.parse(localStorage.getItem(KEY)||'{}'))}catch{return{completed:[],makeStage:0,greeted:false}}}
function save(){try{localStorage.setItem(KEY,JSON.stringify(saved))}catch{}}
// Every navigation cancels a pending "Step complete." hop so a fast tap can never be yanked back.
function show(id){if(completeTimer){clearTimeout(completeTimer);completeTimer=0}screens.forEach(x=>x.classList.toggle('active',x.id===id));$('#back').hidden=id!=='home'||mode==='lesson'}
function soundIcon(off=false){return off?'<svg viewBox="0 0 48 48" aria-hidden="true"><path d="M8 20h8l9-8v24l-9-8H8zM32 18l10 12M42 18 32 30"/></svg>':'<svg viewBox="0 0 48 48" aria-hidden="true"><path d="M8 20h8l9-8v24l-9-8H8zM31 19c3 3 3 7 0 10M36 14c6 6 6 14 0 20"/></svg>'}
function updateModes(id){document.querySelectorAll('.mode').forEach(b=>b.classList.toggle('active',b.id===id))}
function setRig(which){$('#lesson-rig').hidden=which!=='lesson';$('#free-rig').hidden=which==='lesson';$('#home').classList.toggle('teaching',which==='lesson');$('#back').hidden=which==='lesson'}
function flowerBadge(){return '<span class="flower-badge" aria-hidden="true"><svg viewBox="0 0 48 48"><circle cx="24" cy="24" r="6"/><path d="M24 17c-8-1-9-10-3-12 5-2 8 5 3 12Zm7 7c1-8 10-9 12-3 2 5-5 8-12 3Zm-7 7c8 1 9 10 3 12-5 2-8-5-3-12Zm-7-7c-1 8-10 9-12 3-2-5 5-8 12-3Z"/></svg></span>'}
// Each stone carries its bead pattern drawn with the same bead classes as the big board.
function miniMarkup(rod){let beads=`<div class="rod-line"></div><div class="reckoning"></div><div class="bead heaven ${rod.heaven?'counted':'resting'}"></div>`;for(let n=0;n<4;n++){const active=n<rod.earth,position=active?n:n+1;beads+=`<div class="bead earth ${active?'counted':'resting'}" style="--position:${position}"></div>`}return beads}
function renderLearn(){const grid=$('#stones');grid.innerHTML='';const next=steps.findIndex((s,i)=>!saved.completed.includes(i));steps.forEach((s,i)=>{const b=document.createElement('button');b.className='stone'+(i===next?' next':'');b.dataset.step=i;b.innerHTML=`<span class="stone-face"><span class="mini">${miniMarkup(L.numberToRods(s.targets[0],1)[0])}</span>${saved.completed.includes(i)?flowerBadge():''}</span><span class="stone-title">${s.name}</span>`;b.addEventListener('click',()=>start(i));grid.append(b)})}
function goLearn(){cancelGreet();renderLearn();updateModes('mode-learn');show('learn')}
function start(i){clearTimeout(advanceTimer);clearTimeout(completeTimer);clearTimeout(makeTimer);voiceStop();mode='lesson';current=i;q=0;misses=0;const line=CLIP[steps[i].name]||CLIP[steps[i].sub];holdVoice=!!line;setRig('lesson');updateModes('mode-learn');show('home');nextQuestion();holdVoice=false;if(line)say(line)}
function makeState(count,n=0){rods=L.numberToRods(n,count)}
function nextQuestion(){submissionLocked=false;const step=steps[current],target=step.targets[q%step.targets.length];readMode=step.kind==='read'||(step.kind==='mixed'&&q%2===1);misses=0;revealing=false;$('#step-name').textContent=`Step ${current+1}: ${step.name}`;$('#prompt').textContent=readMode?'What number is this?':`Make ${target}`;makeState(step.rods,readMode?target:0);$('#check').hidden=readMode;$('#check').disabled=false;$('#reset').disabled=readMode;$('#read-choices').hidden=!readMode;$('#read-choices').innerHTML='';if(readMode){const choices=step.choices?.[q]||mixedChoices(target);choices.forEach(n=>{const b=document.createElement('button');b.textContent=n;b.dataset.answer=n;b.addEventListener('click',()=>answerRead(n));$('#read-choices').append(b)})}renderBoard($('#board'),readMode,readMode);feedback(readMode?'Read the beads, then tap the number you see.':'Tap beads, then Check.')}
function mixedChoices(n){const a=Math.max(0,n-10),b=Math.min(999,n+10);return[n,a,b].sort(()=>.5-Math.random())}
function boardMarkup(state,hide){const count=state.length;return state.map((rod,i)=>{const digit=L.digitValue(rod),place=count-i-1;let beads=`<div class="rod-line"></div><div class="reckoning"></div>`;beads+=`<div class="bead heaven ${rod.heaven?'counted':'resting'}"></div><button class="bead-hit heaven-hit ${rod.heaven?'counted':'resting'}" data-rod="${i}" data-kind="heaven" data-index="0" aria-label="Heaven bead on ${placeName(place)} rod"></button>`;for(let n=0;n<4;n++){const active=n<rod.earth,position=active?n:n+1;beads+=`<div class="bead earth ${active?'counted':'resting'}" style="--position:${position}"></div><button class="bead-hit earth-hit ${active?'counted':'resting'}" style="--position:${position}" data-rod="${i}" data-kind="earth" data-index="${n}" aria-label="Earth bead ${n+1} on ${placeName(place)} rod"></button>`}return`<div class="rod" data-rod-wrap="${i}" style="--rod-count:${count}">${beads}<div class="digit${hide?' hidden':''}">${digit}</div></div>`}).join('')}
function placeName(p){return['ones','tens','hundreds','thousands','ten-thousands','hundred-thousands','millions'][p]||'place'}
function renderBoard(el,hide,readOnly=false){cancelGreet();el.dataset.rods=rods.length;el.setAttribute('aria-readonly',String(readOnly));el.innerHTML=boardMarkup(rods,hide);el.querySelectorAll('.bead-hit').forEach(b=>{if(readOnly)b.disabled=true;else b.addEventListener('click',()=>move(+b.dataset.rod,b.dataset.kind,+b.dataset.index,el,hide))})}
function move(i,kind,index,el,hide){if(el.id==='home-board'&&makeLocked)return;tone('tap');rods[i]=kind==='heaven'?L.toggleHeaven(rods[i]):L.setEarth(rods[i],index);renderBoard(el,hide);setTimeout(()=>tone('land'),120);if(el.id==='board'&&!readMode)feedback(L.rodsValue(rods)===target()?'That is it. Tap Check.':'Keep going. The digits show each rod.');if(el.id==='home-board'){if(mode==='make'){if(L.rodsValue(rods)===makeTarget)makeWin()}else drawBigNumber()}}
function target(){return steps[current].targets[q%steps[current].targets.length]}
function feedback(text,kind=''){const f=$('#feedback'),same=f.textContent===text;f.textContent=text;f.className=kind;if(same||holdVoice)return;const id=CLIP[text];if(id)say(id);else voiceStop()}
function check(){if(revealing||submissionLocked)return;if(L.rodsValue(rods)===target()){correct();return}misses++;tone('wrong');if(misses===1)feedback('Keep going. Try one rod at a time.');else if(misses===2){feedback(steps[current].rule,'hint');pulseWrongRods()}else reveal()}
function answerRead(n){if(submissionLocked)return;if(n===target()){correct();return}misses++;tone('wrong');if(misses===1)feedback('Look again. Only beads touching the bar count.');else if(misses===2){feedback(steps[current].rule,'hint');pulseWrongRods()}else reveal()}
function pulseWrongRods(){document.querySelectorAll('#board .rod').forEach((r,i)=>{if(L.digitValue(rods[i])!==L.digitValue(L.numberToRods(target(),rods.length)[i]))r.classList.add('hint');setTimeout(()=>r.classList.remove('hint'),1300)})}
function reveal(){revealing=true;rods=L.numberToRods(target(),rods.length);renderBoard($('#board'),false);feedback(`This is ${target()}. Watch the beads at the bar.`,'hint');tone('good');advanceTimer=setTimeout(()=>{revealing=false;advance()},1200)}
function correct(){if(submissionLocked)return;submissionLocked=true;$('#check').disabled=true;$('#read-choices').querySelectorAll('button').forEach(b=>b.disabled=true);tone('good');feedback(`You made ${target()}.`,'good');advanceTimer=setTimeout(advance,700)}
function advance(){advanceTimer=0;q++;const step=steps[current];if(q<step.targets.length){nextQuestion();return}if(!saved.completed.includes(current))saved.completed.push(current);save();renderLearn();feedback('Step complete.','good');completeTimer=setTimeout(()=>{completeTimer=0;goLearn()},650)}
function drawBigNumber(){$('#big-number').textContent=L.rodsValue(rods)}
function hideNumbersOn(){return $('#hide-numbers').getAttribute('aria-pressed')==='true'}
function setHide(hide){const b=$('#hide-numbers');b.setAttribute('aria-pressed',String(hide));b.textContent=hide?'Show numbers':'Hide numbers';$('#big-number').classList.toggle('gone',hide);renderBoard($('#home-board'),hide);if(hide)say(CLIP['Hide numbers'])}
function enterPlay(){clearTimeout(makeTimer);mode='play';setRig('free');$('#home-tools').hidden=false;updateModes('mode-play');makeState(+$('#rod-count').value);renderBoard($('#home-board'),hideNumbersOn());drawBigNumber()}
function enterMake(){clearTimeout(makeTimer);mode='make';setRig('free');$('#home-tools').hidden=true;if(hideNumbersOn())setHide(false);makeStage=saved.makeStage||0;makeStreak=0;makeLocked=false;updateModes('mode-make');newMakeRound()}
function newMakeRound(){makeState(makeStage===2?2:1);renderBoard($('#home-board'),false);makeTarget=makeStage===0?1+Math.floor(Math.random()*4):makeStage===1?1+Math.floor(Math.random()*9):10+Math.floor(Math.random()*90);$('#big-number').textContent=`Make ${makeTarget}`}
function makeWin(){if(makeLocked)return;makeLocked=true;tone('good');const board=$('#home-board');board.classList.add('made');setTimeout(()=>board.classList.remove('made'),650);makeTimer=setTimeout(()=>{makeStreak++;if(makeStreak>=3){makeStreak=0;if(makeStage<2){makeStage++;saved.makeStage=makeStage;save()}}newMakeRound();makeLocked=false},700)}
// First visit only: one earth bead on the rightmost rod nudges up and back, twice, then never again.
function scheduleGreet(){if(saved.greeted)return;saved.greeted=true;save();greetA=setTimeout(nudgeBead,1500);greetB=setTimeout(nudgeBead,8000)}
function nudgeBead(){const rod=$('#home-board .rod:last-child');if(!rod)return;const bead=rod.querySelectorAll('.bead.earth')[0];if(!bead)return;bead.classList.remove('nudge');void bead.offsetWidth;bead.classList.add('nudge')}
function cancelGreet(){clearTimeout(greetA);clearTimeout(greetB)}
let audio;function tone(kind){if(muted)return;audio ||=new (window.AudioContext||window.webkitAudioContext)();if(audio.state==='suspended')audio.resume();const now=audio.currentTime,o=audio.createOscillator(),g=audio.createGain(),f={tap:410,land:560,good:680,wrong:180}[kind];o.type=kind==='wrong'?'triangle':'sine';o.frequency.setValueAtTime(f,now);if(kind==='good')o.frequency.exponentialRampToValueAtTime(900,now+.13);g.gain.setValueAtTime(.0001,now);g.gain.exponentialRampToValueAtTime(.06,now+.008);g.gain.exponentialRampToValueAtTime(.0001,now+.18);o.connect(g).connect(audio.destination);o.start();o.stop(now+.2)}
// One persistent clip player. The first tap plays it muted so a later line (after Check's pause) still starts on iPad.
const VOICE='assets/voice/v1218/';
let voiceEl=null,voiceGen=0,voiceReady=false,holdVoice=false;
function voiceNode(){return voiceEl||(voiceEl=new Audio())}
function voiceStop(){voiceGen++;if(!voiceEl)return;try{voiceEl.pause()}catch(e){}}
function say(id){
  if(!id||muted)return;
  const gen=++voiceGen;
  try{
    const a=voiceNode();
    a.pause();
    a.muted=false;
    a.src=VOICE+id+'.m4a';
    const p=a.play();
    if(p&&p.then)p.then(()=>{if(gen!==voiceGen||muted){try{a.pause()}catch(e){}}},()=>{});
  }catch(e){}
}
function blessVoice(){
  if(voiceReady)return;
  const gen=voiceGen;
  try{
    const a=voiceNode();
    if(!a.src)a.src=VOICE+'learn-the-real-soroban-6fa84c.m4a';
    a.muted=true;
    const p=a.play();
    const ok=()=>{voiceReady=true;try{if(!muted)a.muted=false}catch(e){}if(voiceGen!==gen)return;try{a.pause()}catch(e){}};
    if(p&&p.then)p.then(ok,()=>{try{if(!muted)a.muted=false}catch(e){}});
    else ok();
  }catch(e){}
}
$('#check').addEventListener('click',check);
$('#lesson-back').addEventListener('click',goLearn);
$('#learn-back').addEventListener('click',()=>{show('home');updateModes(mode==='make'?'mode-make':mode==='lesson'?'mode-learn':'mode-play')});
$('#reset').addEventListener('click',()=>{makeState(rods.length);renderBoard($('#board'),false);feedback('Start again. Your hints are still here.');tone('tap')});
$('#home-reset').addEventListener('click',()=>{makeState(rods.length);renderBoard($('#home-board'),hideNumbersOn());drawBigNumber();tone('tap')});
$('#rod-count').addEventListener('change',()=>{if(mode!=='play')return;makeState(+$('#rod-count').value);renderBoard($('#home-board'),hideNumbersOn());drawBigNumber()});
$('#hide-numbers').addEventListener('click',()=>setHide(!hideNumbersOn()));
$('#mode-play').addEventListener('click',enterPlay);
$('#mode-learn').addEventListener('click',goLearn);
$('#mode-make').addEventListener('click',enterMake);
$('#sound').addEventListener('click',e=>{muted=!muted;e.currentTarget.setAttribute('aria-label',muted?'Turn sounds on':'Mute sounds');e.currentTarget.setAttribute('aria-pressed',String(muted));e.currentTarget.innerHTML=soundIcon(muted);if(muted)voiceStop();else tone('tap')});
document.addEventListener('pointerdown',blessVoice,{capture:true,passive:true});
document.addEventListener('touchend',blessVoice,{capture:true,passive:true});
document.addEventListener('visibilitychange',()=>{if(document.hidden)voiceStop()});
// The app opens on the abacus itself: free play ready to touch, 0 above it, the nudge scheduled after the first render.
enterPlay();scheduleGreet();
})();
