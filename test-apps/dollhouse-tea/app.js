(() => {
const byId=window.Character.byId;
function behaviourLayers(it, el) {
  const a = byId[it.assetId];
  const b = a && a.battery;
  if (!b) return;
  if (b.behaviour === "spin") {
    const head = document.createElement("div");
    head.className = "spin-head";
    const [px, py] = b.pivot;
    head.style.clipPath = `circle(${b.radius}% at ${px}% ${py}%)`;
    head.style.transformOrigin = `${px}% ${py}%`;
    const img = document.createElement("img");
    img.src = a.variants[0].src;
    img.alt = "";
    head.appendChild(img);
    el.appendChild(head);
  } else {
    const halo = document.createElement("div");
    halo.className = "glow-halo";
    const [gx, gy] = b.at;
    halo.style.background =
      `radial-gradient(circle at ${gx}% ${gy}%, ${b.colour} 0%, ${b.colour}00 62%)`;
    el.appendChild(halo);
  }
  if (a.screen) {
    const off = document.createElement("div");
    off.className = "screen-off";
    const [l, t, w, h] = a.screen.rect;
    off.style.left = l + "%"; off.style.top = t + "%";
    off.style.width = w + "%"; off.style.height = h + "%";
    off.style.borderRadius = a.screen.radius + "%";
    el.appendChild(off);
  }
}

const SUN = '<svg viewBox="0 0 24 24" aria-hidden="true"><circle cx="12" cy="12" r="4.6"/>' +
  '<g stroke="currentColor" stroke-width="2" stroke-linecap="round">' +
  '<path d="M12 1.6v2.6M12 19.8v2.6M1.6 12h2.6M19.8 12h2.6' +
  'M4.7 4.7 6.5 6.5M17.5 17.5l1.8 1.8M19.3 4.7 17.5 6.5M6.5 17.5 4.7 19.3"/></g></svg>';
const MOON = '<svg viewBox="0 0 24 24" aria-hidden="true">' +
  '<path d="M20.4 14.6A8.6 8.6 0 0 1 9.4 3.6a8.6 8.6 0 1 0 11 11z"/>' +
  '<circle cx="17.6" cy="5.4" r="1.5"/><circle cx="20.6" cy="9" r="1"/></svg>';

const C=window.Character, H=window.Home, home=H.open();
const $=id=>document.getElementById(id);
const stage=$("stage"), tray=$("tray"), tabs=$("trayTabs"), cupboard=$("cupboard");
const state=()=>home.state, scene=()=>state().scenes[state().room];
const character=id=>state().characters.find(c=>c.id===id);
const family=p=>C.byId[p.assetId];
const room=()=>H.rooms.find(r=>r.id===state().room);
const art=r=>state().night && r.night ? r.night : r.day;
const pct=n=>n+"%";
let selection=null, category="toys", page=0, drag=null;
function node(cls,tag="div"){
  const el=document.createElement(tag);
  el.className=cls;
  return el;
}
function picture(src,cls=""){
  const img=node(cls,"img");
  img.src=src;
  img.alt="";
  return img;
}
function button(cls,label,action){
  const b=node(cls,"button");
  b.setAttribute("aria-label",label);
  b.onclick=action;
  return b;
}
function box(el,x,y,w,h){
  Object.assign(el.style,{left:pct(x),top:pct(y),width:pct(w),height:pct(h)});
  return el;
}
function label(it){return it.characterId?"Doll":family(it).label;}
function sprite(it){
  return it.characterId ? C.element(character(it.characterId)) : picture(C.srcOf(it.assetId,it.variant));
}
function sticker(it,mini=false,list=[]){
  const el=node("sticker "+(it.assetId||"girl")+(it.on?" on":""));
  if(!mini){
    el.dataset.uid=it.uid;
    el.setAttribute("role","button");
    el.tabIndex=0;
    el.setAttribute("aria-label",label(it));
  }
  const [w,h]=H.size(it);
  box(el,it.x,it.y,w,h);
  el.append(sprite(it));
  const a=family(it);
  if(a?.battery) behaviourLayers(it,el);
  if(it.fill) el.append(node("liquid "+it.fill));
  for(const child of H.guests(list,it)){
    const guest=sticker(child,mini);
    guest.classList.add(child.slot);
    if(child.slot==="pillow"){
      box(guest,50,24,49,48);
      if(child.characterId) guest.replaceChildren(picture(KIT.art[character(child.characterId).appearance.body==="friend"?"friend-sleep":"sleep"]));
      else box(guest,50,28,45,58);
    } else if(child.slot==="hand"){
      guest.replaceChildren(picture(KIT.art.carry));
      box(guest,15,80,54,37.35);
    } else {
      const x=child.slot==="left"?26:74;
      if(child.characterId) box(guest,x,42,43,97.15);
      else box(guest,x,39,31,44.45);
    }
    el.append(guest);
  }
  if(it.assetId==="booth") el.append(picture(KIT.art.table,"table"));
  if(it.assetId==="bed" && el.children.length>1) el.append(picture(C.srcOf("bed",it.variant),"quilt"));
  return el;
}
function paint(el,r,mini){
  el.replaceChildren(picture(art(r),"painting"));
  el.classList.toggle("night",state().night);
  el.classList.toggle("shade",state().night && !r.night);
  if(!mini && r.tap){
    const tap=button("tap","Water",()=>splash(tap,"water"));
    const patch=picture(art(r),"brass");
    tap.append(patch);
    el.append(box(tap,r.tap[0]-3,r.tap[1],12,15));
  }
  const list=state().scenes[r.id];
  for(const p of list) if(!p.parent) el.append(sticker(p,mini,list));
}
function splash(el,sound){
  effect(sound);
  el.classList.remove("playing");
  void el.offsetWidth;
  el.classList.add("playing");
  clearTimeout(el.timer);
  el.timer=setTimeout(()=>el.classList.remove("playing"),1000);
}
function draw(){
  const changed=stage.dataset.room!==state().room;
  stage.dataset.room=state().room;
  paint(stage,room(),false);
  if(changed && !matchMedia("(prefers-reduced-motion: reduce)").matches)
    stage.animate?.([{opacity:.55},{opacity:1}],180);
  $("rooms").replaceChildren(...H.rooms.map(r=>{
    const b=button("mini",r.label,()=>visit(r.id));
    b.dataset.room=r.id;
    b.setAttribute("aria-pressed",String(state().room===r.id));
    paint(b,r,true);
    return b;
  }));
  $("undo").disabled=!home.canUndo;
  $("atmos").innerHTML=state().night ? MOON : SUN;
  $("unsaved").hidden=home.saved;
  shelf();
}
function resetShelf(){ selection=null;page=0; }
function visit(id){
  resetShelf();
  effect("wood");
  home.change(h=>h.room=id);
  draw();
}
function move(it,opts={}){
  resetShelf();
  home.change((h,s)=>H.move(h,s,it,opts));
  effect(opts.target?"cloth":opts.fill?"glug":"wood");
  if(!it.uid && it.assetId==="side-table") speak("Side table");
  draw();
}
function tapPiece(it){
  resetShelf();
  if(it.parent){
    home.change((h,s)=>H.release(s,s.find(p=>p.uid===it.uid)));
    effect("cloth");
  } else if(it.assetId==="kettle"){
    splash(stage.querySelector('[data-uid="'+it.uid+'"]'),"tea");
    shelf();
    return;
  } else if(it.assetId==="cup" && it.fill){
    home.change((h,s)=>delete s.find(p=>p.uid===it.uid).fill);
    effect("glug");
  } else {
    if(family(it)?.battery){
      home.change((h,s)=>s.find(p=>p.uid===it.uid).on=!it.on);
      effect("switch");
    } else effect();
    if(it.characterId || it.assetId==="teddy" || family(it)?.variants.length>1) selection=it.uid;
  }
  draw();
}
function wardrobe(id){
  if(!id) speak("Make a doll");
  $("house").hidden=true;
  $("maker").hidden=false;
  $("makerTools").insertBefore($("sound"),$("done"));
  dress($("maker"),character(id),ch=>{
    if(ch) home.change((h,s)=>{
      if(id) h.characters[h.characters.findIndex(c=>c.id===id)]=ch;
      else {
        h.characters.push(ch);
        H.move(h,s,H.person(ch.id));
      }
    });
    $("maker").hidden=true;
    $("house").hidden=false;
    $("tools").append($("sound"));
    resetShelf();
    draw();
  });
}

const categories=[
  ["dolls","Dolls","doll-girl"],["furniture","Furniture","bed"],
  ["toys","Toys","teddy"],["decor","Decor","picture-tulip"]
];
function tile(name,visual,action,piece){
  const b=button("chip",name,action);
  b.append(visual);
  if(piece) b.piece=piece;
  return b;
}
function options(it){
  const out=[];
  if(it.characterId){
    const outfit=character(it.characterId).appearance.outfit;
    out.push(tile("Dress",picture(C.srcOf(outfit?.id||"floral-dress",outfit?.variant)),()=>wardrobe(it.characterId)));
  }
  if(family(it)?.variants.length>1){
    for(const v of family(it).variants){
      const b=tile(v.name,picture(v.src),()=>{
        home.change((h,s)=>s.find(p=>p.uid===it.uid).variant=v.name);
        effect();
        draw();
      });
      b.setAttribute("aria-pressed",String((it.variant||family(it).variants[0].name)===v.name));
      out.push(b);
    }
    return out;
  }
  for(const t of H.targets(scene(),it)){
    const pic=sprite(t.host);
    const b=tile(label(t.host)+" "+t.slot,pic,()=>move(it,{target:t}));
    if(["left","right"].includes(t.slot)) b.classList.add("seat-"+t.slot);
    out.push(b);
  }
  for(const r of H.rooms) if(r!==room())
    out.push(tile(r.label,picture(art(r)),()=>move(it,{to:r.id})));
  return out;
}
function catalogue(){
  if(category==="dolls"){
    const plus=node("plus","span");
    plus.textContent="+";
    return [tile("Make a doll",plus,()=>wardrobe()),...state().characters.map(ch=>{
      const found=H.locate(state(),ch.id);
      const it=H.person(ch.id);
      return tile("Doll",sprite(it),()=>{
        if(!found) return move(it);
        visit(found.id);
        const p=scene().find(o=>o.characterId===ch.id);
        selection=p.uid;
        shelf();
        const el=stage.querySelector('[data-uid="'+(p.parent||p.uid)+'"]');
        el.classList.add("found");
        setTimeout(()=>el.classList.remove("found"),750);
      },found?null:it);
    })];
  }
  return KIT.stickers.filter(a=>a.category===category).map(a=>{
    const it=H.item(a.id);
    const b=tile(a.label,sprite(it),()=>move(it),it);
    if(a.id==="booth") b.append(picture(KIT.art.table,"front"));
    return b;
  });
}
function shelf(){
  tabs.replaceChildren();
  for(const [id,name,asset] of categories){
    const b=button("tab",name,()=>{
      category=id;
      resetShelf();
      effect();
      shelf();
    });
    b.setAttribute("aria-pressed",String(!selection && category===id));
    /* The Dolls tab shows someone dressed: the first doll who lives here. */
    const face=id==="dolls" && state().characters[0];
    b.append(face?sprite(H.person(face.id)):picture(C.srcOf(asset)),name);
    tabs.append(b);
  }
  const it=scene().find(p=>p.uid===selection);
  const items=it?options(it):catalogue();
  const side=matchMedia("(orientation: landscape)").matches;
  const columns=side ? 2 : Math.max(1,Math.min(6,Math.floor((cupboard.clientWidth-140)/88)));
  const rows=Math.max(1,Math.floor((cupboard.clientHeight-(side?240:82))/88));
  const count=columns*rows;
  tray.style.setProperty("--columns",Math.min(columns,items.length));
  page=Math.min(page,Math.ceil(items.length/count)-1);
  page=Math.max(0,page);
  tray.replaceChildren(...items.slice(page*count,(page+1)*count));
  $("prev").hidden=$("next").hidden=items.length<=count;
  $("prev").disabled=!page;
  $("next").disabled=(page+1)*count>=items.length;
}
function point(e){
  const r=stage.getBoundingClientRect();
  const x=(e.clientX-r.left)*100/r.width,y=(e.clientY-r.top)*100/r.height;
  return {x,y,inside:x>=0 && x<=100 && y>=0 && y<=100};
}
function match(piece,pt){
  const distance=(x,y)=>Math.hypot(x-pt.x,(y-pt.y)*.75);
  if(piece.assetId==="cup"){
    if(room().tap && distance(...room().tap)<10) return {fill:"water"};
    if(scene().some(p=>p.assetId==="kettle" && distance(p.x-5,p.y)<9)) return {fill:"tea"};
  }
  const targets=H.targets(scene(),piece);
  const dist=t=>distance(t.x,t.y);
  const target=targets.sort((a,b)=>dist(a)-dist(b)).find(t=>
    dist(t)<11 || (t.slot==="hand" && distance(t.host.x,t.host.y)<11));
  return {target};
}
function cancel(){
  if(!drag) return;
  drag.el.classList.remove("lift","moving");
  drag.fly?.remove();
  drag.preview?.remove();
  $("store").hidden=true;
  drag=null;
}
function down(e){
  if(drag || !e.isPrimary){cancel();return;}
  if(e.button!==0) return;
  const el=e.target.closest(".sticker,.chip");
  const it=el?.piece || scene().find(p=>p.uid===Number(el?.dataset.uid));
  if(!it) return;
  const pt=point(e);
  drag={el,it,id:e.pointerId,x:e.clientX,y:e.clientY,
    dx:it.uid&&!it.parent?it.x-pt.x:0,dy:it.uid&&!it.parent?it.y-pt.y:0};
  el.classList.add("lift");
  el.setPointerCapture?.(e.pointerId);
}
function glide(e){
  const d=drag;
  if(!d || d.id!==e.pointerId) return;
  if(!d.fly){
    if(Math.hypot(d.x-e.clientX,d.y-e.clientY)<10) return;
    const r=stage.getBoundingClientRect(), [w,h]=H.size(d.it);
    d.fly=sticker(d.it,true,scene());
    d.fly.classList.add("fly");
    d.fly.style.width=w*r.width/100+"px";
    d.fly.style.height=h*r.height/100+"px";
    document.body.append(d.fly);
    d.el.classList.add("moving");
    $("store").hidden=!d.it.uid;
  }
  const r=stage.getBoundingClientRect(), pt=point(e);
  d.fly.style.left=e.clientX+d.dx*r.width/100+"px";
  d.fly.style.top=e.clientY+d.dy*r.height/100+"px";
  const t=pt.inside && match(d.it,pt).target;
  const key=t ? t.host.uid+"/"+t.slot : undefined;
  if(d.preview?.key!==key){
    d.preview?.remove();
    d.preview=null;
    if(t){
      const ghost={...d.it,parent:t.host.uid,slot:t.slot};
      d.preview=sticker(t.host,true,[ghost]);
      d.preview.key=key;
      d.preview.classList.add("preview");
      stage.append(d.preview);
    }
  }
}
// Pointer-up owns draggable taps. Ignore the following synthetic click,
// including the one the shared double-tap guard delivers on touchend.
let suppress=false;
window.addEventListener("pointerdown",e=>{
  suppress=false;
  if(drag || !e.isPrimary){cancel();suppress=true;return;}
  if(stage.contains(e.target)||tray.contains(e.target)) down(e);
},true);
window.addEventListener("click",e=>{
  if(suppress){e.preventDefault();e.stopImmediatePropagation();suppress=false;}
},true);
window.addEventListener("pointermove",glide);
window.addEventListener("pointerup",e=>{
  if(!drag || drag.id!==e.pointerId) return;
  glide(e);
  const {it,fly,el,dx,dy}=drag;
  const hit=document.elementFromPoint(e.clientX,e.clientY);
  const away=it.uid && $("store").contains(hit);
  const to=hit?.closest(".mini")?.dataset.room;
  const pt=point(e);
  cancel();
  suppress=true;
  if(!fly){
    if(it.uid) tapPiece(it);
    else el.onclick();
  } else if(away) move(it,{away:true});
  else if(to && to!==state().room) move(it,{to});
  else if(pt.inside) move(it,{point:{x:pt.x+dx,y:pt.y+dy},...match(it,pt)});
});
for(const name of ["pointercancel","blur","resize"]) window.addEventListener(name,cancel);
window.addEventListener("keydown",e=>{
  suppress=false;
  if(e.target.dataset.uid && ["Enter"," "].includes(e.key)){
    e.preventDefault();
    tapPiece(scene().find(p=>p.uid===Number(e.target.dataset.uid)));
  }
});
stage.onclick=e=>{
  const id=e.target.closest(".sticker")?.dataset.uid;
  if(id) tapPiece(scene().find(p=>p.uid===Number(id)));
  else if(e.target===stage){resetShelf();shelf();}
};
$("atmos").onclick=()=>{
  home.change(h=>h.night=!h.night);
  draw();
  speak(state().night?"Now it is night time":"Now it is day time");
};
$("undo").innerHTML=KIT.icons.undo;
$("undo").onclick=()=>{resetShelf();home.undo();effect("wood");draw();};
for(const [id,icon,delta] of [["prev","back",-1],["next","forward",1]]){
  $(id).innerHTML=KIT.icons[icon];
  $(id).onclick=()=>{page+=delta;effect();shelf();};
}
if(location.pathname.includes("/test-apps/")){
  $("back").href="../";
  $("back").ariaLabel="Back to Test Apps";
}
window.addEventListener("resize",shelf);
window.addEventListener("pageshow",e=>{if(e.persisted && home.saved) location.reload();});
window.DOLLHOUSE={get state(){return state();},get scene(){return scene();}};
draw();
})();
