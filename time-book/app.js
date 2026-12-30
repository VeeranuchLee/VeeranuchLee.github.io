// Pip’s day, lessons, practice and World.
(function () {
  'use strict';
  /* Outlines are for the keyboard: see .by-touch in styles.css. */
  document.addEventListener('pointerdown',()=>document.documentElement.classList.add('by-touch'),true);
  document.addEventListener('keydown',()=>document.documentElement.classList.remove('by-touch'),true);

  var CLOCK = window.TimeBookClock;
  var STORE_KEY = 'time-book-progress-v1';
  var CG={back:'<svg viewBox="0 0 24 24" aria-hidden="true" focusable="false"><path d="M15 5l-7 7 7 7" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round"/></svg>',forward:'<svg viewBox="0 0 24 24" aria-hidden="true" focusable="false"><path d="M9 5l7 7-7 7" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round"/></svg>',up:'<svg viewBox="0 0 24 24" aria-hidden="true" focusable="false"><path d="M12 19V5M6 11l6-6 6 6" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round"/></svg>',down:'<svg viewBox="0 0 24 24" aria-hidden="true" focusable="false"><path d="M12 5v14M6 13l6 6 6-6" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round"/></svg>',check:'<svg viewBox="0 0 24 24" aria-hidden="true" focusable="false"><path d="M5 12.5l4.5 4.5L19 7.5" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round"/></svg>'};

  /* ------------------------------------------------------------------ *
   * Progress
   * ------------------------------------------------------------------ */

  let canSave=true;
  function loadProgress() {
    try {
      const raw=localStorage.getItem(STORE_KEY);
      if (raw===null) return {};
      const saved=JSON.parse(raw);
      if (saved && typeof saved==='object' && !Array.isArray(saved)) return saved;
      canSave=false;
      return {};
    } catch (err) {
      canSave=false; // Keep an unreadable save intact.
      return {};
    }
  }

  function saveProgress(progress) {
    if (!canSave) return;
    try {
      localStorage.setItem(STORE_KEY, JSON.stringify(progress));
    } catch (err) {
      /* Storage is full or blocked. The child can still play; only the ticks are
         lost, which is not worth interrupting anyone over. */
    }
  }

  var progress = loadProgress();

  function markDone(key) {
    progress[key] = true;
    saveProgress(progress);
  }

  var SVG_NS = 'http://www.w3.org/2000/svg';

  var ICONS = {
    /* The one speaker shape the book uses, with a slash for muted -- same
       geometry as writing-book/vocab.js and math-app/magic-spelling.html, so
       "say that again" reads as the same control in every app it appears in. */
    speaker: [
      ['path', { d: 'M11 5 6 9H3v6h3l5 4V5z', fill: 'currentColor', stroke: 'none' }],
      ['path', { d: 'M15.5 8.5a5 5 0 0 1 0 7' }],
      ['path', { d: 'M18.5 6a9 9 0 0 1 0 12' }]
    ],
    muted: [
      ['path', { d: 'M11 5 6 9H3v6h3l5 4V5z', fill: 'currentColor', stroke: 'none' }],
      ['line', { x1: 16, y1: 9, x2: 22, y2: 15 }],
      ['line', { x1: 22, y1: 9, x2: 16, y2: 15 }]
    ],
    home: [
      ['path', { d: 'M4 11.6 12 5l8 6.6' }],
      ['path', { d: 'M6.3 10.3v8.4a1 1 0 0 0 1 1h9.4a1 1 0 0 0 1-1v-8.4' }],
      ['path', { d: 'M10.4 19.7v-4.9h3.2v4.9' }]
    ],
    pin: [
      ['path', { d: 'M12 21s-6.5-5.2-6.5-10a6.5 6.5 0 0 1 13 0C18.5 15.8 12 21 12 21z' }],
      ['circle', { cx: 12, cy: 10.6, r: 2.4 }]
    ],
    clockface: [
      ['circle', { cx: 12, cy: 12, r: 8.5 }],
      ['path', { d: 'M12 7.6V12l3.2 1.9' }]
    ],
    dice: [
      ['rect', { x: 4.2, y: 4.2, width: 15.6, height: 15.6, rx: 3.6 }],
      ['circle', { cx: 8.6, cy: 8.6, r: 1.35, fill: 'currentColor', stroke: 'none' }],
      ['circle', { cx: 12, cy: 12, r: 1.35, fill: 'currentColor', stroke: 'none' }],
      ['circle', { cx: 15.4, cy: 15.4, r: 1.35, fill: 'currentColor', stroke: 'none' }]
    ],
    bulb: [
      ['path', { d: 'M12 3.6a5.8 5.8 0 0 1 3.5 10.4c-.7.5-1 1.2-1 2h-5c0-.8-.3-1.5-1-2A5.8 5.8 0 0 1 12 3.6z' }],
      ['path', { d: 'M9.8 18.9h4.4' }],
      ['path', { d: 'M10.6 21.1h2.8' }]
    ],
    /* The gold star a finished card carries, and the ones that rise from the
       clock when she is right. Drawn, like every glyph a child can see. */
    star: [
      ['path', { d: 'M12 2.9l2.6 5.4 5.9.8-4.3 4.2 1.1 5.9L12 16.4l-5.3 2.8 1.1-5.9-4.3-4.2 5.9-.8z', fill: 'currentColor', stroke: 'none' }]
    ],
    /* c5's scenarios, one drawing per DOINGS row in elapsed.js. */
    car: [
      ['path', { d: 'M3.6 16.4v-3.1a1.6 1.6 0 0 1 1.3-1.6l2.7-.5 1.9-3A2 2 0 0 1 11.2 7h3a2 2 0 0 1 1.7.9l1.9 3 2.6.5a1.6 1.6 0 0 1 1.3 1.6v3.4H3.6z' }],
      ['circle', { cx: 8.1, cy: 17.9, r: 1.5 }],
      ['circle', { cx: 15.9, cy: 17.9, r: 1.5 }]
    ],
    walk: [
      ['circle', { cx: 13.2, cy: 4.1, r: 1.9 }],
      ['path', { d: 'M12.8 6.5 11 12.2' }],
      ['path', { d: 'M11 12.2l3.3 2.1.7 5.3' }],
      ['path', { d: 'M11 12.2 8.1 15.3l-.6 4.6' }],
      ['path', { d: 'M12.2 8.4l3.9 2.3' }],
      ['path', { d: 'M12.2 8.4 8.4 9.8' }]
    ],
    cupcake: [
      ['path', { d: 'M6.4 13.2a5.6 5.6 0 0 1 11.2 0' }],
      ['path', { d: 'M7.4 13.2l1 6a1.3 1.3 0 0 0 1.3 1.1h4.6a1.3 1.3 0 0 0 1.3-1.1l1-6' }],
      ['circle', { cx: 12, cy: 5.4, r: 1.5 }]
    ],
    book: [
      ['path', { d: 'M12 6.6C10.4 5.1 8 4.6 4.4 4.9a.8.8 0 0 0-.7.8v11.6c0 .4.3.8.8.8 3.3-.2 5.9.2 7.5 1.7 1.6-1.5 4.2-1.9 7.5-1.7.5 0 .8-.4.8-.8V5.7a.8.8 0 0 0-.7-.8C16 4.6 13.6 5.1 12 6.6z' }],
      ['path', { d: 'M12 6.6v12.4' }]
    ],
    puzzle: [
      ['path', { d: 'M4 8.6h4.1a2.3 2.3 0 1 1 4.6 0H20V21h-7.6a2.3 2.3 0 1 0-4.6 0H4z' }]
    ],
    piano: [
      ['rect', { x: 3.6, y: 6.6, width: 16.8, height: 10.8, rx: 1.6 }],
      ['path', { d: 'M3.6 12.6h16.8' }],
      ['path', { d: 'M9.2 12.6v4.8M14.8 12.6v4.8' }],
      ['rect', { x: 7.2, y: 6.6, width: 3.2, height: 4, rx: 1, fill: 'currentColor', stroke: 'none' }],
      ['rect', { x: 13.6, y: 6.6, width: 3.2, height: 4, rx: 1, fill: 'currentColor', stroke: 'none' }]
    ],
    swim: [
      ['circle', { cx: 7.4, cy: 7.2, r: 2.1 }],
      ['path', { d: 'M3 14.2c1.7-2.9 4.6-4.2 7.7-3.6 2.4.5 4.3-.3 5.6-2.2' }],
      ['path', { d: 'M2.8 17.3q2.3-2.3 4.6 0t4.6 0t4.6 0t4.6 0' }],
      ['path', { d: 'M5.5 20.4q2.3-2.3 4.6 0t4.6 0t4.6 0' }]
    ],
    film: [
      ['path', { d: 'M3.8 9.8 5.6 5h14.8l-1.8 4.8H3.8z' }],
      ['rect', { x: 3.8, y: 9.8, width: 16.6, height: 9, rx: 1.6 }],
      ['path', { d: 'M8.9 9.2 7.6 5.7M13.2 9.2 11.9 5.7M17.5 9.2 16.2 5.7' }]
    ],
    party: [
      ['rect', { x: 5.2, y: 12.4, width: 13.6, height: 6, rx: 1.4 }],
      ['path', { d: 'M5.2 15.3q1.7 1.7 3.4 0t3.4 0t3.4 0t3.4 0' }],
      ['path', { d: 'M12 12.4V8.9' }],
      ['path', { d: 'M12 5.9c.9.6 1.5 1.2 1.5 2a1.5 1.5 0 0 1-3 0c0-.8.6-1.4 1.5-2z' }]
    ],
    train: [
      ['rect', { x: 4.4, y: 9.6, width: 15.2, height: 7.4, rx: 1.5 }],
      ['rect', { x: 6, y: 5.8, width: 3, height: 3.8, rx: .8 }],
      ['rect', { x: 13, y: 11.4, width: 4.2, height: 3, rx: .8 }],
      ['circle', { cx: 8, cy: 18.6, r: 1.7 }],
      ['circle', { cx: 15.6, cy: 18.6, r: 1.7 }],
      ['path', { d: 'M3.4 21.4h17.2' }]
    ]
  };

  function icon(name) {
    var root = document.createElementNS(SVG_NS, 'svg');
    root.setAttribute('viewBox', '0 0 24 24');
    root.setAttribute('class', 'ui-icon');
    root.setAttribute('aria-hidden', 'true');
    var g = document.createElementNS(SVG_NS, 'g');
    g.setAttribute('fill', 'none');
    g.setAttribute('stroke', 'currentColor');
    g.setAttribute('stroke-width', '2.2');
    g.setAttribute('stroke-linecap', 'round');
    g.setAttribute('stroke-linejoin', 'round');
    (ICONS[name] || []).forEach(function (shape) {
      var node = document.createElementNS(SVG_NS, shape[0]);
      Object.keys(shape[1]).forEach(function (key) {
        node.setAttribute(key, shape[1][key]);
      });
      g.appendChild(node);
    });
    root.appendChild(g);
    return root;
  }
  function h(tag, attrs, children) {
    var node = document.createElement(tag);
    if (attrs) {
      Object.keys(attrs).forEach(function (key) {
        if (key === 'class') node.className = attrs[key];
        else if (key === 'text') node.textContent = attrs[key];
        else if (key === 'html') node.innerHTML = attrs[key];
        else if (key.slice(0, 2) === 'on') node.addEventListener(key.slice(2), attrs[key]);
        else node.setAttribute(key, attrs[key]);
      });
    }
    (children || []).forEach(function (child) {
      if (child) node.appendChild(child);
    });
    return node;
  }
  function shuffle(list) {
    var out = list.slice();
    for (var i = out.length - 1; i > 0; i -= 1) {
      var j = Math.floor(Math.random() * (i + 1));
      var swap = out[i];
      out[i] = out[j];
      out[j] = swap;
    }
    return out;
  }

  function pick(list) {
    return list[Math.floor(Math.random() * list.length)];
  }

  var screen = document.getElementById('screen');
  var MECHANISM_STEPS = [
    {
      key: 'hour',
      title: 'The short hand tells the hour',
      body: 'Drag the short fat hand. It walks around the circle once, past all twelve numbers. ' +
            'Where it points is the hour.',
      face: 'numbers', ring: false, step: 60, hands: 'hour',
      say: function (minutes) { return CLOCK.spoken(minutes); }
    },
    {
      key: 'between',
      title: 'It can point between two numbers',
      body: 'Now it moves in smaller steps. Halfway between 3 and 4 is not three, and it is not ' +
            'four. It is somewhere inside the hour.',
      face: 'numbers', ring: false, step: 15, hands: 'hour',
      say: function (minutes) { return CLOCK.spoken(minutes); }
    },
    {
      key: 'minute',
      title: 'The long hand counts minutes',
      body: 'Drag the long thin hand all the way round. That whole trip is one hour — sixty ' +
            'minutes. Watch what the short hand does while you drag.',
      face: 'numbers', ring: false, step: 1, hands: 'both',
      say: function (minutes) { return CLOCK.digital(minutes); }
    },
    {
      key: 'ring',
      title: 'The numbers mean two things',
      body: 'Here is the secret. Every number is an hour for the short hand — and a jump of five ' +
            'minutes for the long hand. The 3 means three o’clock, and it also means fifteen ' +
            'minutes. Both systems live on one face.',
      face: 'numbers', ring: true, step: 5, hands: 'both',
      say: function (minutes) { return CLOCK.digital(minutes); }
    },
    {
      key: 'free',
      title: 'Try it yourself',
      body: 'Move both hands anywhere. The clock will always tell you what it says.',
      face: 'numbers', ring: true, step: 1, hands: 'both',
      say: function (minutes) { return CLOCK.spoken(minutes); }
    }
  ];
  var STAGES = [
    { key: 's1', name: 'O’clock',         step: 60, pool: everyHour,    naming: false, show: 180 },
    { key: 's2', name: 'Half past',       step: 30, pool: everyHalf,    naming: false, show: 210 },
    { key: 's3', name: 'Quarters',        step: 15, pool: everyQuarter, naming: false, show: 195 },
    { key: 's4', name: 'Five minutes',    step: 5,  pool: everyFive,    naming: false, show: 200 },
    { key: 's5', name: 'Every minute',    step: 1,  pool: everyMinute,  naming: false, show: 187 },
    { key: 's6', name: 'Past and to',     step: 5,  pool: everyFive,    naming: true,  show: 225 },
    { key: 's7', name: 'Any time at all', step: 1,  pool: everyMinute,  naming: true,  show: 223 }
  ];

  function everyHour()    { return Math.floor(Math.random() * 12) * 60; }
  function everyHalf()    { return Math.floor(Math.random() * 24) * 30; }
  function everyQuarter() { return Math.floor(Math.random() * 48) * 15; }
  function everyFive()    { return Math.floor(Math.random() * 144) * 5; }
  function everyMinute()  { return Math.floor(Math.random() * 720); }

  var ROUND_LENGTH = 6;
  function distractors(minutes, granularity) {
    var hour = Math.floor(minutes / 60) % 12;
    var minute = minutes % 60;
    var out = [];

    if (granularity >= 15) {
      [granularity, -granularity, granularity * 2, -granularity * 2, 60, -60]
        .forEach(function (delta) {
          var value = CLOCK.clampMinutes(minutes + delta);
          if (value !== minutes && out.indexOf(value) === -1) out.push(value);
        });
      return out;
    }

    // Hands swapped: read the hour hand's position as minutes, and the minute
    // hand's position as an hour.
    var swappedHour = Math.round(minute / 5) % 12;
    var swappedMinute = (hour === 0 ? 12 : hour) * 5 % 60;
    out.push(swappedHour * 60 + swappedMinute);

    // "to" said against the hour the hand has already left.
    if (minute > 30) out.push(((hour + 11) % 12) * 60 + minute);

    out.push(CLOCK.clampMinutes(minutes + 5));
    out.push(CLOCK.clampMinutes(minutes - 5));
    out.push(CLOCK.clampMinutes(minutes + 60));

    var seen = {};
    seen[minutes] = true;
    return out.filter(function (value) {
      if (seen[value]) return false;
      seen[value] = true;
      return true;
    });
  }

  /* One time, in the register the question is testing. `naming` picks the
     "quarter past three" form where the time has one; a whole hour only ever has
     "three o'clock", so it falls back rather than inventing a phrasing. */
  function phrase(minutes, naming) {
    var all = CLOCK.names(minutes);
    return naming && all.length > 1 ? all[1] : all[0];
  }

  /* How an option is written.
     Only steps 6 and 7 are about what a time is CALLED, so only they use words.
     Everywhere else the answer is digits -- "3:45", not "three forty-five".

     This is the difference between a child reading a clock and a child reading
     English. Four phrases like "twenty-five minutes past nine" put a reading test
     in front of the actual skill, and digits are recognised years earlier than
     those words are. The voice still says the words aloud, so the naming is still
     being taught; it just is not the gate. */
  function optionLabel(minutes, stage) {
    return stage.naming ? phrase(minutes, true) : CLOCK.digital(minutes);
  }
  var FACES = [
    { key: 'ticks',   label: 'Tick marks',     note: 'Every mark is a minute.' },
    { key: 'roman',   label: 'Roman numbers',  note: 'On old clocks and towers.' },
    { key: 'bare',    label: 'Nothing at all', note: 'No numbers. Can you still tell?' },
    { key: 'digital', label: 'A screen',       note: 'No hands.' },
    { key: 'h24',     label: '24-hour time',   note: 'After midday: 13, 14, 15…' }
  ];

  function digitalOptions(target) {
    var hour = Math.floor(target / 60) % 12;
    var minute = target % 60;

    /* Each option must sit at least MIN_GAP from every other, or two dials look
       the same. The hand swap is the reason this guard exists: near 3:15 the two
       hands are almost symmetric, so swapping them lands on 3:16 -- a one-minute
       difference, indistinguishable at this size. When the swap is too close it
       is dropped and an hour-out takes its place. */
    var MIN_GAP = 25;
    var wrong = [];
    function farEnough(value) {
      return [target].concat(wrong).every(function (other) {
        var d = Math.abs(value - other);
        return Math.min(d, 720 - d) >= MIN_GAP;
      });
    }

    [
      (Math.round(minute / 5) % 12) * 60 + ((hour === 0 ? 12 : hour) * 5) % 60,  // hands swapped
      CLOCK.clampMinutes(target + 60),                                          // an hour late
      CLOCK.clampMinutes(target - 60),                                          // an hour early
      CLOCK.clampMinutes(target + 30),                                          // half an hour out
      CLOCK.clampMinutes(target + 150)                                          // a last resort
    ].forEach(function (value) {
      if (wrong.length < 2 && farEnough(value)) wrong.push(value);
    });
    return shuffle(wrong.concat([target]));
  }
  const P = window.Pip, W = window.TimeBookWorld, E = window.TimeBookElapsed;
  const wrap = t => P.mod(t,720);
  const digits = t => CLOCK.digital(wrap(t));
  const stamp = t => digits(t)+(P.mod(t,1440)<720?' AM':' PM');
  const box = (cls='',text='') => h('div',{class:cls,text});
  const button = (text,onclick,cls='') => h('button',{class:cls,text,onclick});
  const dial = (host,minutes,face='numbers') => new CLOCK.Clock(host,{minutes,face});
  const path = name => window.pipPictures?.[name] || 'assets/pip/'+name+'.webp';
  const span = n => n+' minute'+(n===1?'':'s');
  let timer, peek, quiet, context, lastTick = -Infinity, sequence=0;
  const clips = location.protocol==='file:' ? {} : {'Which clock is showing this time?':'assets/voice/v1218b/which-clock-is-showing-this-time-66922a.m4a'};
  const player = new Audio();
  const soundOn = () => progress.speech !== false;
  function stop() {
    sequence++;
    player.onended = null;
    player.pause();
  }
  function say(lines) {
    stop();
    const ticket = sequence;
    function play(i) {
      if (ticket!==sequence || !soundOn() || !clips[lines[i]]) return;
      player.src = clips[lines[i]];
      player.onended = () => setTimeout(()=>play(i+1),320);
      player.play()?.catch(()=>{});
    }
    play(0);
  }
  let refresh = ()=>{};
  function replay(lines) {
    const b = button('',()=>say(lines()),'replay');
    b.append(icon('speaker'));
    b.setAttribute('aria-label','Hear it again');
    refresh = async () => {
      const list = lines(), key = list.join('|');
      b.hidden = true;
      if (!soundOn() || !list.length || !list.every(line=>clips[line])) return;
      if (!navigator.onLine) {
        try {
          for (const line of list) if (!await caches.match(clips[line])) return;
        } catch { return; }
      }
      if (key===lines().join('|') && soundOn()) b.hidden=false;
    };
    refresh();
    return b;
  }
  for (const event of ['online','offline']) window.addEventListener(event,()=>refresh());
  if (location.protocol!=='file:') fetch('audio/clips.json').then(r=>r.json()).then(data=>{
    for (const [line,id] of Object.entries(data.texts)) clips[line]=data.base+id+'.m4a';
    refresh();
  }).catch(()=>{});
  document.addEventListener('pointerdown',()=>{
    if (!soundOn()) return;
    try {
      context ||= new (window.AudioContext || window.webkitAudioContext)();
      if (context.state==='suspended') context.resume().catch(()=>{});
    } catch {}
  },{passive:true});
  function note(chime=false) {
    if (!soundOn() || !context) return;
    const t=context.currentTime;
    if (!chime && t-lastTick<.25) return;
    lastTick=t;
    (chime?[659,988]:[470]).forEach((hz,i)=>{
      const o=context.createOscillator(), g=context.createGain(), at=t+.12*i;
      o.frequency.value=hz;
      g.gain.setValueAtTime(0,at);
      g.gain.linearRampToValueAtTime(chime ? .065 : .026,at+.005);
      g.gain.exponentialRampToValueAtTime(.0001,at+(chime ? .45 : .055));
      o.connect(g).connect(context.destination);
      o.start(at); o.stop(at+.5);
    });
  }
  function page(title,back,style) {
    clearInterval(timer);
    clearTimeout(peek);
    clearTimeout(quiet);
    stop();
    refresh=()=>{};
    screen.replaceChildren();
    screen.className=style;
    const header=h('header'), heading=h('h1',{text:title});
    const exit=back?button('',back,'cg-back'):h('a',{class:'cg-back',href:'https://veeranuchlee.github.io/children-apps/'});
    exit.innerHTML=CG.back;
    exit.setAttribute('aria-label',back?'Back':'Back to Children Games');
    const mute=button('',()=>{
      progress.speech=!soundOn();
      saveProgress(progress);
      stop();
      if (!soundOn() && context) { context.close(); context=null; lastTick=-Infinity; }
      update(); refresh();
    },'mute');
    function update() {
      mute.replaceChildren(icon(soundOn()?'speaker':'muted'));
      mute.setAttribute('aria-label',soundOn()?'Sound off':'Sound on');
      mute.setAttribute('aria-pressed',soundOn());
    }
    update();
    header.append(exit,heading,mute);
    screen.append(header);
    return {header,heading};
  }
  function popup(title,cls='') {
    const d=h('dialog',{class:cls,'aria-label':title});
    const row=box('row');
    row.append(h('h2',{text:title}),button('Close',()=>d.close()));
    d.append(row);
    d.onclick=e=>{
      if(e.target!==d) return;
      const r=d.getBoundingClientRect();
      if (e.clientX<r.left || e.clientX>r.right || e.clientY<r.top || e.clientY>r.bottom) d.close();
    };
    d.onclose=()=>d.remove();
    screen.append(d);
    d.showModal();
    return d;
  }

  /* ------------------------------------------------------------------ *
   * All clocks -- the one menu. Every activity is a picture card on a
   * single screen with no scrolling: Hands, the seven Read steps, the
   * five Faces, the five How long? games and World. Grouped by card
   * colour, nothing locked, and a small gold star on anything the
   * existing progress already says is done.
   * ------------------------------------------------------------------ */
  function clocks() {
    page('All clocks',home,'all-clocks');
    const grid=box('cards');
    const entries=[
      {label:'Hands',key:'c1:free',colour:'g1',time:210,open:()=>hands()},
      ...STAGES.map(s=>({label:s.name,key:'c2:'+s.key,colour:'g2',time:s.show,open:()=>round('read',s)})),
      ...FACES.map(f=>({label:f.label,key:'c3:'+f.key,colour:'g3',time:205,face:f.key,open:()=>round('face',f)})),
      ...E.STEPS.map(s=>({label:s.name,key:'c5:'+s.key,colour:'g4',time:s.show.at,sweep:s.show.lasting,open:()=>round('long',s)})),
      {label:'World',colour:'g1',map:true,open:world}
    ];
    for (const e of entries) {
      const card=button('',e.open,'card '+e.colour+(e.key&&progress[e.key]?' done':''));
      const preview=box('preview');
      if (e.map) {
        const map=W.buildMap(()=>{});
        map.root.querySelector('.wc-pins').remove();
        preview.append(map.root);
      } else if (e.face==='digital'||e.face==='h24') {
        preview.classList.add('digital');
        preview.textContent=e.face==='digital'?'3:25':'15:25';
      } else {
        const c=dial(preview,e.time,e.face||'numbers');
        if (e.sweep) c.setSweep(e.time,e.sweep);
      }
      card.append(preview,e.label);
      if (e.key&&progress[e.key]) {
        const gold=box('done-star');
        gold.append(icon('star'));
        card.append(gold);
      }
      grid.append(card);
    }
    screen.append(grid);
  }

  /* ------------------------------------------------------------------ *
   * The painted room. The scene's own painting fills the screen behind
   * a soft panel, softly blurred and lightened; Pip looks in through a
   * sharp round window beside the question. Only the seven existing
   * pictures are ever used.
   * ------------------------------------------------------------------ */
  function room(scene) {
    screen.classList.add('has-room');
    const wall=h('div',{class:'room'});
    wall.style.backgroundImage='url("'+path(scene)+'")';
    screen.append(wall);
  }
  function pipWin(scene) {
    const win=h('div',{class:'pip '+scene});
    win.style.backgroundImage='url("'+path(scene)+'")';
    return win;
  }
  function askRow(scene,node) {
    const row=box('ask');
    row.append(pipWin(scene),node);
    return row;
  }
  /* Pip answers. One hop when she is right, one head tilt when she is
     not; never a cross, never red, and no score anywhere. */
  function react(win,ok) {
    if(!win) return;
    win.classList.remove('hop');win.classList.remove('tilt');
    void win.offsetWidth;
    win.classList.add(ok?'hop':'tilt');
    setTimeout(()=>{win.classList.remove('hop');win.classList.remove('tilt');},760);
  }
  function sparkle(host) {
    if(!host) return;
    [[12,18],[34,8],[56,22],[78,10],[24,46]].forEach((at,i)=>{
      const s=h('div',{class:'star'});
      s.style.left=at[0]+'%';s.style.top=at[1]+'%';s.style.animationDelay=(i*90)+'ms';
      s.append(icon('star'));
      host.append(s);
      setTimeout(()=>s.remove(),980);
    });
  }
  /* After six turns the sharp painting comes forward full size, with
     stars and the two ways on. */
  function party(scene,again) {
    const over=h('div',{class:'party'});
    over.style.backgroundImage='url("'+path(scene)+'")';
    [[8,16],[78,12],[22,58],[68,50],[44,24],[88,70],[6,76]].forEach((at,i)=>{
      const s=h('div',{class:'star'});
      s.style.left=at[0]+'%';s.style.top=at[1]+'%';s.style.animationDelay=(i*150)+'ms';
      s.append(icon('star'));
      over.append(s);
    });
    const actions=box('row big');
    actions.append(button('Again',again,'primary'),button('All clocks',clocks,'primary'));
    over.append(actions);
    screen.append(over);
  }
  const art = {
    sleep:'Pip sleeps under stars.',wake:'Two bright eyes peek out!',school:'Who packed a kitten?',
    home:'What’s under the lid?',snack:'A mango twin!',bath:'A bubble on Pip’s nose!',story:'One last yawn…'
  };
  let current=0;
  function day(index=current) {
    current=index;
    const [name,id,easy,goal,hard]=P.moments[index];
    const start=P.moments.every(m=>progress['pip:'+m[1]])?hard:easy;
    let time=start, words=false, moved=false, lastScene;
    const {header}=page('Pip’s day',null,'day');
    const target=box('goal',name+' · '+stamp(goal));
    header.insertBefore(target,header.lastChild);
    const menu=button('More clocks',clocks,'more');
    menu.prepend(icon('clockface'));
    header.insertBefore(menu,header.lastChild);
    const spread=box('spread'), picture=box('picture'), host=box('dial');
    const images={};
    for (const [key,alt] of Object.entries(art)) {
      images[key]=h('img',{src:path(key),alt,draggable:'false'});
      picture.append(images[key]);
    }
    const clock=dial(host,start);
    const bar=box('row controls'), distance=box('distance'), tabs=box('row tabs');
    const spoken=()=>[W.register(wrap(time),words?'past-to':'digital')];
    const read=button('',()=>{words=!words; draw(); say(spoken());},'readout');
    const ring=button('5, 10…',()=>{clock.setRing(!clock.ring); ring.setAttribute('aria-pressed',clock.ring);});
    const again=button('Again',()=>{time=start; words=moved=false; clock.setRing(false); ring.setAttribute('aria-pressed',false); stop(); draw();});
    bar.append(read,replay(spoken),distance,ring,again);
    P.moments.forEach(([label,key],i)=>{
      const b=button('',()=>day(i),'tab '+key);
      b.setAttribute('aria-label',label);
      b.setAttribute('aria-pressed',i===index);
      b.style.backgroundImage='url("'+path(i===4?'story':key)+'")';
      tabs.append(b);
    });
    spread.append(picture,host);
    screen.append(spread,bar,tabs);
    function show(scene) {
      if (scene!==lastScene) {
        for (const [key,img] of Object.entries(images)) {
          img.classList.toggle('show',key===scene);
          img.setAttribute('aria-hidden',key!==scene);
        }
        lastScene=scene;
      }
    }
    function draw(arrival=false) {
      clock.set(time);
      clearTimeout(peek);
      const scene=P.scene(time);
      // Reaching the exact time from just AFTER it should play the joke too.
      if (arrival && lastScene===scene) {
        show(P.scene(goal-5));
        peek=setTimeout(()=>show(scene),280);
      } else show(scene);
      const delta=time-start;
      const travel=Math.min(goal-start,Math.max(0,delta));
      clock.setSweep(start,moved?travel:goal-start);
      const ticks=clock.faceLayer.querySelectorAll('.clock-tick');
      ticks.forEach((tick,i)=>{
        const elapsed=P.mod(i-start,60);
        tick.classList.toggle('counted',elapsed>0 && elapsed<=travel);
      });
      clock.svg.classList.toggle('guide',!moved);
      const reached=P.mod(time,1440)===goal;
      target.classList.toggle('won',reached);
      const caption=reached?art[id]:name+' · '+stamp(goal);
      if(target.textContent!==caption) target.textContent=caption;
      target.setAttribute('aria-live','polite');
      distance.textContent=delta>0 && time<=goal ? span(delta) : '';
      ring.hidden=!moved;
      read.classList.toggle('words',words);
      read.textContent=words?phrase(wrap(time),true):stamp(time);
      refresh();
    }
    P.wind(clock,5,delta=>{
      if (!delta) return;
      stop();
      time+=delta;
      moved=true;
      const arrived=P.mod(time,1440)===goal;
      if (arrived && !progress['pip:'+id]) markDone('pip:'+id);
      note(arrived);
      draw(arrived);
    });
    draw();
  }
  const home = ()=>day();
  function hands(i=0,time=120) {
    const lesson=MECHANISM_STEPS[i], free=i===4;
    const step=[60,30,1,5,1][i];
    time=Math.round(time/step)*step;
    page(free?'My clock':'Hands',clocks,'lesson');
    room('school');
    markDone('c1:'+lesson.key);
    const board=box('board'), area=box('pair'), side=box('column'), host=box('dial'), example=box('example');
    const clock=dial(host,time);
    const model=dial(example,[180,210,195,200,220][i]);
    if(i<2) model.svg.classList.add('clock--hour-only');
    model.setRing(i===3);
    clock.setRing(i===3);
    let hidden=free, pin=null, words=false;
    const line=box('instruction',[
      'Move the short hand to 3.', 'Stop halfway from 3 to 4.',
      'Take the long hand all the way around.', 'Count by fives to 20.',
      'Copy a clock near you.'
    ][i]);
    const ask=askRow('school',line);
    const read=button('',()=>{words=!words; draw(); say(lines());},'readout');
    const lines=()=>hidden?[]:[W.register(wrap(time),words?'past-to':'digital')];
    const row=box('row');
    row.append(read,replay(lines));
    const reveal=button('Show',()=>{hidden=!hidden; stop(); draw();});
    const until=button('How long until?',()=>{
      stop();
      if (pin===null) {pin=time; hidden=false;}
      else {time=pin; pin=null;}
      draw();
    },'primary');
    /* The goal hand on the target clock glows after four quiet seconds.
       Any touch of the working clock settles it and restarts the wait. */
    const glow=free?'':(i<2?'glow-h':'glow-m');
    function arm() {
      clearTimeout(quiet);
      if(!glow) return;
      model.svg.classList.remove('glow-h');model.svg.classList.remove('glow-m');
      quiet=setTimeout(()=>model.svg.classList.add(glow),4000);
    }
    function draw() {
      clock.set(time);
      clock.setSweep(pin??0,pin===null?0:time-pin);
      read.hidden=hidden;
      read.textContent=words?phrase(wrap(time),true):digits(time);
      read.classList.toggle('words',words);
      reveal.textContent=hidden?'Show':'Hide';
      until.textContent=pin===null?'How long until?':'Reset';
      if (free) {
        line.textContent=pin===null?'Copy a clock near you.':'From '+digits(pin)+' · '+span(time-pin);
        example.textContent=pin===null?'?':'Up to 55 minutes';
      }
      refresh();
    }
    P.wind(clock,step,delta=>{
      stop(); arm();
      const was=time;
      time=pin===null?time+delta:Math.max(pin,Math.min(pin+55,time+delta));
      if (Math.floor(was/5)!==Math.floor(time/5)) note();
      draw();
    },i<2);
    const duo=box('duo');
    duo.append(example,ask);
    side.append(duo,row);
    if(free) {
      example.className='mystery';
      const tools=box('row');
      tools.append(reveal,until);
      side.append(tools);
    } else side.append(button(i===3?'My clock':'Next',()=>hands(i+1,time),'primary'));
    area.append(host,side); board.append(area); screen.append(board); arm(); draw();
  }

  function round(type,level) {
    const duration=type==='long', face=type==='face', key=level.key;
    let misses=0, turn=0;
    function ask() {
      const last=++turn===ROUND_LENGTH;
      /* The question is drawn before the page, because the room's painting
         follows the time in it. */
      const forward=turn%2===1;
      let q=null, target=0, scene='school';
      if (duration) {
        q=E.question(level,forward);
        scene=P.scene(q.shown??q.start??q.cards[0].start);
      } else {
        target=face?(['ticks','bare'].includes(key)?everyFive():everyMinute()):level.pool();
        scene=P.scene(target);
      }
      page((level.name||level.label)+'  ·  '+turn+' / 6',clocks,'practice'+(last?' plain':''));
      room(scene);
      const board=box('board'), area=box('pair'), stage=box('stage'), side=box('column answers');
      const asking=box('ask'), prompt=box('instruction'), choices=box('choices'), feedback=box('feedback'), actions=box('row');
      const pip=pipWin(scene);
      asking.append(pip,prompt);
      const hint=box('hint',duration && misses>=2?level.hint:'');
      side.append(asking,choices,feedback,hint,actions);
      area.append(stage,side);
      board.append(area); screen.append(board);
      let locked=false, correct, answer, lines=[], reveal=()=>{};
      function judge(b,ok) {
        if(locked) return;
        locked=true;
        for (const choice of area.querySelectorAll('.answer-choice')) choice.disabled=true;
        if (!ok) {misses++; b.classList.add('wrong'); react(pip,false);}
        if(correct) correct.classList.add('right');
        reveal(ok);
        feedback.textContent=answer;
        if(ok) {
          feedback.prepend(document.createTextNode(' '));feedback.insertAdjacentHTML('afterbegin',CG.check);
          note(true); react(pip,true); sparkle(correct||stage.querySelector('.dial'));
        }
        if (duration && misses>=2) hint.append(' '+level.hint);
        actions.replaceChildren();
        if (!duration) {
          lines=[W.register(target,level.naming?'past-to':'digital')];
          actions.append(replay(()=>lines)); say(lines);
        }
        if(last) {
          markDone(({long:'c5:',face:'c3:',read:'c2:'})[type]+key);
          /* The sixth answer lands first; then the celebration. */
          const anchor=area, encore=()=>round(type,level);
          setTimeout(()=>{if(anchor.isConnected) party(scene,encore);},900);
        } else actions.append(button('Next',ask,'primary'));
      }
      function option(label,ok) {
        const b=button(label,()=>judge(b,ok),'answer-choice');
        if(ok) correct=b;
        choices.append(b);
        return b;
      }
      function showClock(t,kind) {
        const host=box('dial');
        stage.append(host);
        return dial(host,t,kind);
      }
      if (duration) {
        area.classList.add('elapsed',q.kind);
        prompt.textContent=q.ask;
        answer=q.answerLabel;
        const arrows=[];
        function journey(card,parent) {
          const row=box('row journey');
          const first=box(), second=box();
          row.append(first,box('arrow','→'),second);
          arrows.push([dial(first,card.start),card]);
          dial(second,card.finish);
          parent.append(row);
        }
        if(q.kind==='compare') {
          area.classList.add('compare');
          for(const card of q.cards) {
            const b=button('',()=>judge(b,card.ok),'trip answer-choice');
            if(card.ok) correct=b;
            const label=box('row',card.doing.name);
            label.prepend(icon(card.doing.icon));
            b.append(label); journey(card,b); stage.append(b);
          }
          reveal=()=>{feedback.textContent=q.answerLabel; hint.textContent=q.also||'';};
        } else {
          const label=box('row activity',q.doing.name);
          label.prepend(icon(q.icon));
          stage.append(label);
          if(q.kind==='time') {
            const c=showClock(q.shown);
            const run=box('instruction',(forward?digits(q.start):'?')+' → '+(forward?'?':digits(q.finish)));
            stage.append(run);
            prompt.prepend(E.durationWords(q.lasting)+' · ');
            reveal=()=>{c.set(q.start); run.textContent=digits(q.start)+' → '+digits(q.finish);};
            arrows.push([c,q]);
          } else journey(q,stage);
          q.options.forEach(o=>option(o.label,o.ok));
        }
        const finish=reveal;
        reveal=ok=>{
          finish(ok);
          for(const [clock,card] of arrows) clock.setSweep(card.start,card.lasting);
          if(q.kind!=='compare') hint.textContent=q.also||'';
        };
        return;
      }
      answer=optionLabel(target,level);
      prompt.textContent='What time is this?';
      if(!face && [2,4,5].includes(turn)) {
        prompt.textContent='Set the hands';
        const goal=box('instruction',answer);
        choices.append(goal);
        choices.classList.add('setting');
        const clock=showClock(wrap(target+pick([60,120,180,300])));
        P.wind(clock,level.step,d=>{if(!locked) clock.set(clock.minutes+d);});
        const check=button('Check',()=>judge(check,clock.minutes===target),'primary');
        actions.append(check);
        lines=[phrase(target,level.naming)];
        reveal=ok=>{
          if(!ok) {
            const ghost=clock.handLayer.cloneNode(true);
            ghost.setAttribute('class','ghost');
            clock.svg.insertBefore(ghost,clock.handLayer);
            clock.set(target);
            hint.textContent='The dotted hands were yours.';
          }
        };
      } else if(key==='digital') {
        prompt.textContent='Which clock is showing this time?';
        stage.append(box('digital',digits(target)));
        choices.classList.add('faces');
        for (const t of digitalOptions(target)) dial(option('',t===target),t);
      } else if(key==='h24') {
        const pm=Math.random()<.5, hour=Math.floor(target/60)+(pm?12:0);
        showClock(target);
        prompt.textContent=(pm?'PM':'AM')+' · Which time?';
        const format=n=>String(n%24).padStart(2,'0')+':'+String(target%60).padStart(2,'0');
        answer=format(hour);
        for(const n of shuffle([hour,hour+12,hour+1,hour+23])) option(format(n),n===hour);
      } else {
        showClock(target,face?key:'numbers');
        const alternatives=shuffle(distractors(target,level.step||5)).slice(0,3);
        for(const t of shuffle([target,...alternatives])) option(optionLabel(t,level),t===target);
      }
      if(!lines.length) lines=[key==='h24'?'What time is this?':prompt.textContent];
      actions.append(replay(()=>lines));
    }
    ask();
  }
  function world() {
    const zone=W.deviceZone(), local=W.cityForZone(zone);
    let instant=new Date(), live=true, city=local, words=false, lines=[], details=[];
    const nowHome=W.readZone(zone,instant);
    page('World',clocks,'world');
    room(P.scene(nowHome.hour24*60+nowHome.minute));
    const board=box('board'), area=box('pair'), left=box('column'), right=box('column');
    const map=W.buildMap(visit), chart=box('map');
    map.root.querySelector('.wc-pins').remove();
    chart.append(map.root);
    const host=button('',()=>say(lines),'dial'), clock=dial(host,0);
    host.setAttribute('aria-label','Hear the time');
    const place=box('instruction'), part=box('daypart');
    const time=button('',()=>{words=!words; paint(); say(lines.slice(0,1));},'readout');
    const info=button('',()=>say(details),'info');
    const tools=box('row'), row=box('row');
    const here=button('Home',()=>visit(local));
    here.prepend(icon('home'));
    tools.append(here,button('Change',picker,'primary'));
    row.append(time,replay(()=>lines));
    left.append(host,row,part);
    right.append(place,chart,info,tools);
    area.append(left,right); board.append(area); screen.append(board);

    // Keep all group centres a finger width apart at the narrowest map.
    const groups=[];
    for(const {city,at} of map.marks) {
      const x=Math.max(6,Math.min(94,at.x/10)), y=100*at.y/map.height;
      let group=groups.find(g=>Math.abs(g.x-x)<11.5 && Math.abs(g.y-y)<32);
      if(!group) {
        const pin=button('',()=>{
          if(group.cities.length===1) return visit(group.cities[0]);
          const d=popup('Pick a place','cities');
          for(const c of group.cities) d.append(button(c.name+' · '+W.digital(W.readZone(c.zone,instant)),()=>{
            d.close(); visit(c);
          }));
        },'pin');
        pin.style.left=x+'%'; pin.style.top=y+'%';
        chart.append(pin);
        group={x,y,pin,cities:[]};
        groups.push(group);
      }
      group.cities.push(city);
      group.pin.replaceChildren(icon('pin'));
      if(group.cities.length>1) group.pin.append(String(group.cities.length));
      group.pin.setAttribute('aria-label',group.cities.map(c=>c.name).join(', '));
    }
    function visit(c) {city=c; paint(); say(lines);}
    function paint() {
      const a=W.readZone(zone,instant), b=W.readZone(city?.zone||zone,instant);
      const gap=b.offset-a.offset, relation=Math.sign(b.dayNumber-a.dayNumber);
      clock.set(b.minutesSince12);
      time.textContent=words?phrase(b.minutesSince12,true):W.digital(b);
      time.classList.toggle('words',words);
      place.textContent=city?city.name+', '+city.country:'Home';
      part.textContent=b.weekday+' · '+W.dayPart(b.hour24);
      const level=words?'past-to':'digital';
      lines=city?W.arrivalLines(city,b,level):[W.register(b.minutesSince12,level)];
      details=W.panelLines(gap,b.weekday,relation);
      if (gap%30) {
        details[0]=Math.floor(Math.abs(gap)/60)+' h '+Math.abs(gap)%60+' min '+(gap>0?'ahead':'behind');
      }
      info.textContent=details.join(' ');
      for(const g of groups) g.pin.setAttribute('aria-pressed',g.cities.includes(city));
      refresh();
    }
    function picker() {
      stop();
      const d=popup('What time?','picker');
      const a=W.readZone(zone,instant);
      let hour=a.hour24%12, minute=5*Math.floor(a.minute/5), pm=a.hour24>=12;
      const row=box('row'), actions=box('row');
      function step(name,read,change) {
        const col=box('column'), value=box('number',read());
        function arrow(dir) {
          const b=button('',()=>{change(dir); value.textContent=read();});
          b.innerHTML=dir>0?CG.up:CG.down;
          b.setAttribute('aria-label',name+(dir>0?' up':' down'));
          return b;
        }
        col.append(arrow(1),value,arrow(-1)); row.append(col);
      }
      step('Hour',()=>hour||12,n=>hour=P.mod(hour+n,12));
      step('Minute',()=>String(minute).padStart(2,'0'),n=>minute=P.mod(minute+n*5,60));
      step('AM or PM',()=>pm?'PM':'AM',()=>pm=!pm);
      function start(now,minutes) {
        const today=new Date();
        live=now;
        instant=now?today:W.instantFor(zone,today.getFullYear(),today.getMonth(),today.getDate(),Math.floor(minutes/60),minutes%60);
        d.close(); visit(city);
      }
      actions.append(button('Now',()=>start(true)),button('Pick',()=>start(false,(hour+(pm?12:0))*60+minute),'primary'),
        button('Surprise',()=>start(false,Math.floor(Math.random()*288)*5)));
      d.append(row,actions);
    }
    // Opens straight on the map, at the time now, ready to touch. Change
    // brings the picker up.
    paint();
    timer=setInterval(()=>{
      if(live && Math.floor(Date.now()/60000)!==Math.floor(instant.getTime()/60000)) {
        instant=new Date(); paint();
      }
    },1000);
  }
  day();
}());
