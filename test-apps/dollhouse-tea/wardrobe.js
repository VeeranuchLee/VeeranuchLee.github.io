/* The same fitting room opens inside the house (including when storage is
   unavailable) and at the standalone Make a doll address. */
window.dress = function(root, original, finish) {
  const C=window.Character, ch=original ? Home.copy(original) : C.blank();
  const a=ch.appearance;
  const preview=root.querySelector("#dollStage"), options=root.querySelector("#options");
  const done=root.querySelector("#done"), back=root.querySelector(".cg-back");
  done.onclick=()=>finish(ch);
  back.onclick=e=>{ e.preventDefault(); finish(null); };
  root.querySelector("#makerTitle").onclick=()=>speak("Make a doll");

  function row(name) {
    const group=document.createElement("div");
    group.className="choices "+name;
    group.setAttribute("role","group");
    group.setAttribute("aria-label",name);
    options.append(group);
    return group;
  }
  function tile(group,id,v,selected,action,word) {
    const b=document.createElement("button");
    b.type="button";
    b.ariaLabel=id==="doll-girl" ? (v==="friend"?"Friend":"Girl") : v+" "+C.byId[id].label;
    b.setAttribute("aria-pressed",String(selected));
    const img=new Image();
    img.alt="";
    img.src=C.srcOf(id,v);
    b.append(img);
    b.onclick=()=>{
      action();
      effect("tick");
      if(word) speak(word);
      draw();
    };
    group.append(b);
  }
  function draw() {
    preview.replaceChildren(C.element(ch));
    options.replaceChildren();
    const faces=row("Faces");
    for(const {name} of C.BODY.variants)
      tile(faces,C.BODY.id,name,a.body===name,()=>a.body=name);
    const clothes=row("Clothes");
    for(const f of C.familiesFor("outfit")){
      const variant=a.outfit?.id===f.id ? a.outfit.variant : f.variants[0].name;
      tile(clothes,f.id,variant,a.outfit?.id===f.id,()=>a.outfit={id:f.id,variant},f.label);
    }
    for(const slot of ["outfit","shoes"]){
      const group=row(slot==="shoes" ? "Shoes":"Colours");
      const id=a[slot]?.id || C.familiesFor(slot)[0].id;
      for(const {name} of C.variantsOf(id))
        tile(group,id,name,a[slot]?.variant===name,()=>a[slot]={id,variant:name});
    }
    const extras=row("Extras");
    for(const {id,variants,label} of C.familiesFor("accessory")){
      const ref=a.accessories.find(r=>r.id===id);
      tile(extras,id,ref?.variant || variants[0].name,!!ref,()=>{
        const next=variants[variants.findIndex(v=>v.name===ref?.variant)+1];
        a.accessories=a.accessories.filter(r=>r.id!==id);
        if(next) a.accessories.push({id,variant:next.name});
      },label);
    }
  }
  draw();
};
