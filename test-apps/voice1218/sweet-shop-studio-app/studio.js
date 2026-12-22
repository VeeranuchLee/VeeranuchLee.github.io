(function(root,factory){const api=factory();if(typeof module==="object"&&module.exports)module.exports=api;else{root.SweetShopStudio=api;api.mount();}})(typeof globalThis!=="undefined"?globalThis:this,function(){
  "use strict";
  const WIDTH=900,HEIGHT=600,VERSION=1,SAVE_KEY="sweet-shop-studio-v1";
  const PALETTE=["#f05d8b","#ff9e72","#ffd66e","#8fd3a7","#76bde9","#b991df","#84543e","#fff0d6"];
  const DESIGNS=[
    {id:"cupcake",title:"Celebration Cupcake",parts:50},
    {id:"layered-birthday-cake",title:"Layered Birthday Cake",parts:60},
    {id:"macaron-tower",title:"Macaron Tower",parts:40},
    {id:"donut-box",title:"Donut Box",parts:60},
    {id:"ice-cream-sundae",title:"Ice-cream Sundae",parts:60},
  ].map((item)=>({...item,line:`art/raster/${item.id}-line.png`,regions:`art/raster/${item.id}-regions.png`,real:`art/made-real/${item.id}.webp`}));
  const $=(selector)=>document.querySelector(selector),$$=(selector)=>[...document.querySelectorAll(selector)];
  const blankDoc=(designId)=>({version:VERSION,id:`sweet-${Date.now()}-${Math.random().toString(16).slice(2)}`,designId,fills:{},madeReal:false,updatedAt:new Date().toISOString()});
  const validDoc=(doc)=>!!(doc&&doc.version===VERSION&&DESIGNS.some((item)=>item.id===doc.designId)&&doc.fills&&typeof doc.fills==="object");
  function loadDocs(storage){try{const docs=JSON.parse(storage.getItem(SAVE_KEY)||"[]");return Array.isArray(docs)?docs.filter(validDoc):[];}catch{return[];}}
  function saveDoc(storage,doc){const docs=loadDocs(storage),at=docs.findIndex((item)=>item.id===doc.id);doc.updatedAt=new Date().toISOString();at<0?docs.unshift(doc):docs.splice(at,1,doc);storage.setItem(SAVE_KEY,JSON.stringify(docs.slice(0,24)));return docs;}
  const rgbId=(data,offset)=>(data[offset]<<16)|(data[offset+1]<<8)|data[offset+2];
  function decodeRegionMap(data){const labels=new Uint32Array(data.length/4);for(let i=0;i<labels.length;i++)labels[i]=rgbId(data,i*4);return labels;}
  function buildPixels(labels){const counts=new Map();for(const id of labels)if(id)counts.set(id,(counts.get(id)||0)+1);const pixels=new Map(),fill=new Map();for(const [id,count] of counts){pixels.set(id,new Int32Array(count));fill.set(id,0);}for(let i=0;i<labels.length;i++){const id=labels[i];if(!id)continue;const at=fill.get(id);pixels.get(id)[at]=i;fill.set(id,at+1);}return pixels;}
  function nearestRegion(labels,x,y,radius,width=WIDTH,height=HEIGHT){x=Math.max(0,Math.min(width-1,Math.round(x)));y=Math.max(0,Math.min(height-1,Math.round(y)));const exact=labels[y*width+x];if(exact)return exact;let best=0,bestDistance=Infinity,limit=Math.ceil(radius);for(let dy=-limit;dy<=limit;dy++)for(let dx=-limit;dx<=limit;dx++){const distance=dx*dx+dy*dy;if(distance>radius*radius||distance>=bestDistance)continue;const px=x+dx,py=y+dy;if(px<0||py<0||px>=width||py>=height)continue;const id=labels[py*width+px];if(id){best=id;bestDistance=distance;}}return best;}
  const parseHex=(hex)=>String(hex).match(/[a-f\d]{2}/gi).slice(0,3).map((part)=>parseInt(part,16));
  function paintFills(output,pixels,fills,alpha=255){for(const [key,colour] of Object.entries(fills)){const rgb=parseHex(colour);for(const index of pixels.get(+key)||[]){const o=index*4;output[o]=rgb[0];output[o+1]=rgb[1];output[o+2]=rgb[2];output[o+3]=alpha;}}return output;}
  function mount(){
    const canvases=["flatCanvas","realCanvas","lineCanvas"].map((id)=>$("#"+id)),[flatCanvas,realCanvas,lineCanvas]=canvases;
    const flat=flatCanvas.getContext("2d",{willReadFrequently:true}),real=realCanvas.getContext("2d"),line=lineCanvas.getContext("2d");
    let doc=null,design=null,labels=null,pixels=new Map(),realImage=null,colour=PALETTE[0],eraser=false,history=[],future=[],audio=null,voiceEl=null,voiceReady=false,voiceToken=0,galleryCue=false,reduced=matchMedia("(prefers-reduced-motion: reduce)").matches;
    const loadImage=(src)=>new Promise((resolve,reject)=>{const image=new Image();image.onload=()=>resolve(image);image.onerror=reject;image.src=src;});
    function sound(kind="tap"){try{audio=audio||new(window.AudioContext||window.webkitAudioContext)();const now=audio.currentTime,gain=audio.createGain(),osc=audio.createOscillator();osc.type=kind==="reveal"?"sine":"triangle";osc.frequency.setValueAtTime(kind==="reveal"?523:420,now);if(kind==="reveal")osc.frequency.exponentialRampToValueAtTime(1046,now+.42);gain.gain.setValueAtTime(.045,now);gain.gain.exponentialRampToValueAtTime(.001,now+(kind==="reveal"?.48:.12));osc.connect(gain).connect(audio.destination);osc.start(now);osc.stop(now+(kind==="reveal"?.5:.13));}catch{}}
    /* Pre-rendered lines (narration/just-in-case-1218.json). One element, blessed on the
       first tap, so a line that starts after the pictures load still plays on iPad.
       A new line stops the one before it. This app has no mute; the voice follows the tap tones. */
    const CLIP="assets/voice/v1218/";
    const SILENT_WAV="data:audio/wav;base64,UklGRiQAAABXQVZFZm10IBAAAAABAAEAQB8AAEAfAAABAAgAZGF0YQAAAAA=";
    const SAY={
      tada:"ta-da-your-design-is-ready-for-the-sweet-9fc78d",
      keep:"keep-colouring-every-part-is-still-edita-7ed949",
      closed:"tap-a-closed-part-to-colour-it-95d711",
      background:"that-is-the-background-tap-inside-a-draw-1439cc",
      blank:"that-part-is-blank-again-c67f67",
      lovely:"lovely-choose-another-colour-or-fill-ano-f20119",
      eraser:"tap-a-coloured-part-to-make-it-blank-f5ee89",
      title:"sweet-shop-studio-d7420a",
      choose:"choose-something-delicious-6ed808",
      how:"colour-every-part-then-tap-make-it-real-f8db6d",
      bakes:"my-bakes-61ea6f",
      empty:"your-saved-designs-will-appear-here-7d1ac2",
      sweet:"your-sweet-design-5a80df",
      yours:"your-colour-7cf27b",
      magic:"bakery-magic-6adb9d",
      colours:"your-colours-stay-yours-the-light-textur-fe1132",
    };
    const MESSAGE_SAY={
      "Ta-da! Your design is ready for the sweet-shop window.":SAY.tada,
      "Keep colouring — every part is still editable.":SAY.keep,
      "Tap a closed part to colour it.":SAY.closed,
      "That is the background — tap inside a drawn part.":SAY.background,
      "That part is blank again.":SAY.blank,
      "Lovely — choose another colour or fill another part.":SAY.lovely,
      "Tap a coloured part to make it blank.":SAY.eraser,
    };
    function voiceElement(){if(!voiceEl){voiceEl=new Audio();voiceEl.preload="none";voiceEl.setAttribute("playsinline","");voiceEl.setAttribute("webkit-playsinline","");voiceEl.addEventListener("error",()=>{});}return voiceEl;}
    function voiceStop(){if(!voiceEl)return;try{voiceEl.pause();}catch(e){}}
    function speak(id){if(!id)return;voiceToken+=1;try{const el=voiceElement(),url=CLIP+id+".m4a";el.pause();el.muted=false;if(el.getAttribute("data-clip")!==id){el.setAttribute("data-clip",id);el.src=url;}else{try{el.currentTime=0;}catch(e){}}const pending=el.play();if(pending&&pending.catch)pending.catch(()=>{});}catch(e){}}
    function blessVoice(){if(voiceReady)return;voiceReady=true;const el=voiceElement(),token=voiceToken;if(!el.getAttribute("src"))el.src=SILENT_WAV;el.muted=true;let pending;try{pending=el.play();}catch(e){el.muted=false;return;}const finish=()=>{if(token!==voiceToken)return;el.muted=false;try{el.pause();}catch(e){}};if(pending&&pending.then)pending.then(finish,finish);else finish();}
    function tell(text){const el=$("#message");el.textContent=text;const id=MESSAGE_SAY[text];if(id)speak(id);else voiceStop();}
    function speakHow(){galleryCue=false;speak(SAY.how);}
    function show(id){voiceStop();$$('.screen').forEach((screen)=>screen.classList.toggle('active',screen.id===id));$("#backHub").hidden=id==="editor";$("#backStep").hidden=id!=="editor";galleryCue=id==="gallery";}
    function snapshot(){history.push(JSON.stringify(doc));if(history.length>30)history.shift();future=[];updateHistory();}
    function updateHistory(){$("#undo").disabled=!history.length;$("#redo").disabled=!future.length;}
    function renderFlat(){const image=flat.createImageData(WIDTH,HEIGHT);paintFills(image.data,pixels,doc.fills);flat.putImageData(image,0,0);}
    function renderReal(){real.clearRect(0,0,WIDTH,HEIGHT);if(!realImage)return;real.drawImage(realImage,0,0,WIDTH,HEIGHT);if(Object.keys(doc.fills).length){const tint=document.createElement("canvas");tint.width=WIDTH;tint.height=HEIGHT;const tc=tint.getContext("2d"),image=tc.createImageData(WIDTH,HEIGHT);paintFills(image.data,pixels,doc.fills,205);tc.putImageData(image,0,0);real.save();real.globalCompositeOperation="multiply";real.globalAlpha=.72;real.drawImage(tint,0,0);real.restore();real.save();real.globalCompositeOperation="screen";real.globalAlpha=.15;real.drawImage(tint,0,0);real.restore();}}
    function setMadeReal(value,announce=true){doc.madeReal=!!value;realCanvas.hidden=!doc.madeReal;lineCanvas.style.opacity=doc.madeReal?"0":"1";flatCanvas.style.opacity=doc.madeReal?"0":"1";$("#paper").classList.toggle("real",doc.madeReal);$("#makeReal").hidden=doc.madeReal;$("#keepColouring").hidden=!doc.madeReal;$("#makeReal").setAttribute("aria-pressed",String(doc.madeReal));if(doc.madeReal){renderReal();if(announce){sound("reveal");const stack=$("#canvasStack");stack.classList.remove("revealing");if(!reduced){void stack.offsetWidth;stack.classList.add("revealing");}tell("Ta-da! Your design is ready for the sweet-shop window.");}}else if(announce)tell("Keep colouring — every part is still editable.");}
    async function open(nextDoc){doc=JSON.parse(JSON.stringify(nextDoc));design=DESIGNS.find((item)=>item.id===doc.designId);history=[];future=[];updateHistory();$("#designTitle").textContent=design.title;$("#partCount").textContent=`${design.parts} parts to colour`;show("editor");tell("Loading the design…");const [lineImage,regionImage,polished]=await Promise.all([loadImage(design.line),loadImage(design.regions),loadImage(design.real)]);line.clearRect(0,0,WIDTH,HEIGHT);line.drawImage(lineImage,0,0,WIDTH,HEIGHT);const scratch=document.createElement("canvas");scratch.width=WIDTH;scratch.height=HEIGHT;const sc=scratch.getContext("2d",{willReadFrequently:true});sc.drawImage(regionImage,0,0);labels=decodeRegionMap(sc.getImageData(0,0,WIDTH,HEIGHT).data);pixels=buildPixels(labels);realImage=polished;renderFlat();renderReal();setMadeReal(doc.madeReal,false);tell(doc.madeReal?"Your polished design is ready.":"Tap a closed part to colour it.");}
    function card(item,savedDoc){const button=document.createElement("button");button.type="button";button.className="design-card";const image=document.createElement("img");image.src=item.line;image.alt=`${item.title} blank line art`;const title=document.createElement("b");title.textContent=item.title;const detail=document.createElement("small");detail.textContent=savedDoc?`Saved ${new Date(savedDoc.updatedAt).toLocaleDateString()}`:`${item.parts} parts to colour`;button.append(image,title,detail);button.onclick=()=>open(savedDoc||blankDoc(item.id));return button;}
    function gallery(){const grid=$("#designGrid");grid.replaceChildren();DESIGNS.forEach((item)=>grid.append(card(item)));}
    function saved(){const docs=loadDocs(SafeStorage.local),grid=$("#savedGrid");grid.replaceChildren();$("#savedEmpty").hidden=!!docs.length;docs.forEach((item)=>grid.append(card(DESIGNS.find((designItem)=>designItem.id===item.designId),item)));$("#saveCount").textContent=docs.length;}
    PALETTE.forEach((paint,index)=>{const button=document.createElement("button");button.type="button";button.className="swatch"+(index===0?" selected":"");button.style.setProperty("--colour",paint);button.setAttribute("aria-label",`Colour ${index+1}`);button.onclick=()=>{colour=paint;eraser=false;$$('.swatch').forEach((candidate)=>candidate.classList.toggle('selected',candidate===button));$("#eraser").classList.remove("active");sound();};$("#palette").append(button);});
    lineCanvas.addEventListener("pointerdown",(event)=>{event.preventDefault();if(!labels||doc.madeReal)return;const rect=lineCanvas.getBoundingClientRect(),x=(event.clientX-rect.left)*WIDTH/rect.width,y=(event.clientY-rect.top)*HEIGHT/rect.height,id=nearestRegion(labels,x,y,24*WIDTH/rect.width);if(!id){tell("That is the background — tap inside a drawn part.");return;}snapshot();if(eraser)delete doc.fills[id];else doc.fills[id]=colour;renderFlat();sound();tell(eraser?"That part is blank again.":"Lovely — choose another colour or fill another part.");});
    $("#customColor").oninput=(event)=>{colour=event.target.value;eraser=false;$$('.swatch').forEach((item)=>item.classList.remove('selected'));$("#eraser").classList.remove("active");};
    $("#eraser").onclick=()=>{eraser=true;$("#eraser").classList.add("active");$$('.swatch').forEach((item)=>item.classList.remove('selected'));tell("Tap a coloured part to make it blank.");};
    $("#undo").onclick=()=>{if(!history.length)return;future.push(JSON.stringify(doc));doc=JSON.parse(history.pop());renderFlat();renderReal();setMadeReal(doc.madeReal,false);updateHistory();};
    $("#redo").onclick=()=>{if(!future.length)return;history.push(JSON.stringify(doc));doc=JSON.parse(future.pop());renderFlat();renderReal();setMadeReal(doc.madeReal,false);updateHistory();};
    $("#makeReal").onclick=()=>{snapshot();setMadeReal(true);};$("#keepColouring").onclick=()=>{snapshot();setMadeReal(false);};
    $("#save").onclick=()=>{saveDoc(SafeStorage.local,doc);saved();sound();tell("Saved — open My bakes whenever you want to continue.");};
    $("#backStep").onclick=()=>{gallery();show("gallery");speakHow();};
    $("#myBakes").onclick=()=>{saved();show("saved");speak($("#savedEmpty").hidden?SAY.bakes:SAY.empty);};
    const tapSpeak=(selector,id)=>{const el=$(selector);if(el)el.addEventListener("click",()=>speak(id));};
    tapSpeak(".brand",SAY.title);
    tapSpeak("#gallery h2",SAY.choose);
    const howLine=$("#gallery .intro p");if(howLine)howLine.addEventListener("click",()=>speakHow());
    tapSpeak("#saved h2",SAY.bakes);
    tapSpeak("#savedEmpty",SAY.empty);
    tapSpeak(".editor-heading small",SAY.sweet);
    tapSpeak(".reveal-panel h3",SAY.magic);
    tapSpeak(".reveal-panel p",SAY.colours);
    tapSpeak(".custom-colour",SAY.yours);
    const onGesture=(event)=>{blessVoice();if(!galleryCue||!$("#gallery").classList.contains("active"))return;const target=event.target,hit=(selector)=>target&&target.closest&&target.closest(selector);if(hit(".brand")||hit("#gallery h2")||hit("#gallery .intro p"))return;if(hit("#myBakes")||hit(".design-card")||hit("a")||hit("button")){galleryCue=false;return;}speakHow();};
    document.addEventListener("pointerdown",onGesture,{capture:true,passive:true});
    document.addEventListener("touchend",onGesture,{capture:true,passive:true});
    document.addEventListener("visibilitychange",()=>{if(document.hidden)voiceStop();});
    gallery();saved();show("gallery");
  }
  return{WIDTH,HEIGHT,VERSION,SAVE_KEY,PALETTE,DESIGNS,blankDoc,validDoc,loadDocs,saveDoc,decodeRegionMap,buildPixels,nearestRegion,paintFills,mount};
});
