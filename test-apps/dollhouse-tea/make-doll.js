// Legacy direct links use the same store and wardrobe as house play.
const home=Home.open();
const id=new URLSearchParams(location.search).get("edit");
const original=home.state.characters.find(ch=>ch.id===id);
const warning=document.getElementById("unsaved");
warning.hidden=home.saved;
dress(document.getElementById("maker"),original,ch=>{
  if(ch){
    home.change((h,s)=>{
      const index=h.characters.findIndex(c=>c.id===ch.id);
      if(index>=0) h.characters[index]=ch;
      else {
        h.characters.push(ch);
        Home.move(h,s,Home.person(ch.id));
      }
    });
    if(!home.saved){warning.hidden=false;return;}
  }
  location.replace("./index.html");
});
