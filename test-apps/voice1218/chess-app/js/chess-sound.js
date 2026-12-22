(function(){"use strict";
  var ctx=null,muted=false;
  function tone(freq,duration,type,delay){if(muted)return;var A=window.AudioContext||window.webkitAudioContext;if(!A)return;ctx=ctx||new A();if(ctx.state==="suspended")ctx.resume();var o=ctx.createOscillator(),g=ctx.createGain(),at=ctx.currentTime+(delay||0);o.type=type||"sine";o.frequency.setValueAtTime(freq,at);g.gain.setValueAtTime(.0001,at);g.gain.exponentialRampToValueAtTime(.09,at+.015);g.gain.exponentialRampToValueAtTime(.0001,at+duration);o.connect(g);g.connect(ctx.destination);o.start(at);o.stop(at+duration+.02);}

  /* One clip element for the handbook and the lesson lines. A new line stops the one
     before it. Sound off and a hidden page are silent. A failed or blocked play() is
     silent. The element is blessed on the first pointer or touch so a line that starts
     after a short pause still plays on iPad. */
  var el=null,token=0,live=false,endFn=null,primed=false,blessing=false,onEnd=null,onErr=null;
  var LINES={
    "Checkmate — the king is safely trapped.":"checkmate-the-king-is-safely-trapped-e7ca23",
    "Stalemate — there are no safe moves.":"stalemate-there-are-no-safe-moves-80e5da",
    "The same position appeared three times.":"the-same-position-appeared-three-times-79be47",
    "Fifty moves passed without a pawn move or capture.":"fifty-moves-passed-without-a-pawn-move-o-79c7ba",
    "There are not enough pieces left to checkmate.":"there-are-not-enough-pieces-left-to-chec-2dc090",
    "Put a pawn in the middle.":"put-a-pawn-in-the-middle-2e4e07",
    "A middle pawn claims space for your army.":"a-middle-pawn-claims-space-for-your-army-312ef1",
    "Move the king's pawn two squares.":"move-the-king-s-pawn-two-squares-0d42cd",
    "Develop a knight toward the middle.":"develop-a-knight-toward-the-middle-1cbaeb",
    "Knights work best when they can reach the centre.":"knights-work-best-when-they-can-reach-th-3769ec",
    "Either knight can jump toward the four middle squares.":"either-knight-can-jump-toward-the-four-m-d43eaf",
    "Bring out your other knight.":"bring-out-your-other-knight-14d09a",
    "Both knights can now help your middle pawns.":"both-knights-can-now-help-your-middle-pa-728e5b",
    "Move the knight that is still on its starting square.":"move-the-knight-that-is-still-on-its-sta-53f4db",
    "Challenge the middle with your other pawn.":"challenge-the-middle-with-your-other-paw-786ff1",
    "Two middle pawns give your pieces room to grow.":"two-middle-pawns-give-your-pieces-room-t-41a1cc",
    "Move the queen's pawn two squares.":"move-the-queen-s-pawn-two-squares-76b669",
    "Develop the queen's bishop.":"develop-the-queen-s-bishop-0b90ab",
    "A developed bishop watches long diagonal roads.":"a-developed-bishop-watches-long-diagonal-7ad5a6",
    "Move the bishop beside your queen off its starting square.":"move-the-bishop-beside-your-queen-off-it-24aae2",
    "Aim the king's bishop at the king side.":"aim-the-king-s-bishop-at-the-king-side-2ace9d",
    "This bishop is ready to join a king-side attack.":"this-bishop-is-ready-to-join-a-king-side-57c1cc",
    "Move the bishop beside your king to d3.":"move-the-bishop-beside-your-king-to-d3-65c967",
    "Castle to keep your king safe.":"castle-to-keep-your-king-safe-093c32",
    "Castling tucks your king away and brings out a rook.":"castling-tucks-your-king-away-and-brings-87015b",
    "Move your king two squares toward the rook.":"move-your-king-two-squares-toward-the-ro-240881",
    "Protect the pawn that the knight attacks.":"protect-the-pawn-that-the-knight-attacks-b34b49",
    "The rook now guards the pawn on c2.":"the-rook-now-guards-the-pawn-on-c2-720007",
    "Slide the queen-side rook behind the attacked pawn.":"slide-the-queen-side-rook-behind-the-att-d79123",
    "Take the knight with your rook.":"take-the-knight-with-your-rook-f60405",
    "A safe recapture wins back the piece that took your pawn.":"a-safe-recapture-wins-back-the-piece-tha-74290a",
    "Your rook can capture the knight on c2.":"your-rook-can-capture-the-knight-on-c2-82d5c2",
    "Move your middle pawn forward.":"move-your-middle-pawn-forward-3898dd",
    "The pawn opens a clear diagonal for your bishop.":"the-pawn-opens-a-clear-diagonal-for-your-68f1f6",
    "Advance the king's pawn one square.":"advance-the-king-s-pawn-one-square-9d6561",
    "Move your attacked knight to safety.":"move-your-attacked-knight-to-safety-f7a39a",
    "The knight escapes and joins the attack instead of hanging.":"the-knight-escapes-and-joins-the-attack-37fe1b",
    "Jump the attacked knight toward the king side.":"jump-the-attacked-knight-toward-the-king-0e2dbe",
    "Give check with your bishop.":"give-check-with-your-bishop-e9e069",
    "Check makes the king answer your threat now.":"check-makes-the-king-answer-your-threat-4836a3",
    "Capture the pawn beside the king with your bishop.":"capture-the-pawn-beside-the-king-with-yo-c5c4fe",
    "Bring your queen close to help.":"bring-your-queen-close-to-help-56ca53",
    "The queen and bishop are strongest when they work together.":"the-queen-and-bishop-are-strongest-when-fae7dc",
    "Move the queen to h5.":"move-the-queen-to-h5-d57845",
    "Move the bishop and uncover check.":"move-the-bishop-and-uncover-check-ff2869",
    "Moving the bishop opens the queen's line to the king.":"moving-the-bishop-opens-the-queen-s-line-f41b18",
    "Move the checking bishop to g6.":"move-the-checking-bishop-to-g6-8d53ba",
    "Deliver checkmate with your queen.":"deliver-checkmate-with-your-queen-ad674d",
    "Checkmate means the king has no safe answer.":"checkmate-means-the-king-has-no-safe-ans-c14089",
    "Move the queen beside the king, protected by the bishop.":"move-the-queen-beside-the-king-protected-bb6e1a",
    "Hoot will show the move now.":"hoot-will-show-the-move-now-23ef8f",
    "Intergalactic Space":"intergalactic-space-d0014e",
    "Chess has 64 squares, and the light square sits on your right.":"chess-has-64-squares-and-the-light-squar-dc73d5",
    "A pawn walks one square forward, or two on its very first move.":"a-pawn-walks-one-square-forward-or-two-o-f66509",
    "A rook slides in straight lines, but it cannot jump.":"a-rook-slides-in-straight-lines-but-it-c-3f0d4a",
    "A bishop slides diagonally and always stays on its square colour.":"a-bishop-slides-diagonally-and-always-st-e3255d",
    "The queen slides straight or diagonally as far as the path is clear.":"the-queen-slides-straight-or-diagonally-7477cf",
    "The king moves one square in any direction and must stay safe.":"the-king-moves-one-square-in-any-directi-27e6a9",
    "A knight jumps in an L: two squares, then one sideways.":"a-knight-jumps-in-an-l-two-squares-then-281bbe",
    "Move onto an opponent's piece to capture it.":"move-onto-an-opponent-s-piece-to-capture-656caa",
    "Checkmate means the king is in danger and no safe move remains.":"checkmate-means-the-king-is-in-danger-an-e14261",
    "Castling moves the king two squares towards a rook, then the rook hops across.":"castling-moves-the-king-two-squares-towa-f440e4",
    "A pawn that reaches the far end becomes a queen.":"a-pawn-that-reaches-the-far-end-becomes-23ae0a",
    "En passant is a special pawn capture allowed only straight after a nearby pawn moves two squares.":"en-passant-is-a-special-pawn-capture-all-daf96d",
    "The correct square is glowing now. Tap it to watch the idea.":"the-correct-square-is-glowing-now-tap-it-186d5b"
  };
  function clipSrc(set,id){
    if(set==="handbook")return "./assets/voice/handbook/"+id+".m4a";
    return "./assets/voice/v1218/"+id+".m4a";
  }
  function settle(my){if(my!==token||!live)return;live=false;var fn=endFn;endFn=null;if(fn)fn();}
  function element(){if(el)return el;el=new Audio();el.preload="auto";return el;}
  function clearWait(){if(!el)return;if(onEnd){el.removeEventListener("ended",onEnd);onEnd=null;}if(onErr){el.removeEventListener("error",onErr);onErr=null;}}
  function arm(my){
    clearWait();
    onEnd=function(){clearWait();settle(my);};
    onErr=function(){clearWait();settle(my);};
    el.addEventListener("ended",onEnd);
    el.addEventListener("error",onErr);
  }
  function stopClip(){token++;live=false;clearWait();if(el){try{el.pause();}catch(e){}}var fn=endFn;endFn=null;if(fn)fn();}
  function playClip(set,id,onend){
    stopClip();
    if(muted||!id)return;
    if(typeof document!=="undefined"&&document.hidden)return;
    var a;
    try{a=element();a.muted=false;a.src=clipSrc(set,id);}catch(e){return;}
    var my=++token;
    live=true;
    endFn=onend||null;
    arm(my);
    try{
      var pr=a.play();
      if(pr&&pr.then)pr.then(function(){primed=true;},function(){settle(my);});
      else primed=true;
    }catch(e){settle(my);}
  }
  function sayText(text){var id=LINES[text];if(!id)return false;playClip("v1218",id);return true;}
  function bless(){
    if(primed||live||blessing)return;
    var a;
    try{a=element();}catch(e){return;}
    blessing=true;
    try{
      /* A real clip, muted, so the gesture unlocks this element for a later line. */
      if(!a.getAttribute("src"))a.src=clipSrc("v1218","intergalactic-space-d0014e");
      a.muted=true;
      var pr=a.play();
      var finish=function(ok){
        blessing=false;
        if(live){try{a.muted=false;}catch(e){}if(ok)primed=true;return;}
        try{a.pause();}catch(e){}
        try{a.muted=false;}catch(e){}
        if(ok)primed=true;
      };
      if(pr&&pr.then)pr.then(function(){finish(true);},function(){finish(false);});
      else finish(true);
    }catch(e){blessing=false;primed=false;try{a.muted=false;}catch(e2){}}
  }
  if(typeof document!=="undefined"&&document.addEventListener){
    document.addEventListener("pointerdown",bless,true);
    document.addEventListener("touchend",bless,true);
    document.addEventListener("visibilitychange",function(){if(document.hidden)stopClip();});
  }
  window.ChessSound={
    play:function(kind){if(kind==="move")tone(330,.09,"sine");if(kind==="capture"){tone(190,.12,"triangle");tone(130,.1,"triangle",.06);}if(kind==="check"){tone(520,.1,"square");tone(660,.13,"sine",.1);}if(kind==="win"){tone(440,.18);tone(554,.18,"sine",.18);tone(659,.3,"sine",.36);}},
    toggle:function(){muted=!muted;if(muted)stopClip();return muted;},
    isMuted:function(){return muted;},
    sayText:sayText,
    playClip:playClip,
    stopClip:stopClip
  };
})();
