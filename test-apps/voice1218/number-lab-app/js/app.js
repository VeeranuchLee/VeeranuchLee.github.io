import {GameState} from './game-state.js?v=6055b1976-20261222115552';
import {QueueEngine} from './queue-engine.js?v=6055b1976-20261222115552';
import {RulesEngine} from './rules-engine.js?v=6055b1976-20261222115552';
import {ShopEngine} from './shop-engine.js?v=6055b1976-20261222115552';
import {CPUPlayer} from './cpu-player.js?v=6055b1976-20261222115552';
import {Renderer} from './renderer.js?v=6055b1976-20261222115552';
import {BalanceConfig as C} from './balance-config.js?v=6055b1976-20261222115552';

/* One clip at a time, on one Audio element. iPadOS rejects play() on an element
   created after a timer, so the battle-clock line ("CPU WINS") would be silent
   unless this same element has already played inside a tap. The first
   pointerdown/touchend plays it muted and pauses it. Sound off, a hidden page,
   a missing file or a blocked play is silence — never a device voice. */
class Sound {
  constructor(){
    this.on=true;this.music=false;this.didSpeak=false;this.blessed=false;this.voiceGeneration=0;
    this.voice=new Audio();this.voice.preload='auto';
    const bless=()=>{
      if(this.blessed)return;
      this.blessed=true;
      const v=this.voice,generation=this.voiceGeneration;
      try{
        if(!v.getAttribute('src'))v.src='assets/voice/v1218/number-lab-a0d42b.m4a';
        v.muted=true;v.volume=0;
        const done=()=>{
          if(this.voiceGeneration!==generation)return;
          try{v.pause()}catch{}
          v.muted=false;
          try{v.currentTime=0}catch{}
        };
        const p=v.play();
        if(p&&p.then)p.then(done,done);else done();
      }catch{}
    };
    document.addEventListener('pointerdown',bless,true);
    document.addEventListener('touchend',bless,true);
  }
  stopVoice(){try{this.voice.pause()}catch{}}
  speak(id){
    this.voiceGeneration++;
    this.stopVoice();
    if(!this.on||!id||document.hidden)return;
    this.didSpeak=true;
    try{
      const v=this.voice;
      v.muted=false;v.volume=1;
      const src='assets/voice/v1218/'+id+'.m4a';
      if(!v.src.endsWith(src))v.src=src;
      try{v.currentTime=0}catch{}
      const p=v.play();
      if(p&&p.catch)p.catch(()=>{});
    }catch{}
  }
  play(kind){if(!this.on)return;const A=window.AudioContext||window.webkitAudioContext;if(!A)return;this.c??=new A;const o=this.c.createOscillator(),g=this.c.createGain(),f={place:360,merge:620,waste:190,jackpot:980,buy:720,bomb:110,hand:510,wildcard:840,cleanup:700,invalid:150}[kind]||440;o.frequency.setValueAtTime(f,this.c.currentTime);o.frequency.exponentialRampToValueAtTime(f*1.45,this.c.currentTime+.1);g.gain.setValueAtTime(.07,this.c.currentTime);g.gain.exponentialRampToValueAtTime(.001,this.c.currentTime+.14);o.connect(g).connect(this.c.destination);o.start();o.stop(this.c.currentTime+.15)}
}

export class NumberLabApp {
  constructor(){this.sound=new Sound;this.opponentVisible=false;this.tool=null;this.handFrom=null;this.reset();this.bind()}
  reset(mode='solo',profile='QUICK',minutes=10){document.querySelector('#result').close();this.profile=profile;this.minutes=minutes;clearTimeout(this.cpuLoop);clearInterval(this.clock);this.tool=null;this.handFrom=null;this.greeted=false;this.glitchFlicker=new Set;this.cpuGlitchFlicker=new Set;this.s=new GameState({seed:Date.now(),mode});this.q=new QueueEngine(this.s);this.r=new RulesEngine(this.s,e=>{this.captureGlitchFlicker(e,this.glitchFlicker);this.sound.play(e.type==='jackpot'?'jackpot':e.type==='waste-spawn'?'waste':e.cleaned?.length?'cleanup':'merge')});this.shop=new ShopEngine(this.s,this.q);this.cpu=null;if(mode==='battle'){const cs=new GameState({seed:Date.now()+1337,mode:'battle'});this.cpu=new CPUPlayer(cs,profile,e=>this.captureGlitchFlicker(e,this.cpuGlitchFlicker));this.timeLeft=minutes*60;const go=()=>{if(!this.cpu||this.timeLeft<=0)return;if(!this.cpu.act())return this.finishBattle('cpu');this.render();this.cpuLoop=setTimeout(go,this.cpu.delay())};go();this.clock=setInterval(()=>{if(--this.timeLeft<=0)this.finishBattle();this.render()},1000)}this.renderer=new Renderer(this);this.render()}
  captureGlitchFlicker(event,target){if((event.type==='waste-spawn'||event.type==='waste-up')&&Number.isInteger(event.index))target.add(event.index)}
  bind(){
    document.addEventListener('visibilitychange',()=>{if(document.hidden)this.sound.stopVoice()});
    document.addEventListener('click',e=>{
      this.sound.didSpeak=false;
      if(e.target.closest('a'))return;
      if(e.target.closest('header h1'))return this.sound.speak('number-lab-a0d42b');
      if(e.target.id==='status'){
        if(e.target.textContent==='PLACE THE NEXT TILE'){this.sound.speak('place-the-next-tile-c2e219');if(this.sound.didSpeak)this.greeted=true}
        return;
      }
      const cell=e.target.closest('.cell');
      if(cell){this.tapCell(+cell.dataset.i);this.greet();return}
      const b=e.target.closest('[data-act]');
      if(!b){this.greet();return}
      const a=b.dataset.act;
      if(a==='hold'){this.q.hold();this.sound.play('place')}
      if(a==='tools'){document.querySelector('#toolbox').showModal();this.sound.speak('lab-toolbox-5cc49c')}
      if(a==='restart'){this.sound.stopVoice();this.reset(this.s.mode,this.profile,this.minutes)}
      if(a==='opponent'){
        this.opponentVisible=!this.opponentVisible;
        if(this.opponentVisible)this.sound.speak('show-opponent-07af18');
        else this.sound.stopVoice();
        this.sound.didSpeak=true;
      }
      if(a==='sound'){this.sound.on=!this.sound.on;if(!this.sound.on)this.sound.stopVoice();this.sound.didSpeak=true}
      if(a==='music')this.sound.music=!this.sound.music;
      if(a==='mode'){
        this.sound.stopVoice();
        this.reset(b.dataset.mode,b.dataset.profile||'QUICK',+(b.dataset.minutes||10));
        if(b.textContent.trim()==='10 MIN BATTLE')this.sound.speak('10-min-battle-7d0e23');
      }
      if(a==='buy'&&this.shop.buy(b.dataset.id))this.sound.play('buy');
      if(['bomb','hand','wildcard'].includes(a)&&this.s.inventory[a]>0){this.tool=a;document.querySelector('#toolbox').close()}
      this.render();
      this.greet();
    });
    document.querySelector('#toolbox').addEventListener('click',e=>{if(e.target===e.currentTarget)e.currentTarget.close()});
    document.querySelector('#result').addEventListener('click',e=>{const d=e.currentTarget,r=d.getBoundingClientRect();if(e.target===d&&(e.clientX<r.left||e.clientX>r.right||e.clientY<r.top||e.clientY>r.bottom))d.close()})}
  greet(){
    if(this.greeted||this.sound.didSpeak)return;
    const status=document.querySelector('#status'),toolbox=document.querySelector('#toolbox'),result=document.querySelector('#result');
    if(!status||status.textContent!=='PLACE THE NEXT TILE')return;
    if((toolbox&&toolbox.open)||(result&&result.open))return;
    this.sound.speak('place-the-next-tile-c2e219');
    if(this.sound.didSpeak)this.greeted=true;
  }
  validWildcard(i){if(this.s.board[i])return false;const counts=new Map;for(const n of this.r.neighbors(i)){const t=this.s.board[n];if(t&&['A','B'].includes(t.family)){const chain=t.family==='A'?C.familyA:C.familyB;if(t.tier!==chain.at(-1)){const k=t.family+t.tier;counts.set(k,(counts.get(k)||0)+1)}}}return [...counts.values()].some(n=>n>=2)}
  tapCell(i){if(this.s.gameOver)return;if(this.tool==='bomb'){if(this.r.bomb(i)){this.s.inventory.bomb--;this.tool=null;this.sound.play('bomb')}else this.sound.play('invalid')}else if(this.tool==='hand'){if(this.handFrom===null&&this.s.board[i])this.handFrom=i;else if(this.handFrom!==null&&!this.s.board[i]){if(this.r.hand(this.handFrom,i).ok){this.s.inventory.hand--;this.sound.play('hand')}else this.sound.play('invalid');this.handFrom=null;this.tool=null}else this.sound.play('invalid')}else if(this.tool==='wildcard'){if(!this.s.board[i]){const candidates=this.r.neighbors(i).map(n=>this.s.board[n]).filter(t=>t&&['A','B'].includes(t.family));let done=false;for(const t of candidates)if(this.r.wildcard(i,t.tier,t.family).ok){this.s.inventory.wildcard--;this.tool=null;this.sound.play('wildcard');done=true;break}if(!done)this.sound.play('invalid')}else this.sound.play('invalid')}else if(!this.s.board[i]){this.r.place(i,this.q.active);this.q.consume();this.sound.play('place')}else{this.sound.play('invalid')}if(!this.r.legal()){this.s.gameOver=true;if(this.s.mode==='battle')this.finishBattle('player');else this.saveRecord()}this.render()}
  saveRecord(){try{const old=JSON.parse(localStorage.getItem('number-lab-records')||'{}');localStorage.setItem('number-lab-records',JSON.stringify({highScore:Math.max(old.highScore||0,this.s.score),highestA:this.s.stats.highestA,jackpots:Math.max(old.jackpots||0,this.s.stats.jackpots),biggestJackpot:Math.max(old.biggestJackpot||0,this.s.stats.biggestJackpot),longestCascade:Math.max(old.longestCascade||0,this.s.stats.longestCascade),largestMerge:Math.max(old.largestMerge||0,this.s.stats.largestMerge),milestones:{...(old.milestones||{}),...this.s.stats.milestones}}))}catch{}}
  finishBattle(unable){if(!this.cpu||this.s.gameOver&&this.cpu.s.gameOver)return;clearTimeout(this.cpuLoop);clearInterval(this.clock);this.s.gameOver=true;this.cpu.s.gameOver=true;const playerWins=unable==='cpu'||(unable!=='player'&&this.s.score>=this.cpu.s.score);document.querySelector('#result-title').textContent=playerWins?'YOU WIN!':'CPU WINS';document.querySelector('#result-scores').textContent=`${this.s.score.toLocaleString()} — ${this.cpu.s.score.toLocaleString()}`;document.querySelector('#result').showModal();
    if(!playerWins)this.sound.speak('cpu-wins-b857a7');
  }
  render(){this.renderer.draw();document.querySelector('#timer').textContent=this.s.mode==='battle'?`${Math.floor(this.timeLeft/60)}:${String(this.timeLeft%60).padStart(2,'0')}`:'ENDLESS';document.querySelector('#opponent-toggle').hidden=!this.cpu;document.querySelector('#opponent-toggle').textContent=this.opponentVisible?'HIDE OPPONENT':'SHOW OPPONENT';document.querySelector('#status').textContent=this.tool?`${this.tool.toUpperCase()} ACTIVE`:this.s.gameOver?(this.cpu?'BATTLE OVER — RESTART':'BOARD FULL — RESTART'):'PLACE THE NEXT TILE';document.querySelector('[data-act="sound"]').setAttribute('aria-pressed',String(this.sound.on));document.querySelector('[data-act="music"]').setAttribute('aria-pressed',String(this.sound.music));document.querySelectorAll('[data-id]').forEach(b=>{const id=b.dataset.id;b.disabled=this.s.shopStock[id]<=0||this.s.credits<C.prices[id];const stock=b.querySelector('.stock');if(stock)stock.textContent=`×${this.s.shopStock[id]}`})}
}

window.__numberLab=new NumberLabApp;
