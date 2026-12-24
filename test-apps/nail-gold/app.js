(() => {
  'use strict';
  const S = window.NailSalonState;
  const state = S.createState();
  const svgNS = 'http://www.w3.org/2000/svg';
  const nailsRoot = document.querySelector('#nails');
  const accessoryBackLayer = document.querySelector('#accessoryBackLayer');
  const accessoryLayer = document.querySelector('#accessoryLayer');
  const tray = document.querySelector('#tray');
  const tabsRoot = document.querySelector('#tabs');
  const undoButton = document.querySelector('#undo');
  const geometry = [
    { x:121.1,y:231.2,w:44.5,h:66,r:-32.6 }, { x:190.1,y:42.4,w:44.8,h:63,r:-10.5 },
    { x:291.2,y:-1.2,w:46.9,h:68,r:-0.5 }, { x:382.9,y:26.6,w:44.1,h:65,r:2 }, { x:473.4,y:113.6,w:37.5,h:56,r:11.4 }
  ];
  /* Owner rule 2026-10-20: no emoji anywhere in the UI. Every icon is drawn here (white on the
     coloured buttons) or reuses the app's own painted art. tools/check-no-emoji.mjs guards it. */
  const ICON = {
    note:"<svg viewBox=\"0 0 24 24\" aria-hidden=\"true\" focusable=\"false\"><path d=\"M9 18V5l11-2v13\" fill=\"none\" stroke=\"currentColor\" stroke-width=\"2.4\" stroke-linecap=\"round\" stroke-linejoin=\"round\"/><circle cx=\"6\" cy=\"18\" r=\"3\" fill=\"currentColor\"/><circle cx=\"17\" cy=\"16\" r=\"3\" fill=\"currentColor\"/></svg>",
    sparkles:"<svg viewBox=\"0 0 24 24\" aria-hidden=\"true\" focusable=\"false\"><path d=\"M12 2c.7 6.2 3.8 9.3 10 10-6.2.7-9.3 3.8-10 10-.7-6.2-3.8-9.3-10-10 6.2-.7 9.3-3.8 10-10z\" fill=\"currentColor\"/></svg>",
    broom:'<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M19.5 2.5l-7 8.2" stroke="currentColor" stroke-width="2.6" stroke-linecap="round"/><path d="M10.2 9.4l4.4 3.7-1.6 2.2c-1.6 2.3-4.2 4.8-8.8 6.2 1-2.2 1.2-4 1.4-5.6.3-2.6 1.9-4.6 4.6-6.5z" fill="currentColor"/><path d="M6.6 16.4l2.4 2M8.7 13.9l2.6 2.2" stroke="#e8579a" stroke-width="1.2" stroke-linecap="round"/></svg>',
    heartPlus:'<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M11 20.2C5.5 16.3 2.5 13.1 2.5 9.2 2.5 6.4 4.6 4.3 7.2 4.3c1.6 0 3 .8 3.8 2.1.8-1.3 2.2-2.1 3.8-2.1 2.6 0 4.7 2.1 4.7 4.9" fill="currentColor"/><circle cx="17.5" cy="16.5" r="5.2" fill="currentColor"/><path d="M17.5 13.6v5.8M14.6 16.5h5.8" stroke="#2ea58e" stroke-width="2" stroke-linecap="round"/></svg>',
    chevronDown:'<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M5 9l7 7 7-7" fill="none" stroke="currentColor" stroke-width="3.2" stroke-linecap="round" stroke-linejoin="round"/></svg>',
    chevronUp:'<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M5 15l7-7 7 7" fill="none" stroke="currentColor" stroke-width="3.2" stroke-linecap="round" stroke-linejoin="round"/></svg>',
    nailTip:'<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M5.2 21.5C4.3 15 4.3 8.5 5.5 6 7 2.6 17 2.6 18.5 6c1.2 2.5 1.2 9 .3 15.5-4.4-1.7-9.2-1.7-13.6 0z" fill="#f15b9c" stroke="#a9406f" stroke-width="1.2"/><path d="M8.6 7.5c-.6 2.5-.6 5.5-.2 8" stroke="#fff" stroke-width="1.8" stroke-linecap="round" opacity=".75"/></svg>',
    widthArrows:'<svg viewBox="0 0 24 12" aria-hidden="true"><path d="M2 6h20M6 2L2 6l4 4M18 2l4 4-4 4" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"/></svg>',
    heightArrows:'<svg viewBox="0 0 12 24" aria-hidden="true"><path d="M6 2v20M2 6l4-4 4 4M2 18l4 4 4-4" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"/></svg>',
    undo:"<svg viewBox=\"0 0 24 24\" aria-hidden=\"true\" focusable=\"false\"><path d=\"M9 7L4 12l5 5\" fill=\"none\" stroke=\"currentColor\" stroke-width=\"2.4\" stroke-linecap=\"round\" stroke-linejoin=\"round\"/><path d=\"M4.5 12H14a5.5 5.5 0 0 1 0 11h-2\" fill=\"none\" stroke=\"currentColor\" stroke-width=\"2.4\" stroke-linecap=\"round\" stroke-linejoin=\"round\"/></svg>",
    resetNail:"<svg viewBox=\"0 0 24 24\" aria-hidden=\"true\" focusable=\"false\"><path d=\"M20 12a8 8 0 1 1-2.3-5.6\" fill=\"none\" stroke=\"currentColor\" stroke-width=\"2.4\" stroke-linecap=\"round\" stroke-linejoin=\"round\"/><path d=\"M20 4v5h-5\" fill=\"none\" stroke=\"currentColor\" stroke-width=\"2.4\" stroke-linecap=\"round\" stroke-linejoin=\"round\"/></svg>",
    quickReset:"<svg viewBox=\"0 0 24 24\" aria-hidden=\"true\" focusable=\"false\"><path d=\"M20 12a8 8 0 1 1-2.3-5.6\" fill=\"none\" stroke=\"currentColor\" stroke-width=\"2.4\" stroke-linecap=\"round\" stroke-linejoin=\"round\"/><path d=\"M20 4v5h-5\" fill=\"none\" stroke=\"currentColor\" stroke-width=\"2.4\" stroke-linecap=\"round\" stroke-linejoin=\"round\"/></svg>"
  };
  window.__nailSalonIcons=ICON;
  const tabs = [
    { id:'shape', icon:'<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M6 3h12l2 18H4z" fill="none" stroke="currentColor" stroke-width="2"/></svg>', label:'Shape' }, { id:'polish', icon:'<img src="./assets/icons/polish-bottle.webp" alt="">', label:'Polish' },
    { id:'pattern', icon:'<svg viewBox="0 0 24 24" aria-hidden="true"><g fill="none" stroke="currentColor" stroke-width="1.8"><circle cx="12" cy="12" r="2.3"/><circle cx="12" cy="6.5" r="3"/><circle cx="17.2" cy="10.3" r="3"/><circle cx="15.2" cy="16.3" r="3"/><circle cx="8.8" cy="16.3" r="3"/><circle cx="6.8" cy="10.3" r="3"/></g></svg>', label:'Pattern' }, { id:'sticker', icon:"<svg viewBox=\"0 0 24 24\" aria-hidden=\"true\" focusable=\"false\"><path d=\"M12 2.8l2.7 5.6 6.1.9-4.4 4.3 1 6.1L12 16.9 6.6 19.7l1-6.1L3.2 9.3l6.1-.9z\" fill=\"currentColor\"/></svg>", label:'Sticker' },
    { id:'gem', icon:'<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M7 3h10l5 6-10 12L2 9z" fill="none" stroke="currentColor" stroke-width="2"/><path d="M2 9h20M7 3l5 6 5-6" fill="none" stroke="currentColor" stroke-width="1.5"/></svg>', label:'Gem' }, { id:'sparkle', icon:"<svg viewBox=\"0 0 24 24\" aria-hidden=\"true\" focusable=\"false\"><path d=\"M12 2c.7 6.2 3.8 9.3 10 10-6.2.7-9.3 3.8-10 10-.7-6.2-3.8-9.3-10-10 6.2-.7 9.3-3.8 10-10z\" fill=\"currentColor\"/></svg>", label:'Sparkle' }, { id:'accessories', icon:'<img src="./assets/icons/accessory-bow.webp" alt="">', label:'Accessories' }
  ];
  /* Quick colours. Owner 2026-10-20: "now it's 12 colors ... i think of make it into 18 colors".
     The original 12 plus gold, leaf green, mint, navy, light lilac and nude, in rainbow
     order; every pair is at least 7 apart in OKLab x100 (tools/check-nail-salon.mjs).
     Owner 2026-12-23: "Add gold to the selectable nail polish colors". #a67c00 is that
     gold: a solid nail painted with it fills with the goldPolish gradient (index.html),
     so it reads as shiny metallic gold on the nail, in photos and in the Show. */
  const GOLD_POLISH = '#a67c00';
  const isGoldPolish = c => typeof c === 'string' && c.toLowerCase() === GOLD_POLISH;
  const polish = ['#f58aaa','#f15b9c','#d8205d','#e9685e','#ff9c87','#ffb35c','#ffd267','#d9a021','#a67c00','#b4f0b0','#45b46a','#72d8cd','#65bceb','#2a3d8f','#d6c2f5','#a989e9','#d2a990','#f3efe9','#372d3b'];
  /* While ten shades from the wall lead the tray, these basics stay after them, so
     white, black, the main hues and gold are always one tap away. */
  const basics = ['#f15b9c','#e9685e','#ffd267','#a67c00','#45b46a','#65bceb','#a989e9','#f3efe9','#372d3b'];
  /* Glitter display: each bottle is a base colour plus the flecks suspended in it.
     ids stay inside the saved-design token (a-z, 0-9, hyphen, 24 chars). */
  const glitterPolishes = [
    { id: 'pink', name: 'pink', base: '#f15b9c', flecks: ['#ffffff', '#ffd6ea', '#ff9ec8'] },
    { id: 'rose-gold', name: 'rose gold', base: '#d4897a', flecks: ['#ffffff', '#ffe1b5', '#f7c4b0'] },
    { id: 'gold', name: 'gold', base: '#e0a82a', flecks: ['#ffffff', '#ffe9a0', '#fff4c4'] },
    { id: 'silver', name: 'silver', base: '#c5ccd6', flecks: ['#ffffff', '#f5f7ff', '#9aa3b5'] },
    { id: 'red', name: 'red', base: '#d0122c', flecks: ['#ffffff', '#ffd0d4', '#ff8a92'] },
    { id: 'coral', name: 'coral', base: '#ff7d62', flecks: ['#ffffff', '#ffe0c8', '#ffb4a4'] },
    { id: 'lilac', name: 'lilac', base: '#c9b0f0', flecks: ['#ffffff', '#f4e8ff', '#dcc8ff'] },
    { id: 'purple', name: 'purple', base: '#7a3ec4', flecks: ['#ffffff', '#e6ccff', '#c49aff'] },
    { id: 'sky', name: 'sky blue', base: '#5eb8ea', flecks: ['#ffffff', '#e5f6ff', '#b9e6ff'] },
    { id: 'navy', name: 'navy', base: '#24357a', flecks: ['#ffffff', '#d8def2', '#c5ccd8'] },
    { id: 'mint', name: 'mint', base: '#6ed4c4', flecks: ['#ffffff', '#e7fff8', '#b8fff0'] },
    { id: 'green', name: 'green', base: '#2f9a48', flecks: ['#ffffff', '#d8ffc8', '#9ef0a0'] },
    { id: 'black', name: 'black', base: '#2a2430', flecks: ['#ffffff', '#e8e8f2', '#c8c8d6'] },
    { id: 'clear', name: 'clear', base: '#f8eef4', flecks: ['#ff5a9a', '#ffd24a', '#5ad7a0', '#5aa8f0', '#c07cff'] }
  ];
  const stickerPacks = {
    favourites:{icon:'<img src="./assets/stickers/star.webp" alt="">',items:['daisy','bow','strawberry','star','heart','rainbow','kitten','cherries'],legacy:true},
    sweets:{icon:'<img src="./assets/stickers/v2/cupcake.webp" alt="">',items:['cupcake','ice-cream','lollipop','donut','macaron','candy']},
    animals:{icon:'<img src="./assets/stickers/v2/bunny.webp" alt="">',items:['bunny','puppy','panda','bear','duck','fox']},
    garden:{icon:'<img src="./assets/stickers/v2/tulip.webp" alt="">',items:['tulip','rose','sunflower','leaf','butterfly','ladybird']},
    sky:{icon:'<img src="./assets/stickers/v2/moon.webp" alt="">',items:['moon','planet','rocket','cloud','sun','shooting-star']},
    ocean:{icon:'<img src="./assets/stickers/v2/shell.webp" alt="">',items:['shell','starfish','fish','whale','octopus','pearl']}
  };
  const singlePatterns = new Set(['stripes','dots','hearts','stars','checks','flowers','waves','glitter-tip','moon-stars']);
  const gems = [{id:'ruby',art:'gem-heart'},{id:'aqua',art:'gem-blue'},{id:'violet',art:'gem-flower'},{id:'pearl',art:'gem-pearl'},{id:'gold',art:'gem-star'},{id:'mint',art:null}];
  let activeTab = 'polish';
  /* Which polish display is open. Not stored: a new visit starts from the nail. */
  let polishPage = 'solid';
  let polishPageNail = -1;
  function syncPolishPage() {
    const next = state.nails[state.selected].finish === 'glitter' ? 'glitter' : 'solid';
    const pageChanged = polishPage !== next;
    polishPageNail = state.selected;
    polishPage = next;
    return pageChanged;
  }
  let activePack = 'favourites';
  let audio;
  let handAnchors;
  let accessoryMetrics;

  /* ══ CLEAR-ALL confirmation ══
     A child can tap Clear all by accident, so the first tap arms it:
     the button changes to "Tap again to clear" for ~3 s, plays the
     owner's voice clip, and only the second tap within that window
     actually clears the hand (and saves the design to history).
     No modal dialog. Reuses the existing WebAudio tap sound. */
  let clearArmed = false;
  let clearTimer = null;
  const clearConfirmMs = 3000;
  const clearAllButton = document.querySelector('#clearAll');
  const voiceAudio = document.querySelector('#clearVoice');
  // Visible copy from narration/just-in-case-1218.json. No manifest request on a tap.
  const clips = {
    'Nail Salon': 'nail-salon-0407cf',
    'Save': 'save-efc007',
    'Clear all': 'clear-all-c04316',
    'Photo': 'photo-d01d90',
    'Album': 'album-dfb4c9',
    'Shape': 'shape-ea5c1a',
    'Polish': 'polish-d01198',
    'Pattern': 'pattern-1fff6a',
    'Sticker': 'sticker-2e9d0e',
    'Gem': 'gem-ae634f',
    'Sparkle': 'sparkle-2a507e',
    'Accessories': 'accessories-f3b50c',
    'Solid': 'solid-d00635',
    'Glitter': 'glitter-0183ce',
    'My nails': 'my-nails-09ac3a',
    'My photo album': 'my-photo-album-716cab',
    'No photos yet. Tap Photo in the salon to take one!': 'no-photos-yet-tap-photo-in-the-salon-to-e1cc75',
    'Delete this photo?': 'delete-this-photo-6d5df7',
    'Keep it': 'keep-it-d9f369',
    'Yes, delete': 'yes-delete-ae8a5b',
    'Photo saved!': 'photo-saved-77ae1b',
    'Photo kept for this visit.': 'photo-kept-for-this-visit-164653',
    'Photo deleted.': 'photo-deleted-d4fe7b',
    'That photo is still here. Try again.': 'that-photo-is-still-here-try-again-0cfa0c',
    'The photo did not work. Try again.': 'the-photo-did-not-work-try-again-2b0540',
    'The salon is getting ready. Try again in a moment.': 'the-salon-is-getting-ready-try-again-in-2d1e35',
    'Your album could not open. Please try again.': 'your-album-could-not-open-please-try-aga-ba357c',
    'Your album is full. You can delete a photo to make room.': 'your-album-is-full-you-can-delete-a-phot-d2c7af',
    'Photos taken now are here until you close the salon.': 'photos-taken-now-are-here-until-you-clos-8ce669',
    'Nail Show': 'nail-show-9c985f',
    'Start': 'start-952f37',
    'Prize shelf': 'prize-shelf-2207be',
    'Pick a theme': 'pick-a-theme-905c22',
    'Earlier': 'earlier-13f7ae',
    'More': 'more-4bab2d',
    'I’m ready': 'i-m-ready-dffa5a',
    'Your nails': 'your-nails-bb4d85',
    'Pip claps for you!': 'pip-claps-for-you-676285',
    'Tap to peek': 'tap-to-peek-272ba2',
    'Try again': 'try-again-042c86',
    'Still show this': 'still-show-this-32592b',
    'See your prize': 'see-your-prize-5cf635',
    'Show prizes': 'show-prizes-543b34',
    'Your trophy': 'your-trophy-545767',
    'Pip’s trophy': 'pip-s-trophy-7cf503',
    'Take photo': 'take-photo-7ebd5d',
    'Play again': 'play-again-576766',
    'Pick another': 'pick-another-3d4aa2',
    'Ocean show': 'ocean-show-5469f1',
    'Ocean pearl': 'ocean-pearl-2b22bc',
    'Your Ocean pearl is on the shelf': 'your-ocean-pearl-is-on-the-shelf-4bfc52',
    'Ocean polish is in your tray!': 'ocean-polish-is-in-your-tray-ea013b',
    'Garden show': 'garden-show-6fcef3',
    'Garden pearl': 'garden-pearl-364744',
    'Your Garden pearl is on the shelf': 'your-garden-pearl-is-on-the-shelf-1288b1',
    'Garden polish is in your tray!': 'garden-polish-is-in-your-tray-73cf1b',
    'Sweet shop show': 'sweet-shop-show-162554',
    'Sweet shop pearl': 'sweet-shop-pearl-20b0c6',
    'Your Sweet shop pearl is on the shelf': 'your-sweet-shop-pearl-is-on-the-shelf-115cb4',
    'Sweet shop polish is in your tray!': 'sweet-shop-polish-is-in-your-tray-e0695c',
    'Night sky show': 'night-sky-show-321e2e',
    'Night sky pearl': 'night-sky-pearl-00cdd7',
    'Your Night sky pearl is on the shelf': 'your-night-sky-pearl-is-on-the-shelf-d47861',
    'Night sky polish is in your tray!': 'night-sky-polish-is-in-your-tray-f1b404',
    'Birthday show': 'birthday-show-e1ce8c',
    'Birthday pearl': 'birthday-pearl-ebbf0d',
    'Your Birthday pearl is on the shelf': 'your-birthday-pearl-is-on-the-shelf-6074e0',
    'Birthday polish is in your tray!': 'birthday-polish-is-in-your-tray-59597f',
    'Sunshine show': 'sunshine-show-8c9081',
    'Sunshine pearl': 'sunshine-pearl-7a708c',
    'Your Sunshine pearl is on the shelf': 'your-sunshine-pearl-is-on-the-shelf-365f2b',
    'Sunshine polish is in your tray!': 'sunshine-polish-is-in-your-tray-d9d118',
    'Animal friends show': 'animal-friends-show-f608a1',
    'Animal friends pearl': 'animal-friends-pearl-79dc9f',
    'Your Animal friends pearl is on the shelf': 'your-animal-friends-pearl-is-on-the-shel-c9cc18',
    'Animal friends polish is in your tray!': 'animal-friends-polish-is-in-your-tray-4715c2',
    'Rainbow show': 'rainbow-show-1f3a62',
    'Rainbow pearl': 'rainbow-pearl-9c65c1',
    'Your Rainbow pearl is on the shelf': 'your-rainbow-pearl-is-on-the-shelf-8436d3',
    'Rainbow polish is in your tray!': 'rainbow-polish-is-in-your-tray-530f0f',
    'Snow sparkle show': 'snow-sparkle-show-03b87b',
    'Snow sparkle pearl': 'snow-sparkle-pearl-614417',
    'Your Snow sparkle pearl is on the shelf': 'your-snow-sparkle-pearl-is-on-the-shelf-e3f40d',
    'Snow sparkle polish is in your tray!': 'snow-sparkle-polish-is-in-your-tray-fdf54a',
    'Picnic fruit show': 'picnic-fruit-show-062153',
    'Picnic fruit pearl': 'picnic-fruit-pearl-7a16cb',
    'Your Picnic fruit pearl is on the shelf': 'your-picnic-fruit-pearl-is-on-the-shelf-bff946',
    'Picnic fruit polish is in your tray!': 'picnic-fruit-polish-is-in-your-tray-6a2d2f'
  };
  const clearSource = voiceAudio.getAttribute('src');
  /* One element for every spoken line. iPadOS Safari will not play a new Audio()
     after a timer or a fetch, so the first tap blesses this one (muted, then paused). */
  let voiceToken = 0;
  let voiceReady = false;
  let voiceBlessing = false;
  function stopVoice() {
    voiceToken += 1;
    voiceAudio.onended = null;
    try { voiceAudio.pause(); } catch (_) {}
  }
  function playVoice(src, next) {
    stopVoice();
    const token = voiceToken;
    voiceReady = true;
    voiceAudio.muted = false;
    if (document.hidden) return;
    let continued = false;
    const resume = () => {
      if (continued || token !== voiceToken || !next) return;
      continued = true;
      voiceAudio.onended = null;
      next();
    };
    try {
      if (voiceAudio.getAttribute('src') !== src) voiceAudio.src = src;
      else if (voiceAudio.readyState) voiceAudio.currentTime = 0;
      voiceAudio.onended = resume;
      const playing = voiceAudio.play();
      if (playing && playing.catch) playing.catch(resume);
    } catch (_) { resume(); }
  }
  function blessVoice() {
    if (voiceReady || voiceBlessing) return;
    if (!voiceAudio.paused) { voiceReady = true; return; }
    voiceBlessing = true;
    const finish = () => {
      voiceBlessing = false;
      voiceReady = true;
      if (!voiceAudio.muted) return;
      try { voiceAudio.pause(); } catch (_) {}
      voiceAudio.muted = false;
    };
    try {
      voiceAudio.muted = true;
      const pending = voiceAudio.play();
      if (pending && pending.then) pending.then(finish, () => { voiceBlessing = false; voiceAudio.muted = false; });
      else finish();
    } catch (_) {
      voiceBlessing = false;
      voiceAudio.muted = false;
    }
  }
  function say(text, next) {
    const id = clips[(text || '').replace(/\s+/g, ' ').trim()];
    if (id) playVoice('./assets/voice/v1218/' + id + '.m4a', next);
    else if (next) next();
  }
  window.NailSalonVoice = { say, play: playVoice, stop: stopVoice };
  document.addEventListener('pointerdown', blessVoice, true);
  document.addEventListener('touchend', blessVoice, true);
  document.addEventListener('visibilitychange', () => { if (document.hidden) stopVoice(); });
  document.addEventListener('click', event => {
    const target = event.target.closest('.logo, #saveDesign, #takePhoto, #openAlbum, [data-tab], .polish-page, .history-label, .history-toggle');
    if (!target) return;
    if (target.matches('.logo')) {
      if (target.querySelector('em').getClientRects().length) say('Nail Salon');
    } else if (target.matches('.history-toggle')) say('My nails');
    else say(target.textContent.trim());
  }, true);


  /* ══ HISTORY ══
     Last 6 finished designs saved as data in localStorage under a
     versioned key. Saves on Clear-all-confirm and on pagehide. */
  const HISTORY_KEY = 'nsgold_history_v1';
  const MAX_HISTORY = 6;
  let historyCache = [];

  function el(name, attrs={}) { const n=document.createElementNS(svgNS,name); Object.entries(attrs).forEach(([k,v])=>n.setAttribute(k,v)); return n; }
  function sparkleEffect(id){return id==='twinkles'?'glints':id;}
  function shapeMetrics(nail, g) {
    const extension=nail.length==='long'?20:0;
    return {x:g.x,y:g.y-extension,w:g.w,h:g.h+extension,cx:g.x+g.w/2,baseY:g.y+g.h};
  }
  function nailPath(m,shape){
    const {x,y,w,h,cx,baseY:b}=m, left=x+1.5, right=x+w-1.5, cuticleY=b+2;
    const sides={
      round:`M${left} ${b-4} C${x-.5} ${b-h*.28} ${x} ${y+14} ${x+3} ${y+10} C${x+6} ${y+3} ${cx-7} ${y+1} ${cx} ${y+1} C${cx+7} ${y+1} ${x+w-6} ${y+3} ${x+w-3} ${y+10} C${x+w} ${y+14} ${x+w+.5} ${b-h*.28} ${right} ${b-4}`,
      square:`M${left} ${b-4} C${x-.5} ${b-h*.3} ${x+.5} ${y+9} ${x+4} ${y+5} Q${x+7} ${y+2} ${x+11} ${y+2} L${x+w-11} ${y+2} Q${x+w-7} ${y+2} ${x+w-4} ${y+5} C${x+w-.5} ${y+9} ${x+w+.5} ${b-h*.3} ${right} ${b-4}`,
      oval:`M${left} ${b-4} C${x-.5} ${b-h*.3} ${x+1} ${y+17} ${x+7} ${y+8} C${x+12} ${y+1} ${cx-5} ${y} ${cx} ${y} C${cx+5} ${y} ${x+w-12} ${y+1} ${x+w-7} ${y+8} C${x+w-1} ${y+17} ${x+w+.5} ${b-h*.3} ${right} ${b-4}`
    };
    // Owner 2026-10-01: the pointed almond/stiletto shape is removed ("it's dangerous in real
    // life"); a design saved with it before then draws as oval.
    if(shape==='almond') shape='oval';
    return `${sides[shape]||sides.round} Q${cx} ${cuticleY} ${left} ${b-4} Z`;
  }
  function rimPath(m,shape){
    const d=nailPath(m,shape);
    return d.slice(0,d.lastIndexOf(' Q'))+` Q${m.cx} ${m.baseY+2} ${m.x+1.5} ${m.baseY-4}`;
  }
  /* Scattered flecks in a 24px tile: mixed sizes and brightness from a fixed seed, so a
     nail reads as glitter polish, not polka dots or a dot grid (owner review 2026-12-08). */
  const GLITTER_TILE = 24;
  const GLITTER_SPOTS = (() => {
    let seed = 7;
    const rnd = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
    return Array.from({ length: 70 }, (_, i) => ({
      x: +(rnd() * GLITTER_TILE).toFixed(2), y: +(rnd() * GLITTER_TILE).toFixed(2),
      r: +(.35 + rnd() * rnd() * 1.05).toFixed(2), kind: i % 4 === 0 ? 'diamond' : 'circle',
      o: +(.55 + rnd() * .45).toFixed(2)
    }));
  })();
  function hexGlitterSpec(value) {
    const base = /^#[0-9a-f]{6}$/i.test(value || '') ? value.toLowerCase() : '#ef7caf';
    return { id: 'hex-' + base.slice(1), base, flecks: window.NailColourWall.glitterFlecks(base) };
  }
  function glitterSpec(nail) {
    const known = glitterPolishes.find(item => item.id === nail.glitter);
    if (known) return known;
    const fromId = typeof nail.glitter === 'string' && /^hex-([0-9a-f]{6})$/.exec(nail.glitter);
    return hexGlitterSpec(fromId ? '#' + fromId[1] : nail.polish);
  }
  function ensureGlitterPattern(svg, spec) {
    const defs = svg && svg.querySelector('defs');
    if (!defs) return 'glitter';
    const patternId = 'glitter-' + spec.id;
    for (const node of defs.children) if (node.id === patternId) return patternId;
    const pattern = el('pattern', { id: patternId, width: GLITTER_TILE, height: GLITTER_TILE, patternUnits: 'userSpaceOnUse' });
    pattern.append(el('rect', { width: GLITTER_TILE, height: GLITTER_TILE, fill: spec.base }));
    const colours = spec.flecks.concat(['#ffffff']);
    GLITTER_SPOTS.forEach((spot, i) => {
      const fill = colours[i % colours.length];
      if (spot.kind === 'diamond') {
        const x = spot.x, y = spot.y, r = spot.r;
        pattern.append(el('path', { d: `M${x} ${y - r} L${x + r * .75} ${y} L${x} ${y + r} L${x - r * .75} ${y} Z`, fill, opacity: spot.o }));
      } else pattern.append(el('circle', { cx: spot.x, cy: spot.y, r: spot.r, fill, opacity: spot.o }));
    });
    defs.append(pattern);
    return patternId;
  }
  function svgOf(node) {
    let current = node;
    while (current) {
      if (current.namespaceURI === svgNS && current.localName === 'svg') return current;
      current = current.parentNode;
    }
    return document.querySelector('#handSvg');
  }
  function fillFor(nail, svg) {
    if (nail.finish === 'glitter') return 'url(#' + ensureGlitterPattern(svg || document.querySelector('#handSvg'), glitterSpec(nail)) + ')';
    if (nail.finish === 'shimmer') return 'url(#shimmer)';
    if (nail.finish === 'chrome') return 'url(#chrome)';
    if (isGoldPolish(nail.polish)) return 'url(#goldPolish)';
    return nail.polish;
  }
  function glitterDot(g) {
    const f = g.flecks;
    const style = `--color:${g.base};--f1:${f[0]};--f2:${f[1] || '#ffffff'};--f3:${f[2] || '#ffffff'};--f4:${f[3] || '#ffffff'};--f5:${f[4] || '#ffffff'}`;
    return `<i class="glitter-dot" style="${style}"></i>`;
  }
  function drawNails(root, nails, interactive){
    root.replaceChildren();
    const scale = interactive && root.closest('.competition-design') ? root.getScreenCTM()?.a : 0;
    const touchSize = scale > 0 ? 64 / scale : 0;
    nails.forEach((nail,index)=>{
      const geo=geometry[index], m=shapeMetrics(nail,geo), d=nailPath(m,nail.shape), group=el('g',{transform:`rotate(${geo.r} ${m.cx} ${m.baseY})`});
      const nailSvg = svgOf(root);
      const clipId=`nailMask${index}`;
      const clip=el('clipPath',{id:clipId}); clip.append(el('path',{d})); group.append(clip);
      group.append(el('path',{class:'nail-base',d,fill:fillFor(nail, nailSvg)}));
      addPattern(group,nail,m,clipId);
      const decorGroup=el('g',{'clip-path':`url(#${clipId})`});
      addDecorations(decorGroup,nail.stickers,'sticker',m);
      addDecorations(decorGroup,nail.gems,'gem',m);
      group.append(decorGroup);
      addSparkle(group,nail,m,clipId,index);
      group.append(el('path',{class:'nail-rim',d:rimPath(m,nail.shape)}));
      group.append(el('path',{class:'nail-shine',d:`M${m.x+m.w*.3} ${m.y+11} C${m.x+m.w*.22} ${m.y+m.h*.34} ${m.x+m.w*.25} ${m.y+m.h*.58} ${m.x+m.w*.34} ${m.y+m.h*.7}`}));
      if (interactive) {
        if(index===state.selected) group.append(el('path',{class:'nail-selected',d}));
        const hitW=Math.max(70,m.w+24,touchSize),hitH=Math.max(78,m.h+20,touchSize);
        const hit=el('rect',{class:'nail-hit',x:m.cx-hitW/2,y:m.baseY-hitH,width:hitW,height:hitH,rx:18,'data-nail':index,'aria-label':`Select nail ${index+1}`,role:'button',tabindex:'0'});
        hit.addEventListener('click',()=>{S.select(state,index);renderNails();if(activeTab==='polish')renderTray();markFeedback(hit);sparkleOnSelect(hit)});
        hit.addEventListener('keydown',e=>{if(e.key==='Enter'||e.key===' '){e.preventDefault();hit.click();}});
        group.append(hit);
      }
      root.append(group);
    });
  }
  function renderNails(){
    drawNails(nailsRoot, state.nails, true);
    /* Dimmed, never disabled: a disabled button swallows the tap (pointAtTray). */
    renderAccessories(); undoButton.classList.toggle('not-ready',!state.history.length); undoButton.setAttribute('aria-disabled',String(!state.history.length));
    document.dispatchEvent(new Event('nail-design-change'));
  }
  function addPattern(group,nail,m,clipId){
    if(nail.pattern==='none')return;
    const p=el('g',{class:'nail-pattern','clip-path':`url(#${clipId})`});
    const c=nail.patternColor||'#fff';
    if(nail.pattern==='stripes'||nail.pattern==='rainbow') for(let x=m.x-55,i=0;x<m.x+m.w+65;x+=12,i++)p.append(el('line',{x1:x,y1:m.y+m.h,x2:x+68,y2:m.y,stroke:nail.pattern==='rainbow'?['#ff557d','#ffb84d','#ffe45e','#55d7a2','#55aef1','#9b72e8'][i%6]:c,'stroke-width':7,opacity:.9}));
    if(nail.pattern==='dots'||nail.pattern==='leopard') for(let y=m.y+12;y<m.y+m.h;y+=17)for(let x=m.x+9;x<m.x+m.w;x+=17){p.append(el('circle',{cx:x,cy:y,r:nail.pattern==='leopard'?6:4,fill:nail.pattern==='leopard'?'#d99a52':c,stroke:nail.pattern==='leopard'?'#5f3b35':'none','stroke-width':2}));}
    if(nail.pattern==='glitter-tip')p.append(el('path',{d:`M${m.x-3} ${m.y+20} Q${m.cx} ${m.y+34} ${m.x+m.w+3} ${m.y+20}V${m.y-4}H${m.x-3}Z`,fill:c,opacity:.88}));
    if(nail.pattern==='hearts')for(let y=m.y+22;y<m.y+m.h;y+=25)p.append(heartPath(m.cx,y-6,7,c));
    if(['stars','flowers','moon-stars'].includes(nail.pattern)){const chars={stars:'★',flowers:'✿','moon-stars':'☾✦'};for(let y=m.y+22;y<m.y+m.h;y+=25){const t=el('text',{x:m.cx,y,'text-anchor':'middle','font-size':16,fill:c});t.textContent=chars[nail.pattern];p.append(t);}}
    if(nail.pattern==='checks')for(let y=m.y;y<m.y+m.h;y+=14)for(let x=m.x;x<m.x+m.w;x+=14)if(((x+y)/14)%2<1)p.append(el('rect',{x,y,width:14,height:14,fill:c,opacity:.8}));
    if(nail.pattern==='waves')for(let y=m.y+14;y<m.y+m.h;y+=18)p.append(el('path',{d:`M${m.x-5} ${y}q10-10 20 0t20 0t20 0`,fill:'none',stroke:c,'stroke-width':5}));
    if(nail.pattern==='marble')for(let i=0;i<4;i++)p.append(el('path',{d:`M${m.x-8} ${m.y+12+i*18} C${m.cx-8} ${m.y+i*14},${m.cx+7} ${m.y+28+i*12},${m.x+m.w+8} ${m.y+8+i*18}`,fill:'none',stroke:['#fff','#bb83dc','#71d9d3','#ffd2e4'][i],'stroke-width':5,opacity:.8}));
    if(nail.pattern==='ombre')p.append(el('rect',{x:m.x,y:m.y,width:m.w,height:m.h,fill:'url(#polishGradient)',opacity:.88}));
    group.append(p);
  }
  /* A drawn heart (no emoji/text glyph), centred on cx, top of the lobes at y, half-width r. */
  function heartPath(cx,y,r,fill){return el('path',{d:`M${cx} ${y+r*1.9}C${cx-r*1.6} ${y+r*.9} ${cx-r*1.2} ${y-r*.35} ${cx-r*.55} ${y-r*.2}C${cx-r*.2} ${y-r*.12} ${cx} ${y+r*.2} ${cx} ${y+r*.45}C${cx} ${y+r*.2} ${cx+r*.2} ${y-r*.12} ${cx+r*.55} ${y-r*.2}C${cx+r*1.2} ${y-r*.35} ${cx+r*1.6} ${y+r*.9} ${cx} ${y+r*1.9}Z`,fill});}
  function addSparkle(group,nail,m,clipId,index){
    const effect=sparkleEffect(nail.sparkle);
    if(!effect||effect==='none')return;
    const g=el('g',{class:`topcoat topcoat-${effect}`,'data-sparkle-effect':effect,'data-saved-effect':nail.sparkle,'clip-path':`url(#${clipId})`});
    if(effect==='glitter'){
      g.append(el('rect',{class:'glitter-texture',x:m.x,y:m.y,width:m.w,height:m.h,fill:'url(#glitterTopcoat)'}));
      [[.22,.2,1.8],[.74,.31,1.4],[.38,.61,1.5],[.7,.8,1.8]].forEach(([x,y,r],i)=>g.append(el('circle',{class:'glitter-bright',cx:m.x+m.w*x,cy:m.y+m.h*y,r,opacity:i%2?.72:.95})));
    }
    if(effect==='glints')[[.28,.27,7],[.7,.5,6],[.43,.75,5]].forEach(([x,y,r],i)=>{const cx=m.x+m.w*x,cy=m.y+m.h*y,glint=el('g',{class:`light-glint glint-${i+1}`});glint.append(el('circle',{class:'glint-halo',cx,cy,r,fill:'url(#glintGlow)'}));glint.append(el('path',{class:'glint-flare',d:`M${cx-r*.72} ${cy}H${cx+r*.72}M${cx} ${cy-r}V${cy+r}`}));g.append(glint);});
    if(effect==='shine')g.append(el('rect',{class:'shine-band',x:m.x-m.w*.8,y:m.y-8,width:m.w*.72,height:m.h+16,rx:m.w*.3,fill:'url(#shineBand)',transform:`rotate(9 ${m.cx} ${m.y+m.h/2})`}));
    if(effect==='holo'){const sheen=el('g',{class:'holo-drift'});sheen.append(el('rect',{class:'holo-sheen',x:m.x-m.w*.5,y:m.y,width:m.w*2,height:m.h,fill:'url(#holoTopcoat)'}));sheen.append(el('path',{class:'holo-light',d:`M${m.x-m.w*.4} ${m.y+m.h*.78} L${m.x+m.w*1.5} ${m.y+m.h*.2}`}));g.append(sheen);}
    group.append(g);
  }
  const layouts={1:[[.5,.5,30]],2:[[.35,.43,22],[.66,.65,22]],3:[[.5,.28,19],[.31,.65,19],[.7,.65,19]],4:[[.31,.3,17],[.69,.3,17],[.31,.7,17],[.69,.7,17]]};
  const gemLayouts={1:[[.5,.76,21]],2:[[.28,.72,17],[.72,.72,17]],3:[[.25,.72,15],[.5,.53,15],[.75,.72,15]],4:[[.22,.7,13],[.43,.55,13],[.64,.7,13],[.79,.48,13]]};
  function addDecorations(root,list,kind,m){
    const poses=(kind==='gem'?gemLayouts:layouts)[list.length]||[];
    list.forEach((id,i)=>{const [px,py,size]=poses[i];if(kind==='sticker'){root.append(el('image',{class:'decoration',href:`./assets/stickers/${id}.webp`,x:m.x+m.w*px-size/2,y:m.y+m.h*py-size/2,width:size,height:size,preserveAspectRatio:'xMidYMid meet'}));}else{const gem=gems.find(g=>g.id===id)||gems[0];if(gem.art){root.append(el('image',{class:'decoration',href:`./assets/icons/${gem.art}.webp`,x:m.x+m.w*px-size/2,y:m.y+m.h*py-size/2,width:size,height:size,preserveAspectRatio:'xMidYMid meet'}));}else{const cx=m.x+m.w*px,cy=m.y+m.h*py;root.append(el('path',{class:'decoration',d:`M${cx-size*.34} ${cy-size*.42}H${cx+size*.34}L${cx+size*.5} ${cy-size*.12}L${cx+size*.27} ${cy+size*.45}H${cx-size*.27}L${cx-size*.5} ${cy-size*.12}Z`,fill:'#42c891',stroke:'#d8ffed','stroke-width':2}));}}});
  }
  function renderAccessories(){
    drawAccessories(state.accessories, accessoryBackLayer, accessoryLayer, true);
  }
  function drawAccessories(accessories, accessoryBackLayer, accessoryLayer, interactive){
    accessoryBackLayer.replaceChildren();
    accessoryLayer.replaceChildren();
    if(!handAnchors)return;
    const specs={
      'heart-ring':{anchor:'ringFingerBase',heightAnchor:'ringFingerBase',heightRatio:440/640,offsetY:0},
      'flower-ring':{anchor:'ringFingerBase',heightAnchor:'ringFingerBase',heightRatio:440/640,offsetY:0},
      'star-ring':{anchor:'ringFingerBase',heightAnchor:'ringFingerBase',heightRatio:440/640,offsetY:0},
      'rainbow-band-ring':{anchor:'ringFingerBase',heightAnchor:'ringFingerBase',heightRatio:440/640,offsetY:0},
      'gem-solitaire-ring':{anchor:'ringFingerBase',heightAnchor:'ringFingerBase',heightRatio:440/640,offsetY:0},
      'pearl-bracelet':{anchor:'wrist',heightAnchor:'wrist',heightRatio:440/640,offsetY:0},
      'friendship-thread-bracelet':{anchor:'wrist',heightAnchor:'wrist',heightRatio:440/640,offsetY:0},
      'moon-star-charm-bracelet':{anchor:'wrist',heightAnchor:'wrist',heightRatio:440/640,offsetY:0},
      'rainbow-bangle-bracelet':{anchor:'wrist',heightAnchor:'wrist',heightRatio:440/640,offsetY:0},
      'daisy-chain-bracelet':{anchor:'wrist',heightAnchor:'wrist',heightRatio:440/640,offsetY:0},
      'pink-bow':{anchor:'upperWrist',heightAnchor:'wrist',heightRatio:400/640,offsetY:0}
    };
    Object.entries(specs).forEach(([id,spec])=>{
      if(!accessories.includes(id))return;
      const a=handAnchors.anchors[spec.anchor].svg,coverage=accessoryMetrics.wrapCoverage[id],w=a.width/coverage.visibleSpanFraction,h=handAnchors.anchors[spec.heightAnchor].svg.width*spec.heightRatio,curved=coverage.splitRow!=null,x=curved?a.left-coverage.visibleLeft/640*w:a.centreX-w/2,bandY=a.row+spec.offsetY,y=bandY-h*(curved?coverage.splitRow/440:.43);
      const transform=`rotate(${a.bandAngleDegrees} ${a.centreX} ${bandY})`;
      const attrs={class:'worn-accessory',x,y,width:w,height:h,preserveAspectRatio:'none',transform,'data-accessory':id,'data-left':a.left,'data-right':a.right};
      accessoryBackLayer.append(el('image',{...attrs,href:`./assets/accessories/${id}-back.webp`,mask:'url(#handSkinMask)'}));
      const front=el('image',{...attrs,href:`./assets/accessories/${id}-front.webp`});
      front.setAttribute('mask','url(#handSkinMask)');
      accessoryLayer.append(front);
      if (!interactive) return;

      /* ══ ACCESSORY REMOVAL HIT AREA ══
         Owner 2026-09-30: "it's hard for children to remove accessories."
         The images above have pointer-events:none, so a child cannot tap
         the accessory directly. Add an invisible <rect> sized to the
         painted band, >= 64px effective, that lifts and fades the
         accessory on one tap. */
      const ctm = document.querySelector('#handSvg').getScreenCTM();
      const scale = (ctm && ctm.a) || 1;  /* CSS px per SVG unit, read live */
      const hitW = Math.max(a.width, 68 / scale);
      const hitH = Math.max(Math.min(h * coverage.visibleSpanFraction, a.width), 68 / scale);
      const hitRect = el('rect', {
        class: 'accessory-hit', 'data-accessory': id,
        x: a.centreX - hitW / 2, y: bandY - hitH / 2,
        width: hitW, height: hitH, rx: hitH / 2,
        preserveAspectRatio: 'none', transform,
        fill: 'transparent', stroke: 'none',
        'pointer-events': 'visibleFill',
        role: 'button', tabindex: '0',
        'aria-label': `Remove ${id.replace(/-/g, ' ')}`
      });
      hitRect.addEventListener('click', (e) => {
        e.stopPropagation();
        removeAccessoryWithAnimation(id);
      });
      hitRect.addEventListener('keydown', (e) => {
        if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); hitRect.click(); }
      });
      accessoryLayer.append(hitRect);
    });
    accessoryLayer.parentNode.append(accessoryLayer);
  }

  function competitionHand(design, label, prefix) {
    const svg = document.querySelector('#handSvg').cloneNode(true);
    svg.removeAttribute('id');
    svg.setAttribute('class', 'competition-hand');
    svg.setAttribute('aria-label', label);
    drawNails(svg.querySelector('#nails'), design.nails, false);
    drawAccessories(design.accessories, svg.querySelector('#accessoryBackLayer'), svg.querySelector('#accessoryLayer'), false);

    // Each display hand has its own paint fills, clip paths, and accessory mask.
    for (const node of svg.querySelectorAll('[id]')) node.id = prefix + node.id;
    const references = ['fill', 'clip-path', 'mask', 'filter'];
    for (const node of svg.querySelectorAll(references.map(name => '[' + name + ']').join(','))) {
      for (const name of references) {
        const value = node.getAttribute(name);
        if (value?.startsWith('url(#')) node.setAttribute(name, value.replace('url(#', 'url(#' + prefix));
      }
    }
    return svg;
  }

  /* ══ ACCESSORY REMOVAL ══
     Tapping a worn accessory lifts it with a small animation, then
     removes it. The tray icon toggle (S.setAccessories) still works. */
  function removeAccessoryWithAnimation(id) {
    sound();
    const pieces = [...accessoryLayer.querySelectorAll(`[data-accessory="${id}"]`), ...accessoryBackLayer.querySelectorAll(`[data-accessory="${id}"]`)];
    pieces.forEach(piece => piece.classList.add('accessory-lift'));
    setTimeout(() => {
      if (state.accessories.includes(id)) S.setAccessories(state, id);
      renderAccessories();
      renderTray();
    }, 300);
  }
  window.addEventListener('resize', () => {
    if (nailsRoot.closest('.competition-design')) renderNails();
    else if (state.accessories.length) renderAccessories();
  });
  async function accessoryPixelCheck() {
    const clone=document.querySelector('#handSvg').cloneNode(true);
    clone.querySelector('.painted-hand')?.remove(); clone.querySelector('#nails')?.remove();
    clone.setAttribute('width','620'); clone.setAttribute('height','690');
    const baseUrl=new URL('.',location.href).href;
    for(const img of clone.querySelectorAll('image')){
      let href=img.getAttribute('href'); if(!href) continue;
      if(!/^[a-z][a-z0-9+.-]*:/i.test(href)) href=new URL(href,baseUrl).href;
      try{
        const blob=await (await fetch(href,{mode:'cors'})).blob();
        const dataUrl=await new Promise((resolve,reject)=>{const r=new FileReader();r.onload=()=>resolve(r.result);r.onerror=reject;r.readAsDataURL(blob);});
        img.setAttribute('href',dataUrl);
      }catch(e){throw new Error(`Failed to inline ${href}: ${e.message}`);}
    }
    const blob=new Blob([new XMLSerializer().serializeToString(clone)],{type:'image/svg+xml'});
    const url=URL.createObjectURL(blob);
    const img=new Image();
    await new Promise((resolve,reject)=>{img.onload=resolve;img.onerror=()=>reject(new Error('accessory SVG failed to load'));img.src=url;});
    const canvas=document.createElement('canvas'); canvas.width=620;canvas.height=690;
    const ctx=canvas.getContext('2d');ctx.drawImage(img,0,0,620,690);URL.revokeObjectURL(url);
    const pixels=ctx.getImageData(220,500,190,100).data;let painted=0;
    for(let i=3;i<pixels.length;i+=4)if(pixels[i]>16)painted++;
    if(painted<250)throw new Error(`Accessory pixel check failed: ${painted} painted pixels in wrist box`);
    return painted;
  }
  window.__nailSalonAccessoryPixelCheck=accessoryPixelCheck;
  function renderTabs(){tabsRoot.innerHTML=tabs.map(t=>`<button data-tab="${t.id}" class="${t.id===activeTab?'active':''}" aria-label="${t.label}" aria-pressed="${t.id===activeTab}"><span>${t.icon}</span>${t.label}</button>`).join('');tabsRoot.querySelectorAll('button').forEach(b=>b.addEventListener('click',()=>{activeTab=b.dataset.tab;renderTabs();renderTray();}));}
  function choice(html,handler,selected=false,label='',parent=tray){
    const b=document.createElement('button');b.className='choice'+(selected?' selected':'');b.innerHTML=html;b.setAttribute('aria-label',label);
    b.addEventListener('click',()=>{
      handler();
      renderNails();
      renderTray();
      markFeedback(b);
      sparkleOnSelect(b);
      if (activeTab !== 'accessories') sparkleOnSelect(document.querySelector(`[data-nail="${state.selected}"]`));
    });
    parent.append(b);
  }
  let prizePolishes = [];
  let groupJustFilled=false;
  const colourWall=window.NailColourWall.mount({
    closed:(group, mode)=>{
      renderNails();
      if(group){
        activeTab='polish';
        groupJustFilled=true;
        if(mode==='glitter'){polishPage='glitter';polishPageNail=state.selected;}
        renderTabs();
      }
      renderTray();
      if(group){tray.scrollLeft=0;updateTrayHints();const band=tray.querySelector('.wall-group');if(band)sparkleOnSelect(band);}
    }
  });
  window.__nailColourWall=colourWall;
  function addDecorationPips(count,kind){const pips=document.createElement('div');pips.className='choice hint-chip';pips.setAttribute('role','img');pips.setAttribute('aria-label',`${count} ${kind} on this nail, up to 4`);for(let i=0;i<4;i+=1){const pip=document.createElement('i');pip.className='decoration-pip'+(i<count?' filled':'');pips.append(pip);}tray.append(pips);}
  /* The tray scrolls sideways; a fade and an arrow at either edge show there is more
     (owner 2026-10-20: "we should also make it scrollable, because i have a hard time
     selecting white"). */
  const trayWrap=document.querySelector('#trayWrap');
  /* On the Pattern tab the tray is a column (patterns, then pattern colours), so the
     row that scrolls is .pattern-choices, not the tray. QA 2026-10-25: in portrait
     that row overflowed the screen with nothing to scroll and 6 of 14 patterns
     unreachable; the arrows now follow whichever row actually scrolls. */
  const scroller=()=>tray.classList.contains('tray--pattern')?(tray.querySelector('.pattern-choices')||tray):tray;
  function updateTrayHints(){
    if(!trayWrap)return;
    const row=scroller();
    const max=row.scrollWidth-row.clientWidth;
    trayWrap.classList.toggle('more-left',row.scrollLeft>4);
    trayWrap.classList.toggle('more-right',max-row.scrollLeft>4);
  }
  tray.addEventListener('scroll',updateTrayHints,{passive:true});
  addEventListener('resize',updateTrayHints);
  document.querySelectorAll('.tray-more').forEach(b=>b.addEventListener('click',()=>{
    const dir=b.dataset.dir==='left'?-1:1;const row=scroller();
    row.scrollBy({left:dir*row.clientWidth*.7,behavior:matchMedia('(prefers-reduced-motion: reduce)').matches?'auto':'smooth'});
  }));
  function renderTray(){
    requestAnimationFrame(updateTrayHints);
    tray.replaceChildren();
    tray.className=activeTab==='pattern'?'tray tray--pattern':'tray';
    const nail=state.nails[state.selected];
    if(activeTab==='shape'){
      ['round','square','oval'].forEach(id=>choice(`<i class="shape-icon shape-${id}"></i>`,()=>S.update(state,{shape:id}),nail.shape===id,id+' nail'));
      ['short','long'].forEach(id=>choice(`<i class="shape-icon shape-round ${id==='long'?'shape-long':''}"></i><small class="len-icon">${id==='short'?ICON.widthArrows:ICON.heightArrows}</small>`,()=>S.update(state,{length:id}),nail.length===id,id+' nails'));
    } else if(activeTab==='polish'){
      /* Solid and Glitter are two displays. The switch is remembered until a
         different nail is selected, or a design is undone, reset or restored. */
      if (polishPageNail !== state.selected) {
        const pageChanged = syncPolishPage();
        if (pageChanged) tray.scrollLeft = 0;
      }
      const pages = document.createElement('div');
      pages.className = 'polish-pages';
      pages.setAttribute('role', 'group');
      pages.setAttribute('aria-label', 'Solid or glitter polish');
      [{ id: 'solid', label: 'Solid', dot: '<i class="page-dot" style="--color:#f15b9c"></i>' },
        { id: 'glitter', label: 'Glitter', dot: '<i class="page-dot page-dot-glitter"></i>' }].forEach(page => {
        const b = document.createElement('button');
        b.type = 'button';
        b.className = 'polish-page' + (polishPage === page.id ? ' selected' : '');
        b.setAttribute('aria-pressed', String(polishPage === page.id));
        b.innerHTML = page.dot + '<small>' + page.label + '</small>';
        b.addEventListener('click', () => {
          if (polishPage === page.id) return;
          polishPage = page.id;
          renderTray();
          tray.scrollLeft = 0;
          updateTrayHints();
        });
        pages.append(b);
      });
      tray.append(pages);
      if (polishPage === 'glitter') {
        /* The same salon wall as Solid, drawn as glitter tips. A chosen row comes back
           as ten glitter shades, then the 14 named glitter polishes. */
        const wallTile = document.createElement('button');
        wallTile.type = 'button';
        wallTile.className = 'choice wall-open-tile wall-open-tile--glitter';
        wallTile.setAttribute('aria-label', 'Open the glitter colour wall');
        wallTile.innerHTML = '<i class="wall-fan" aria-hidden="true">' + ['#ff8fc4','#e0479a','#b78cf2','#7d5ee0','#7fc4f5','#3d86dc','#7bdcb4'].map(c => `<b style="--c:${c}"></b>`).join('') + '</i>';
        wallTile.addEventListener('click', () => colourWall.show('glitter'));
        tray.append(wallTile);
        const glitterGroup = colourWall.group('glitter');
        if (glitterGroup) {
          const band = document.createElement('div');
          band.className = 'wall-group' + (groupJustFilled ? ' fresh' : '');
          band.setAttribute('role', 'group');
          band.setAttribute('aria-label', 'Glitter colours from the wall');
          glitterGroup.colours.forEach(c => {
            const spec = hexGlitterSpec(c);
            const glitterId = 'hex-' + spec.base.slice(1);
            choice(glitterDot(spec), () => S.update(state, { polish: spec.base, finish: 'glitter', glitter: glitterId }), nail.finish === 'glitter' && nail.glitter === glitterId, 'wall glitter colour', band);
          });
          const reset = document.createElement('button');
          reset.type = 'button';
          reset.className = 'choice wall-group-reset';
          reset.setAttribute('aria-label', 'Clear the glitter colours from the wall');
          reset.innerHTML = '<i class="quick-ring" aria-hidden="true">' + basics.map((c, i) => `<b style="--c:${c};--i:${i}"></b>`).join('') + '<span>' + ICON.quickReset + '</span></i>';
          reset.addEventListener('click', () => {
            colourWall.clearGroup('glitter');
            renderTray();
            tray.scrollLeft = 0;
            updateTrayHints();
            sparkleOnSelect(tray.querySelector('.glitter-dot')?.closest('button'));
          });
          band.append(reset);
          tray.append(band);
        }
        glitterPolishes.forEach(g => choice(glitterDot(g), () => S.update(state, { polish: g.base, finish: 'glitter', glitter: g.id }), nail.finish === 'glitter' && nail.glitter === g.id, g.name + ' glitter'));
        groupJustFilled = false;
      } else {
      /* 2026-10-20: the colour wall opens from the first tile. A stretch chosen there comes
         back as ten tiles right after it, in a marked band ending in a "quick colours"
         reset; the eight basics follow. Without a wall stretch the 18 quick colours show.
         Shimmer and chrome stay on this page; glitter polishes have their own page. */
      const wallTile=document.createElement('button');wallTile.type='button';wallTile.className='choice wall-open-tile';wallTile.setAttribute('aria-label','Open the colour wall');
      wallTile.innerHTML='<i class="wall-fan" aria-hidden="true">'+['#ff8fc4','#e0479a','#b78cf2','#7d5ee0','#7fc4f5','#3d86dc','#7bdcb4'].map(c=>`<b style="--c:${c}"></b>`).join('')+'</i>';
      wallTile.addEventListener('click',()=>colourWall.show());tray.append(wallTile);
      const dot=c=>`<i class="polish-dot${isGoldPolish(c)?' polish-dot--gold':''}" style="--color:${c}"></i>`;
      const paint=c=>()=>S.update(state,{polish:c,finish:'solid',glitter:''});
      const isOn=c=>nail.polish===c&&nail.finish==='solid';
      for (const { name, prize } of prizePolishes) {
        choice(dot(prize) + '<i class="competition-ribbon" aria-hidden="true"></i>',
          paint(prize), isOn(prize), name + ' prize polish');
      }
      const group=colourWall.group();
      if(group){
        const band=document.createElement('div');band.className='wall-group'+(groupJustFilled?' fresh':'');band.setAttribute('role','group');band.setAttribute('aria-label','Colours from the wall');
        group.colours.forEach(c=>choice(dot(c),()=>{paint(c)();colourWall.remember(c);},isOn(c),'wall polish colour',band));
        const reset=document.createElement('button');reset.type='button';reset.className='choice wall-group-reset';reset.setAttribute('aria-label','Back to the quick colours');
        reset.innerHTML='<i class="quick-ring" aria-hidden="true">'+basics.map((c,i)=>`<b style="--c:${c};--i:${i}"></b>`).join('')+'<span>'+ICON.quickReset+'</span></i>';
        reset.addEventListener('click',()=>{colourWall.clearGroup();renderTray();tray.scrollLeft=0;updateTrayHints();sparkleOnSelect(tray.querySelector('.polish-dot')?.closest('button'));});
        band.append(reset);tray.append(band);
        basics.forEach(c=>choice(dot(c),paint(c),isOn(c),'polish color'));
      } else polish.forEach(c=>choice(dot(c),paint(c),isOn(c),'polish color'));
      groupJustFilled=false;
      ['shimmer','chrome'].forEach(id=>choice(`<img class="finish-art" src="./assets/icons/finish-${id}.webp" alt="">`,()=>S.update(state,{finish:id,glitter:''}),nail.finish===id,id));
      }
    } else if(activeTab==='pattern'){
      const patternRow=document.createElement('div');patternRow.className='pattern-choices';patternRow.addEventListener('scroll',updateTrayHints,{passive:true});
      ['none','stripes','dots','hearts','stars','checks','rainbow','marble','flowers','waves','ombre','glitter-tip','moon-stars','leopard'].forEach(id=>choice(id==='none'?'○':`<i class="pattern-icon pattern-${id}" style="--base:${nail.polish};--pattern:${nail.patternColor}"></i>`,()=>S.update(state,{pattern:id}),nail.pattern===id,id,patternRow));
      tray.append(patternRow);
      if(singlePatterns.has(nail.pattern)){const row=document.createElement('div');row.className='pattern-colours';row.setAttribute('aria-label','Pattern colour');['#ffffff','#ff4f9e','#ffcf45','#55d7a2','#55aef1','#8a62df','#2f2740'].forEach(c=>{const b=document.createElement('button');b.className='pattern-colour'+(nail.patternColor===c?' selected':'');b.style.setProperty('--swatch',c);b.setAttribute('aria-label','Choose pattern colour');b.addEventListener('click',()=>{S.update(state,{patternColor:c});renderNails();renderTray();markFeedback(b);sparkleOnSelect(b);sparkleOnSelect(document.querySelector(`[data-nail="${state.selected}"]`));});row.append(b);});tray.append(row);}
    } else if(activeTab==='sticker'){
      const switcher=document.createElement('div');switcher.className='pack-switcher';Object.entries(stickerPacks).forEach(([id,p])=>{const b=document.createElement('button');b.className=id===activePack?'selected':'';b.innerHTML=p.icon;b.setAttribute('aria-label',`${id} sticker pack`);b.addEventListener('click',()=>{activePack=id;renderTray();});switcher.append(b);});tray.append(switcher);
      const pack=stickerPacks[activePack];pack.items.forEach(id=>choice(`<img src="./assets/stickers/${pack.legacy?'':'v2/'}${id}.webp" alt="">`,()=>S.addDecoration(state,'sticker',`${pack.legacy?'':'v2/'}${id}`),false,id));
      addDecorationPips(nail.stickers.length,'stickers');
    } else if(activeTab==='gem'){
      gems.forEach(g=>choice(g.art?`<img src="./assets/icons/${g.art}.webp" alt="">`:'<i class="gem gem-emerald"></i>',()=>S.addDecoration(state,'gem',g.id),false,g.id+' gem'));
      addDecorationPips(nail.gems.length,'gems');
    } else if(activeTab==='sparkle'){
      ['none','glitter','glints','shine','holo'].forEach(id=>choice(`<i class="sparkle-choice sparkle-${id}" data-preview="${id}"><b></b></i>`,()=>S.update(state,{sparkle:id}),sparkleEffect(nail.sparkle)===id,id));
    } else {
      [
        ['heart-ring','accessory-heart-ring'],['pink-bow','accessory-bow'],
        ['pearl-bracelet','accessory-pearl-bracelet'],
        ['friendship-thread-bracelet','accessory-friendship-thread-bracelet'],
        ['flower-ring','accessory-flower-ring'],['star-ring','accessory-star-ring'],
        ['rainbow-band-ring','accessory-rainbow-band-ring'],['gem-solitaire-ring','accessory-gem-solitaire-ring'],
        ['moon-star-charm-bracelet','accessory-moon-star-charm-bracelet']
      ].forEach(([id,art])=>choice(`<img src="./assets/icons/${art}.webp" alt="">`,()=>S.setAccessories(state,id),state.accessories.includes(id),id));
    }
  }

  /* ══ SELECTION SPARKLE ══
     Owner 2026-09-30: "can we make even more 'sparkling', 'shinier' effect to select?"
     Reuses the repo's existing glitter pattern. transform/opacity only,
     <= 700 ms, prefers-reduced-motion gets a static glow instead, elements
     are removed when the animation ends. */
  function prefersReducedMotion() {
    return window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  }
  function sparkleOnSelect(target){
    if (!target || target.nodeType !== 1) return;
    if (prefersReducedMotion()) {
      target.classList.add('select-glow');
      setTimeout(() => target.classList.remove('select-glow'), 700);
      return;
    }
    const rect = target.getBoundingClientRect();
    const cx = rect.left + rect.width / 2;
    const cy = rect.top + rect.height / 2;
    const burst = document.createElement('div');
    burst.className = 'select-sparkle-burst';
    burst.style.left = (cx - 2) + 'px';
    burst.style.top = (cy - 2) + 'px';
    document.body.append(burst);

    /* glint sweep across the target */
    const glint = document.createElement('div');
    glint.className = 'select-glint-sweep';
    const targetRect = target.getBoundingClientRect();
    glint.style.left = targetRect.left + 'px';
    glint.style.top = targetRect.top + 'px';
    glint.style.width = targetRect.width + 'px';
    glint.style.height = targetRect.height + 'px';
    document.body.append(glint);

    /* 6-10 twinkling particles around the selection */
    const count = 8;
    for (let i = 0; i < count; i++) {
      const p = document.createElement('div');
      p.className = 'select-particle';
      const angle = (i / count) * Math.PI * 2;
      const dist = 18 + (i % 4) * 6;
      p.style.setProperty('--px', (Math.cos(angle) * dist) + 'px');
      p.style.setProperty('--py', (Math.sin(angle) * dist) + 'px');
      p.style.left = (cx - 3) + 'px';
      p.style.top = (cy - 3) + 'px';
      document.body.append(p);
    }

    /* soft glow ring on the target */
    target.classList.add('select-glow');

    /* cleanup after animation */
    setTimeout(() => {
      burst.remove();
      document.querySelectorAll('.select-particle').forEach(p => p.remove());
      glint.remove();
      target.classList.remove('select-glow');
    }, 600);
  }
  function markFeedback(target){target.classList.remove('feedback');void target.offsetWidth;target.classList.add('feedback');}
  function sound(shutter = false) {
    try {
      audio = audio || new (window.AudioContext || window.webkitAudioContext)();
      if (audio.state === 'suspended') audio.resume().catch(() => {});
      const t = audio.currentTime;
      const oscillator = audio.createOscillator();
      const gain = audio.createGain();
      oscillator.type = shutter ? 'triangle' : 'sine';
      oscillator.frequency.setValueAtTime(shutter ? 1200 : 520, t);
      oscillator.frequency.exponentialRampToValueAtTime(shutter ? 190 : 720, t + .07);
      gain.gain.setValueAtTime(.0001, t);
      gain.gain.exponentialRampToValueAtTime(.055, t + (shutter ? .003 : .012));
      gain.gain.exponentialRampToValueAtTime(.0001, t + (shutter ? .075 : .11));
      oscillator.connect(gain).connect(audio.destination);
      oscillator.onended = () => { oscillator.disconnect(); gain.disconnect(); };
      oscillator.start();
      oscillator.stop(t + .12);
    } catch (_) { /* The salon also works without audio. */ }
  }
  document.querySelector('#takePhoto').addEventListener('nail-shutter', () => sound(true));
  document.addEventListener('click', e => {
    if (e.target.closest('#takePhoto, #photoAlbum')) return;
    sound();markFeedback(e.target.closest('button')||e.target);
    const burst=document.querySelector('#tapBurst');
    burst.style.left=`${Math.min(innerWidth-50,e.clientX)}px`;
    burst.style.top=`${Math.min(innerHeight-50,e.clientY)}px`;
    burst.classList.remove('go');
    void burst.offsetWidth;
    burst.classList.add('go');
  });
  document.querySelector('#applyAll').addEventListener('click',()=>{S.applyAll(state);renderNails();renderTray();});
  /* NOTHING TO UNDO OR CLEAR YET (2026-11-01 audit, silent controls). A dimmed,
     disabled Undo on a fresh visit and a Clear all that returned early on an empty
     hand both swallowed the tap, and a tap that does nothing reads as broken. Both
     answer now: the document's tap sound and burst (above) like any other button, a
     small no-shake of the button, and one glow on the tray, where a design starts. */
  let pointTimer=0;
  function pointAtTray(button){
    const tray=document.querySelector('#trayWrap');
    [[button,'nothing-yet'],[tray,'point-here']].forEach(([node,cls])=>{node.classList.remove(cls);void node.offsetWidth;node.classList.add(cls);});
    clearTimeout(pointTimer);
    pointTimer=setTimeout(()=>{button.classList.remove('nothing-yet');tray.classList.remove('point-here');},900);
  }
  undoButton.addEventListener('click',()=>{if(!state.history.length){pointAtTray(undoButton);return;}S.undo(state);polishPageNail=-1;renderNails();renderTray();});
  document.querySelector('#reset').addEventListener('click',()=>{S.resetNail(state);polishPageNail=-1;renderNails();renderTray();});

  /* ══ CLEAR ALL ══
     First tap arms (button text -> "Tap again", voice plays). Second tap
     within 3 s confirms, saves to history, resets every nail and accessory.
     On an empty hand there is nothing to clear, so the tap answers the way Undo's
     does with no history (pointAtTray) instead of doing nothing. */
  function handIsEmpty() {
    return state.nails.every(n =>
      n.polish === '#ef7caf' && n.finish === 'solid' && n.pattern === 'none' &&
      n.stickers.length === 0 && n.gems.length === 0 && n.sparkle === 'none'
    ) && state.accessories.length === 0;
  }
  function armClearAll() {
    if (handIsEmpty()) return;
    clearArmed = true;
    clearAllButton.innerHTML = '<span>'+ICON.broom+'</span><small>Tap again</small>';
    clearAllButton.classList.add('confirming');
    clearAllButton.setAttribute('aria-label', 'Tap again to clear all');
    playVoice(clearSource);
    clearTimer = setTimeout(() => {
      clearArmed = false;
      clearAllButton.innerHTML = '<span>'+ICON.broom+'</span><small>Clear all</small>';
      clearAllButton.classList.remove('confirming');
      clearAllButton.setAttribute('aria-label', 'Clear all designs');
    }, clearConfirmMs);
  }
  function confirmClearAll() {
    clearTimeout(clearTimer);
    clearArmed = false;
    clearAllButton.innerHTML = '<span>'+ICON.broom+'</span><small>Clear all</small>';
    clearAllButton.classList.remove('confirming');
    clearAllButton.setAttribute('aria-label', 'Clear all designs');
    /* Save to history before wiping the canvas */
    saveHistory();
    /* Reset everything */
    S.resetAll(state);
    polishPageNail = -1;
    renderNails();
    renderTray();
    renderHistory();
  }
  clearAllButton.addEventListener('click', (e) => {
    /* Not stopped here, so the document's tap sound and burst answer it too. */
    if (!clearArmed && handIsEmpty()) { say('Clear all'); pointAtTray(clearAllButton); return; }
    e.stopPropagation();
    if (clearArmed) {
      confirmClearAll();
    } else {
      armClearAll();
    }
  });
  clearAllButton.innerHTML = '<span>'+ICON.broom+'</span><small>Clear all</small>';
  clearAllButton.setAttribute('aria-label', 'Clear all designs');

  /* ══ HISTORY ══
     Save automatically when the child taps Clear All on a non-empty hand
     (done in confirmClearAll) and when they navigate away. Never save an
     empty or identical-to-last design. */
  function snapshotDesign() {
    return {
      nails: state.nails.map(n => ({
        shape: n.shape, length: n.length, polish: n.polish, finish: n.finish, glitter: n.glitter || '',
        pattern: n.pattern, patternColor: n.patternColor,
        stickers: [...n.stickers], gems: [...n.gems], sparkle: n.sparkle
      })),
      accessories: [...state.accessories]
    };
  }
  function designsEqual(a, b) {
    return JSON.stringify(a) === JSON.stringify(b);
  }
  function loadHistory() {
    try {
      const raw = localStorage.getItem(HISTORY_KEY);
      if (!raw) return [];
      const parsed = JSON.parse(raw);
      return Array.isArray(parsed) ? parsed.slice(0, MAX_HISTORY).map(S.sanitizeDesign).filter(Boolean) : [];
    } catch (e) { return []; }
  }
  function saveHistory() {
    /* Called before a clear / when the child is done with this design. */
    if (handIsEmpty()) return;
    const current = snapshotDesign();
    if (historyCache.length > 0 && designsEqual(historyCache[0], current)) return;
    historyCache.unshift(current);
    historyCache = historyCache.slice(0, MAX_HISTORY);
    try {
      localStorage.setItem(HISTORY_KEY, JSON.stringify(historyCache));
    } catch (e) {}
    renderHistory();
  }
  function restoreHistory(design) {
    state.nails = design.nails.map(n => ({
      ...n, stickers: [...n.stickers], gems: [...n.gems]
    }));
    state.accessories = Array.isArray(design.accessories) ? [...design.accessories] : [];
    state.selected = 2;
    polishPageNail = -1;
    renderNails();
    renderTray();
    renderHistory();
    sparkleOnSelect(document.querySelector('.history-drawer'));
  }

  /* Render small nail-design previews from data using the app's own
     nail drawing (simplified for thumbnail). */
  function makeNailPreview(nail) {
    const svg = document.createElementNS(svgNS, 'svg');
    svg.setAttribute('viewBox', '0 0 76 96');
    svg.setAttribute('width', '64');
    svg.setAttribute('height', '64');
    svg.setAttribute('role', 'img');
    svg.setAttribute('aria-label', 'Nail design preview');

    /* nail path — simplified round shape */
    const d = 'M8 88 C4 72 4 24 8 12 C12 4 20 1 38 1 C56 1 64 4 68 12 C72 24 72 72 68 88 Q38 96 8 88 Z';
    const clipId = 'prev-clip-' + Math.random().toString(36).slice(2);

    /* polish fill */
    let fill = nail.polish || '#ef7caf';
    if (nail.finish === 'glitter') fill = 'url(#' + ensureGlitterPattern(document.querySelector('#handSvg'), glitterSpec(nail)) + ')';
    else if (isGoldPolish(nail.polish)) fill = 'url(#goldPolish)';
    const base = el('path', { d, fill });
    svg.append(base);

    /* pattern overlay */
    if (nail.pattern && nail.pattern !== 'none') {
      const c = nail.patternColor || '#fff';
      const clip = el('clipPath', { id: clipId });
      clip.append(el('path', { d }));
      svg.append(clip);
      const pg = el('g', { 'clip-path': `url(#${clipId})` });
      if (nail.pattern === 'stripes') {
        for (let x = -10; x < 86; x += 12) {
          pg.append(el('line', { x1: x, y1: 88, x2: x + 8, y2: 12, stroke: c, 'stroke-width': 7, opacity: .9 }));
        }
      } else if (nail.pattern === 'dots') {
        for (let y = 22; y < 88; y += 17) {
          for (let x = 14; x < 76; x += 17) {
            pg.append(el('circle', { cx: x, cy: y, r: 4, fill: c }));
          }
        }
      } else if (nail.pattern === 'hearts') {
        pg.append(heartPath(38, 42, 10, c));
      } else if (nail.pattern === 'glitter-tip') {
        pg.append(el('path', { d: 'M8 32 Q38 12 68 32 V2 H8 Z', fill: c, opacity: .88 }));
      } else if (nail.pattern === 'moon-stars') {
        const t = el('text', { x: 38, y: 58, 'text-anchor': 'middle', 'font-size': 22, fill: c });
        t.textContent = '☾✦';
        pg.append(t);
      }
      svg.append(pg);
    }

    /* sparkle */
    const effect = sparkleEffect(nail.sparkle);
    if (effect && effect !== 'none') {
      const sc = el('g', { 'clip-path': `url(#${clipId})`, style: 'mix-blend-mode:screen' });
      if (effect === 'glitter') {
        const pat = el('rect', { x: 0, y: 0, width: 76, height: 96, fill: 'url(#glitterTopcoat)' });
        sc.append(pat);
      } else if (effect === 'glints') {
        [[.3, .3, 4], [.7, .5, 3], [.45, .75, 2]].forEach(([px, py, r]) => {
          sc.append(el('circle', { cx: 76 * px, cy: 96 * py, r, fill: '#fff', opacity: .8 }));
          sc.append(el('path', { d: `M${76 * px - r * .72} ${96 * py} H${76 * px + r * .72} M${76 * px} ${96 * py - r} V${96 * py + r}`, fill: 'none', stroke: '#fff', 'stroke-width': .75, opacity: .9 }));
        });
      } else if (effect === 'holo') {
        sc.append(el('rect', { x: 0, y: 0, width: 76, height: 96, fill: 'url(#holoTopcoat)', opacity: .3 }));
      }
      svg.append(sc);
    }
    return svg;
  }
  /* My nails can be folded down to a slim tab so the hand gets the room (owner 2026-10-20:
     "ability to hide 'my nail' so user can see more on the screen"). Remembered per device. */
  const HISTORY_HIDDEN_KEY = 'nsgold_history_hidden_v1';
  let historyHidden = (() => { try { return localStorage.getItem(HISTORY_HIDDEN_KEY) === '1'; } catch (e) { return false; } })();
  let peekTimer = null;
  function setHistoryHidden(hidden) {
    historyHidden = hidden;
    try { localStorage.setItem(HISTORY_HIDDEN_KEY, hidden ? '1' : '0'); } catch (e) {}
    renderHistory();
  }
  function renderHistory() {
    let drawer = document.querySelector('.history-drawer');
    if (!drawer) {
      drawer = document.createElement('div');
      drawer.className = 'history-drawer';
      document.querySelector('.salon-stage').append(drawer);
    }
    drawer.replaceChildren();
    if (historyCache.length === 0) {
      drawer.style.display = 'none';
      return;
    }
    drawer.style.display = 'flex';
    const folded = historyHidden && !peekTimer;
    drawer.classList.toggle('folded', folded);
    const toggle = document.createElement('button');
    toggle.type = 'button';
    toggle.className = 'history-toggle';
    toggle.setAttribute('aria-label', folded ? 'Show My nails' : 'Hide My nails');
    toggle.setAttribute('aria-expanded', String(!folded));
    toggle.innerHTML = folded ? ICON.chevronUp : ICON.chevronDown;
    toggle.addEventListener('click', (e) => { e.stopPropagation(); clearTimeout(peekTimer); peekTimer = null; setHistoryHidden(!folded); });
    drawer.append(toggle);
    const label = document.createElement('div');
    label.className = 'history-label';
    label.innerHTML = '<span aria-hidden="true">' + ICON.nailTip + '</span><small>My nails</small>';
    drawer.append(label);
    if (folded) return;
    const previews = document.createElement('div');
    previews.className = 'history-previews';
    historyCache.forEach((design, i) => {
      const btn = document.createElement('button');
      btn.className = 'history-preview';
      btn.setAttribute('aria-label', `Load design ${i + 1}`);
      btn.setAttribute('role', 'button');
      const previewSvg = makeNailPreview(design.nails[2]);
      btn.append(previewSvg);
      btn.addEventListener('click', (e) => {
        e.stopPropagation();
        restoreHistory(design);
      });
      previews.append(btn);
    });
    drawer.append(previews);
  }

  /* SAVE without clearing (owner 2026-10-20: "how about add feature to add to the 'my nail'
     without delete?"). A design already in My nails is not added again: it moves to the
     front instead. A new one goes to the front; past six, the oldest (last) drops off. */
  const saveButton = document.querySelector('#saveDesign');
  function chime(notes = [660, 880], spacing = .11) {
    try {
      audio = audio || new (window.AudioContext || window.webkitAudioContext)();
      if (audio.state === 'suspended') audio.resume().catch(() => {});
      notes.forEach((f, i) => {
        const o = audio.createOscillator(), g = audio.createGain(), t = audio.currentTime + .1 + i * spacing;
        o.type = 'triangle'; o.frequency.setValueAtTime(f, t);
        g.gain.setValueAtTime(.0001, t); g.gain.exponentialRampToValueAtTime(.05, t + .015); g.gain.exponentialRampToValueAtTime(.0001, t + .22);
        o.connect(g).connect(audio.destination);
        o.onended = () => { o.disconnect(); g.disconnect(); };
        o.start(t); o.stop(t + .24);
      });
    } catch (_e) {}
  }
  function flyToHistory(design) {
    const target = document.querySelector('.history-preview');
    const from = document.querySelector('#handSvg').getBoundingClientRect();
    if (!target || prefersReducedMotion()) { if (target) sparkleOnSelect(target); return; }
    const to = target.getBoundingClientRect();
    const ghost = document.createElement('div');
    ghost.className = 'save-flyer';
    ghost.append(makeNailPreview(design.nails[2]));
    const size = 96, x0 = from.left + from.width / 2 - size / 2, y0 = from.top + from.height * .35 - size / 2;
    ghost.style.left = x0 + 'px'; ghost.style.top = y0 + 'px';
    ghost.style.setProperty('--dx', (to.left + to.width / 2 - size / 2 - x0) + 'px');
    ghost.style.setProperty('--dy', (to.top + to.height / 2 - size / 2 - y0) + 'px');
    document.body.append(ghost);
    target.style.visibility = 'hidden';
    setTimeout(() => { ghost.remove(); target.style.visibility = ''; sparkleOnSelect(target); }, 650);
  }
  function saveDesign() {
    if (handIsEmpty()) { markFeedback(saveButton); return false; }
    const current = snapshotDesign();
    const existing = historyCache.findIndex(d => designsEqual(d, current));
    if (existing >= 0) historyCache.splice(existing, 1);
    historyCache.unshift(current);
    historyCache = historyCache.slice(0, MAX_HISTORY);
    try { localStorage.setItem(HISTORY_KEY, JSON.stringify(historyCache)); } catch (e) {}
    /* a folded My nails opens for a moment so the child sees the design go in */
    if (historyHidden) { clearTimeout(peekTimer); peekTimer = setTimeout(() => { peekTimer = null; renderHistory(); }, 2600); }
    renderHistory();
    chime();
    flyToHistory(current);
    return existing < 0;
  }
  window.__nailSalonSave = saveDesign;
  window.NailSalonCompetitionEditor = {
    snapshot: snapshotDesign,
    showHand: competitionHand,
    refreshHand: renderNails,
    chime,
    setPrizePolishes(themes) {
      prizePolishes = themes;
      if (activeTab === 'polish') renderTray();
    },
    openPolish() {
      activeTab = 'polish';
      renderTabs();
      renderTray();
      tray.scrollLeft = 0;
      updateTrayHints();
    }
  };
  saveButton.addEventListener('click', (e) => { e.stopPropagation(); saveDesign(); });

  function saveOnExit() {
    /* Natural "done" moments: leaving the tab or switching away.
       Saves only if the current design differs from the last history entry
       and is not empty. */
    saveHistory();
  }
  window.addEventListener('pagehide', saveOnExit);
  window.addEventListener('visibilitychange', () => {
    if (document.hidden) saveOnExit();
  });

  /* ══ START ══ */
  async function start(){
    /* Load history from localStorage (wrapped in try/catch in saveHistory/loadHistory) */
    historyCache = loadHistory();
    /* Preload the voice clip */
    if (voiceAudio) {
      voiceAudio.preload = 'auto';
      /* Force a metadata load without playing */
      try { voiceAudio.load(); } catch(e) {}
    }
    const [anchorResponse,metricResponse]=await Promise.all([fetch('./assets/art/hand-anchors.json'),fetch('./assets/accessories/provenance.json')]);
    if(!anchorResponse.ok||!metricResponse.ok)throw new Error(`Accessory geometry failed to load: ${anchorResponse.status}/${metricResponse.status}`);
    [handAnchors,accessoryMetrics]=await Promise.all([anchorResponse.json(),metricResponse.json()]);
    renderTabs();renderNails();renderTray();renderHistory();
  }
  start().catch(error=>{console.error(error);renderTabs();renderNails();renderTray();renderHistory();});

  /* ══ SALON MUSIC ══
     Owner, 2026-09-29, verbatim: "nail salon -> pls add calm music bed (salon feel)".
     Same shape as the math-app menu bed and the coloring-app mode-menu bed: one
     generated instrumental loop, off by default, remembered per device, behind its own
     toggle, starting only on a real user gesture because a browser will not start audio
     before one -- and this app's very first screen IS the salon, so there is no separate
     "menu" moment to arm against; the first tap anywhere (including the toggle itself)
     is the gesture.

     LOW, UNDER THE TAP SOUND. `sound()` above peaks its WebAudio gain at .055 for a
     12ms blip; FULL here is a steady-state HTML5 <audio> volume, a different scale, but
     it is deliberately set low enough that a tap's chime is never masked by the bed --
     .16 rather than the worlds' .20, to leave room for narration
     and the bed should read as room tone, not a soundtrack.

     NO PLAYHEAD PERSISTENCE. Magic Math's hub/world pages park the bed's currentTime in
     localStorage because a child crosses page boundaries and a restarted intro would be
     audible. Nail Salon is one screen for the whole session -- nothing to hand off to --
     so that mechanism does not apply here. */
  var Music=(function(){
    var SRC='./assets/audio/menu-bed.m4a';
    var KEY='nsgold_music';
    var FULL=0.16;
    var RAMP_MS=420, STEP_MS=40;
    var el=null, ramp=0, armed=false;
    var pref=(function(){try{return localStorage.getItem(KEY)==='1';}catch(e){return false;}})();

    function fadeTo(v,thenPause){
      if(!el)return;
      if(ramp){clearInterval(ramp);ramp=0;}
      var from=el.volume, steps=Math.max(1,Math.round(RAMP_MS/STEP_MS)), i=0;
      ramp=setInterval(function(){
        i++;
        try{el.volume=Math.max(0,Math.min(1,from+(v-from)*(i/steps)));}catch(e){}
        if(i>=steps){
          clearInterval(ramp);ramp=0;
          if(thenPause&&el){try{el.pause();}catch(e){}}
        }
      },STEP_MS);
    }

    /* Arms the next real tap anywhere on the page. Needed when a returning child has
       music on from a previous visit: the page loads silent (autoplay is blocked) and
       this is what starts it on their very first touch, same as the worlds do. */
    function arm(){
      if(armed)return;
      armed=true;
      var go=function(){
        window.removeEventListener('pointerdown',go,true);
        armed=false;
        apply();
      };
      window.addEventListener('pointerdown',go,true);
    }

    function apply(){
      if(!pref){
        if(el&&!el.paused)fadeTo(0,true);
        return;
      }
      if(!el){
        try{el=new Audio(SRC);}catch(e){return;}
        el.loop=true; el.preload='none'; el.volume=0;
      }
      if(document.hidden)return;
      el.volume=0;
      var p;
      try{p=el.play();}catch(e){arm();return;}
      if(p&&p.then)p.then(function(){fadeTo(FULL,false);}).catch(arm);
      else fadeTo(FULL,false);
    }

    return{
      init:function(){apply();},
      enabled:function(){return pref;},
      /* The toggle's own click is the one user gesture on this page that is reliably
         allowed to start playback immediately. */
      setEnabled:function(v){pref=!!v;try{localStorage.setItem(KEY,pref?'1':'0');}catch(e){}apply();},
      /* iPadOS suspends nothing on its own when the tab is hidden, so a music bed left
         playing under a locked screen or a backgrounded Safari tab keeps sounding --
         pause explicitly and resume (silently, needing no new gesture, since play()
         already succeeded once) when the child comes back. */
      onHidden:function(){if(el&&!el.paused){try{el.pause();}catch(e){}}},
      onVisible:function(){if(pref&&el&&el.paused){var p;try{p=el.play();}catch(e){return;}if(p&&p.catch)p.catch(function(){});}}
    };
  })();

  (function(){
    var btn=document.querySelector('#musicToggle');
    if(!btn)return;
    function paint(){
      var on=Music.enabled();
      btn.classList.toggle('music-off',!on);
      btn.setAttribute('aria-label',on?'Salon music on':'Salon music off');
      var label=btn.querySelector('small');
      if(label)label.textContent=on?'Music':'Off';
    }
    btn.addEventListener('click',function(e){
      e.stopPropagation();
      stopVoice();
      Music.setEnabled(!Music.enabled());
      paint();
    });
    paint();
    Music.init();
    document.addEventListener('visibilitychange',function(){
      if(document.hidden)Music.onHidden();else Music.onVisible();
    });
  })();
})();
