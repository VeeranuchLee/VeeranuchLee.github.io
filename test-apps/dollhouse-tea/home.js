// Positions are centre percentages. Array order is paint order. A parent
// reference binds a pose to furniture without copying the guest into it.
(() => {
  const C = window.Character;
  const KEY = "dollhouse.home.v1";
  const copy = x => JSON.parse(JSON.stringify(x));
  const rooms = KIT.house;
  const item = (assetId, x, y, variant) => ({type:"asset", assetId, x, y, variant, on:false});
  const person = (characterId,x,y) => ({type:"character",characterId,x,y});
  const size = it => {
    const {w,h} = it.characterId ? C.BODY : C.byId[it.assetId];
    return [100*w/KIT.roomSize.w,100*h/KIT.roomSize.h];
  };
  function requireValid(ok) { if (!ok) throw Error("Unrecognised house"); }
  function validate(h) {
    requireValid(h.schema===1 && typeof h.night==="boolean" && rooms.some(r=>r.id===h.room));
    requireValid(Number.isSafeInteger(h.seq) && h.seq>0 && Array.isArray(h.characters));
    const ids = new Set(), placed = new Set(), pieces = new Set();
    for (const ch of h.characters) {
      requireValid(typeof ch.id==="string" && ch.id && !ids.has(ch.id) && ch.appearance);
      const a=ch.appearance;
      requireValid(C.BODY.variants.some(v=>v.name===a.body) && Array.isArray(a.accessories));
      for (const slot of ["outfit","shoes","hair","eyes","accessories"]) {
        for (const ref of slot==="accessories" ? a[slot] : a[slot] ? [a[slot]] : []) {
          requireValid(C.byId[ref.id]?.slot===(slot==="accessories"?"accessory":slot)
            && C.variantsOf(ref.id).some(v=>v.name===ref.variant));
        }
      }
      ids.add(ch.id);
    }
    requireValid(h.scenes && typeof h.scenes==="object" && !Array.isArray(h.scenes));
    for (const scene of Object.values(h.scenes)) {
      requireValid(Array.isArray(scene));
      const taken=new Set();
      for (const it of scene) {
        requireValid(Number.isSafeInteger(it.uid) && it.uid>0 && it.uid<h.seq && !pieces.has(it.uid));
        pieces.add(it.uid);
        requireValid([it.x,it.y].every(n=>Number.isFinite(n)&&n>=0&&n<=100));
        if (it.type==="character") {
          requireValid(ids.has(it.characterId) && !placed.has(it.characterId));
          placed.add(it.characterId);
        } else {
          const a=C.byId[it.assetId];
          requireValid(it.type==="asset" && a?.category && !it.characterId);
          requireValid(it.variant==null || a.variants.some(v=>v.name===it.variant));
          requireValid(!it.on || a.battery);
          requireValid(!it.fill || (it.assetId==="cup" && ["water","tea"].includes(it.fill)));
        }
        requireValid(it.on===undefined || typeof it.on==="boolean");
        if (it.parent!=null) {
          const host=scene.find(p=>p.uid===it.parent);
          const key=it.parent+"/"+it.slot;
          requireValid(!taken.has(key) && host && host!==it && !host.parent &&
            (it.characterId || it.assetId==="teddy") && slots(host,it).includes(it.slot));
          taken.add(key);
        }
      }
    }
    for (const r of rooms) requireValid(Object.hasOwn(h.scenes,r.id));
    return h;
  }
  function slots(host,it) {
    if (!it.characterId && it.assetId!=="teddy") return [];
    if (host.assetId==="booth") return ["left","right"];
    if (host.assetId==="bed") return ["pillow"];
    return host.characterId && it.assetId==="teddy" ? ["hand"] : [];
  }
  function populate(h) {
    for (const r of rooms) {
      if (Object.hasOwn(h.scenes,r.id)) continue;
      h.scenes[r.id]=(r.start||[]).map(([id,x,y,v])=>{
        let it;
        if (id==="doll") {
          const ch=C.blank();
          Object.assign(ch.appearance,v);
          h.characters.push(ch);
          it=person(ch.id,x,y);
        } else it=item(id,x,y,v);
        return {...it,uid:h.seq++};
      });
    }
    return validate(h);
  }
  function migrate(bed,dolls) {
    const h={schema:1,seq:1,room:rooms[0].id,night:false,characters:[],scenes:{}};
    if (dolls!==null) {
      const old=JSON.parse(dolls);
      requireValid(old.schema===1);
      h.characters=old.characters;
    }
    if (bed!==null) {
      const old=JSON.parse(bed);
      requireValid(old.schema===5 && ["bedroom-day","bedroom-night"].includes(old.environmentVariant));
      h.night=old.environmentVariant==="bedroom-night";
      h.seq=old.seq;
      h.scenes.bedroom=old.objects;
    }
    return populate(h);
  }
  // Prefer readable play even if another tab has changed the record.
  // Never write through a parse failure or a stale copy.
  function open() {
    let raw, state, locked=false, saved=false;
    try {
      raw=localStorage.getItem(KEY);
      if (raw!==null) {
        const data=JSON.parse(raw);
        requireValid(Array.isArray(data.scenes?.bedroom) && Array.isArray(data.scenes?.kitchen));
        state=populate(data);
      } else state=migrate(localStorage.getItem("dollhouse.pilot.bedroom"),localStorage.getItem("dollhouse.characters"));
    } catch {
      locked=true;
      try { state=migrate(localStorage.getItem("dollhouse.pilot.bedroom"),localStorage.getItem("dollhouse.characters")); }
      catch { state=migrate(null,null); }
    }
    const history=[];
    function save() {
      saved=false;
      if (locked) return;
      try {
        const next=JSON.stringify(validate(state));
        if (localStorage.getItem(KEY)!==raw) { locked=true; return; }
        localStorage.setItem(KEY,next);
        raw=next;
        saved=true;
      } catch { /* quota or private browsing */ }
    }
    save();
    return {
      get state(){return state;}, get saved(){return saved;},
      get canUndo(){return !!history.length;},
      change(fn) {
        const next=copy(state);
        fn(next,next.scenes[next.room]);
        validate(next);
        if (JSON.stringify(next)===JSON.stringify(state)) return;
        history.push(state);
        if(history.length>60) history.shift();
        state=next;
        save();
      },
      undo(){ if(history.length){state=history.pop();save();} }
    };
  }
  const guests=(scene,it)=>scene.filter(p=>p.parent===it.uid && p.parent!=null);
  const locate=(h,id)=>rooms.find(r=>h.scenes[r.id].some(p=>p.characterId===id));
  function targets(scene,it) {
    return scene.flatMap(host=>{
      if (host===it || host.parent || host.uid===it.uid ||
          (host.characterId && guests(scene,host).length)) return [];
      return slots(host,it).filter(slot=>!guests(scene,host).some(p=>p.slot===slot))
        .map(slot=>({host,slot,x:host.x+({left:-11.6,right:11.6,hand:-9,pillow:0})[slot],
          y:host.y+({left:-13,right:-13,hand:14,pillow:-7})[slot]}));
    });
  }
  function position(it,x,y,children=[]) {
    const [w,h]=size(it);
    const left=children.some(p=>p.slot==="hand") ? 15 : w/2;
    const top=it.assetId==="booth" && children.length ? 34 : h/2;
    it.x=Math.max(left,Math.min(100-w/2,x));
    it.y=Math.max(top,Math.min(100-h/2,y));
  }
  // Prefer clear floor. If it is full, minimise overlap before choosing
  // the position closest to the centre. Floor mats can go under anything.
  function land(scene,it,children=[]) {
    let best=Infinity;
    const [w,h]=size(it);
    const obstacles=scene.filter(p=>p!==it && !p.parent && p.assetId!=="rug")
      .map(p=>[p,...size(p)]);
    for(let y=86;y>=40;y-=4) for(let x=4;x<100;x+=3) {
      const pt={...it};
      position(pt,x,y,children);
      let score=Math.abs(pt.x-50)+Math.abs(pt.y+h/2-86);
      for (const [p,a,b] of obstacles) {
        const dx=(w+a)/2+1-Math.abs(p.x-pt.x);
        const dy=(h+b)/2+1-Math.abs(p.y-pt.y);
        if(dx>0 && dy>0) score+=100+dx*dy;
      }
      if(score<best){best=score;it.x=pt.x;it.y=pt.y;}
    }
  }
  function release(scene,p) {
    delete p.parent;
    delete p.slot;
    land(scene,p);
    scene.splice(scene.indexOf(p),1);
    scene.push(p);
  }
  // Resolve against the draft by uid, never mutate the snapshot used by Undo.
  function move(h,scene,piece,{to=h.room,away=false,target,point,fill}={}) {
    const it=piece.uid ? scene.find(p=>p.uid===piece.uid) : {...piece,uid:h.seq++};
    const children=guests(scene,it);
    if(away || target) for(const child of children) release(scene,child);
    if(piece.uid) scene.splice(scene.indexOf(it),1);
    if(away) return;
    delete it.parent;
    delete it.slot;
    const dest=h.scenes[to];
    if(target) {
      const host=scene.find(p=>p.uid===target.host.uid);
      it.parent=host.uid;
      it.slot=target.slot;
      position(host,host.x,host.y,[...guests(scene,host),it]);
      it.x=host.x;
      it.y=host.y;
    } else {
      if(point) position(it,point.x,point.y,children);
      else land(dest,it,children);
      for(const child of children) {
        scene.splice(scene.indexOf(child),1);
        dest.push(child);
      }
    }
    if(fill) it.fill=fill;
    h.room=to;
    if(it.assetId==="rug" && !piece.uid) dest.unshift(it);
    else dest.push(it);
  }
  window.Home={open,rooms,person,item,size,slots,validate,migrate,copy,
    guests,locate,targets,land,release,move};
})();
