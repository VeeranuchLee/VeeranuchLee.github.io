/* Pattern Blocks — a standalone Toy Box app, the shelf's first linked toy.
 *
 * Flat 2D pattern blocks on a printed-sheet board: a big board, a bottom tray
 * of the six classic shapes (dragging from the tray spawns a new copy — the
 * tray never runs out), tap to select, one-button 30-degree rotation, delete,
 * a guarded clear, and two modes — Free Build and outline Pattern Cards.
 *
 * Everything geometric lives in geometry.js (exact maths) and cards.js (the
 * data-driven cards); this file is interaction and rendering only.
 *
 * Interaction invariants the brief asks for and this file keeps:
 *  - one active pointer at a time (a second finger never yanks the piece);
 *  - pieces never resize — geometry comes only from (shape, x, y, rot);
 *  - the grab offset is fixed at pointerdown, so a piece never jumps under
 *    the finger;
 *  - snapping happens on DROP, within a radius, and a live dashed ghost shows
 *    where the piece will land while it is still in the hand;
 *  - rotate/delete remain in the fixed bar; selection also gets a large
 *    contextual Turn target beside the piece, kept inside the board.
 */
(function () {
  'use strict';

  /* geometry.js and cards.js load before this file (static order in
     index.html) — the standalone app has no lazy loading and no registry:
     app.js calls window.PatternBlocks.mount(root, { sound }). */

  /* ------------------------------------------------------------------ */

  var STORE_KEY = 'toybox.pattern-blocks.v1';
  var MAX_PIECES = 300;

  function mount(root, ctx) {
    reallyMount(root, ctx);
  }

  function reallyMount(root, ctx) {
    var G = window.PatternBlocksGeometry;
    var CARDS = window.PatternBlocksCards;
    var sound = ctx.sound;

    /* --- state ------------------------------------------------------------ */
    var pieces = [];          /* {id, shape, x, y, rot} in board (maths) units */
    var selected = null;
    var mode = 'free';        /* 'free' | 'cards' */
    var cardId = null;
    var done = {};            /* cardId -> true, once achieved, stays achieved */
    var uid = 1;
    var drag = null;          /* {piece, grabDX, grabDY, moved, sx, sy} */
    var pendingDeselect = false;
    var snapCandidates = null;
    var view = { w: 10, h: 10, unitPx: 52 };
    var outlineOffset = { dx: 0, dy: 0 };
    function cardShift(id) {
      const b=G.bounds(CARDS.targets(id));
      return G.nearestLattice({x:-(b.minX+b.maxX)/2,y:-(b.minY+b.maxY)/2});
    }

    var clearTimer = null;
    var ro = null;


    /* --- dom --------------------------------------------------------------- */
    root.innerHTML =
      '<div class="pb-rows">' +
        '<div class="pb-controls">' +
          '<div class="pb-modes" role="tablist">' +
            '<button type="button" class="pb-mode" data-mode="free">Free</button>' +
            '<button type="button" class="pb-mode" data-mode="cards">Cards</button>' +
          '</div>' +
          '<div class="pb-spacer"></div><button class="btn" id="pb-play" hidden>▶ Play</button>' +
          '<button type="button" class="btn pb-act" id="pb-rotate" disabled>' +
            '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M22 12a10 10 0 1 1-2.9-7.1" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round"/><path d="M22 3v5h-5" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"/></svg>' +
            '<span>Turn</span></button>' +
          '<button type="button" class="btn pb-act" id="pb-delete" disabled>' +
            '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M5 7h14M10 4h4a1 1 0 0 1 1 1v2H9V5a1 1 0 0 1 1-1zm-3 3h14l-1 13a2 2 0 0 1-2 2H8a2 2 0 0 1-2-2L7 10z" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"/></svg>' +
            '<span>Delete</span></button>' +
          '<button type="button" class="btn pb-act" id="pb-clear">' +
            '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M4 20h16M7 20V9m5 11V9m5 11V9M3 9l9-5 9 5H3z" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"/></svg>' +
            '<span>Clear</span></button>' +
        '</div>' +
        '<div class="pb-cards" id="pb-cards"></div>' +
        '<div class="pb-board-wrap" id="pb-board-wrap">' +
          '<svg class="pb-board" id="pb-board" preserveAspectRatio="xMidYMid meet">' +
            '<g id="pb-flip">' +
              /* one dot on every point of the blocks' triangular lattice —
                 see drawDots(). Was an SVG <pattern> tile that clipped the
                 corner dot to a quarter, so the lattice read as a square grid
                 with faint ticks between (owner, 2026-10-20). */
              '<g id="pb-dots" class="pb-dots" aria-hidden="true"></g>' +
              '<g id="pb-outline" class="pb-outline" transform="translate(0 0)"></g>' +
              '<g id="pb-pieces"></g>' +
              '<path id="pb-ghost" class="pb-snap-ghost" d="" style="display:none"/>' +
              '<g id="pb-fx"></g>' +
            '</g>' +
          '</svg>' +
          '<button type="button" class="pb-piece-turn" id="pb-piece-turn" hidden aria-label="Turn selected piece">' +
            '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M22 12a10 10 0 1 1-2.9-7.1" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round"/><path d="M22 3v5h-5" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"/></svg>' +
          '</button>' +
        '</div>' +
        '<div class="pb-tray" id="pb-tray"></div>' +
      '</div>';

    var wrap = root.querySelector('#pb-board-wrap');
    var svg = root.querySelector('#pb-board');
    var flip = root.querySelector('#pb-flip');
    var gDots = root.querySelector('#pb-dots');
    var gOutline = root.querySelector('#pb-outline');
    var gPieces = root.querySelector('#pb-pieces');
    var ghost = root.querySelector('#pb-ghost');
    var gFx = root.querySelector('#pb-fx');
    var tray = root.querySelector('#pb-tray');
    var cardsRow = root.querySelector('#pb-cards');
    var btnRotate = root.querySelector('#pb-rotate');
    var btnPieceTurn = root.querySelector('#pb-piece-turn');
    var btnDelete = root.querySelector('#pb-delete');
    var btnClear = root.querySelector('#pb-clear');
    var modeBtns = {};
    root.querySelectorAll('.pb-mode').forEach(function (b) {
      modeBtns[b.dataset.mode] = b;
      b.addEventListener('click', function () { setMode(b.dataset.mode); sound.play('tap'); });
    });

    /* --- view / sizing ------------------------------------------------------ */
    // The origin stays on a dot. Rotate the viewport, never the saved build.
    function resize() {
      stopShow();
      cancelDrag();
      var r = svg.getBoundingClientRect();
      if (r.width < 10 || r.height < 10) return;
      var bb = G.bounds(pieces.concat(effTargets() || []));
      var room=(effTargets() || []).length ? 1.9 : 0.6; /* space for the finished picture to move */
      function span(a,b) { return Number.isFinite(a) ? 2*Math.max(Math.abs(a),Math.abs(b))+room : 1; }
      view.unitPx = Math.min((effTargets() || []).length ? 104 : 66, r.width/span(bb.minX,bb.maxX), r.height/span(bb.minY,bb.maxY));
      view.w = r.width/view.unitPx;
      view.h = r.height/view.unitPx;
      svg.setAttribute('viewBox', [-view.w/2,-view.h/2,view.w,view.h].join(' '));
      flip.setAttribute('transform','scale(1 -1)');
      drawDots();
      positionPieceTurn();
    }

    /* A dot on every lattice point i*(1,0) + j*(1/2, sqrt3/2) inside the
       board — the same points geometry.js settles pieces onto, so a placed
       hexagon, triangle, blue rhombus or trapezoid has every corner on a dot. */
    function drawDots() {
      var h = G.SQ3 / 2;
      var out = '';
      var jMax = Math.ceil(view.h / (2*h)) + 1;
      for (var j = -jMax; j <= jMax; j++) {
        var y = j * h;
        var x0 = j / 2 - Math.ceil(j / 2) - 1;
        for (var x = x0 - Math.ceil(view.w/2); x <= view.w/2 + 1; x += 1) {
          out += '<circle cx="' + x.toFixed(6) + '" cy="' + y.toFixed(6) + '" r="0.045"/>';
        }
      }
      gDots.innerHTML = out;
    }

    function toMath(e) {
      var pt = svg.createSVGPoint();
      pt.x = e.clientX;
      pt.y = e.clientY;
      var m = flip.getScreenCTM();
      if (!m) return { x: 0, y: 0 };
      return pt.matrixTransform(m.inverse());
    }

    /* --- piece rendering ------------------------------------------------------ */
    /* Everything on the board sits inside #pb-flip, which already turns maths
       (y up) into screen (y down) — so board paths come from G.boardPath and
       must not negate y themselves. Doing both drew every piece mirrored about
       its own centre until 2026-10-20: the Flower card's triangles crossed its
       rhombi on screen while the data was perfect. Unflipped thumbnails (tray,
       card chips) use G.screenPath. tools/check-geometry.mjs checks both. */
    var localPath = G.boardPath;
    svg.insertAdjacentHTML('afterbegin','<defs><pattern id="grain" width="2" height="2" patternUnits="userSpaceOnUse"><image href="./assets/maple.webp" width="2" height="2"/></pattern><linearGradient id="rim" x1="0" y1="1" x2=".35" y2="0"><stop stop-color="#fff5ce"/><stop offset="1" stop-color="#522819"/></linearGradient></defs>');
    let faceId=0;
    function wood(path) {
      // The bevel faces inward so two fitted edges meet on their exact line.
      const clip=document.createElementNS(svg.namespaceURI,'clipPath');
      clip.id='face-'+(++faceId);
      clip.appendChild(path.cloneNode());
      path.before(clip);
      path.setAttribute('clip-path','url(#'+clip.id+')');
      path.setAttribute('stroke','url(#rim)');
      path.setAttribute('stroke-width','.09');
      const texture=path.cloneNode();
      texture.setAttribute('stroke','none');
      texture.setAttribute('fill','url(#grain)');
      texture.setAttribute('opacity','.32');
      texture.style.mixBlendMode='multiply';
      path.after(texture);
    }

    function pieceEl(piece) {
      var s = G.SHAPES[piece.shape];
      var g = document.createElementNS('http://www.w3.org/2000/svg', 'g');
      g.setAttribute('class', 'pb-piece');
      g.dataset.id = piece.id;
      var halo = document.createElementNS('http://www.w3.org/2000/svg', 'path');
      halo.setAttribute('class', 'pb-halo');
      halo.setAttribute('d', localPath(piece));
      halo.setAttribute('fill', 'none');
      halo.setAttribute('stroke', s.stroke);
      halo.setAttribute('stroke-width', '0.16');
      halo.setAttribute('opacity', '0.35');
      var p = document.createElementNS('http://www.w3.org/2000/svg', 'path');
      p.setAttribute('d', localPath(piece));
      p.setAttribute('fill', s.color);
      p.setAttribute('stroke', s.stroke);
      p.setAttribute('stroke-width', '0.05');
      var contact = document.createElementNS('http://www.w3.org/2000/svg', 'path');
      contact.setAttribute('class', 'pb-contact');
      contact.setAttribute('d', localPath(piece));
      contact.setAttribute('transform', 'translate(.012 -.055)');
      contact.setAttribute('fill', '#432011');
      contact.setAttribute('opacity', '.34');
      g.appendChild(contact);
      g.appendChild(halo);
      g.appendChild(p);
      wood(p);
      place(g, piece);
      return g;
    }

    function place(el, piece) {
      el.setAttribute('transform', 'translate(' + piece.x + ' ' + piece.y + ')');
    }

    function redraw(piece) {
      var el = gPieces.querySelector('.pb-piece[data-id="' + piece.id + '"]');
      if (!el) return;
      el.querySelectorAll('path').forEach(function (p) { p.setAttribute('d', localPath(piece)); });
      place(el, piece);
      if (piece === selected && !drag) positionPieceTurn();
    }

    function raise(piece) {
      var el = gPieces.querySelector('.pb-piece[data-id="' + piece.id + '"]');
      if (el && el.nextSibling) gPieces.appendChild(el); /* top of z-order */
      var i = pieces.indexOf(piece);
      if (i >= 0 && i < pieces.length - 1) { pieces.splice(i, 1); pieces.push(piece); }
    }

    function select(piece) {
      if (selected === piece) return;
      deselect();
      selected = piece;
      var el = gPieces.querySelector('.pb-piece[data-id="' + piece.id + '"]');
      if (el) el.classList.add('is-selected');
      syncActions();
    }

    function deselect() {
      if (!selected) return;
      var el = gPieces.querySelector('.pb-piece[data-id="' + selected.id + '"]');
      if (el) el.classList.remove('is-selected');
      selected = null;
      syncActions();
    }

    /* A hexagon turned 60 degrees looks exactly the same (owner 2026-10-20:
       "no need to turn"), so it offers no Turn at all. */
    function canTurn(piece) { return !!piece && piece.shape !== 'hexagon'; }

    function syncActions() {
      renderOutline();
      btnRotate.disabled = !canTurn(selected);
      btnDelete.disabled = !selected;
      positionPieceTurn();
    }

    /* Put the contextual control beside the selected piece. Prefer its right,
       then left, then above/below; reject board-edge candidates and choose the
       first position that does not cover another block. If a crowded board
       leaves no clear option, use the candidate with the least overlap. */
    function positionPieceTurn() {
      if (!canTurn(selected) || drag) { btnPieceTurn.hidden = true; return; }
      var selectedEl = gPieces.querySelector('.pb-piece[data-id="' + selected.id + '"]');
      if (!selectedEl) { btnPieceTurn.hidden = true; return; }
      var boardRect = svg.getBoundingClientRect();
      var wrapRect = wrap.getBoundingClientRect();
      var pieceRect = selectedEl.getBoundingClientRect();
      var size = 56;
      var gap = 8;
      var candidates = [
        { x: pieceRect.right + gap, y: pieceRect.top + (pieceRect.height - size) / 2 },
        { x: pieceRect.left - gap - size, y: pieceRect.top + (pieceRect.height - size) / 2 },
        { x: pieceRect.left + (pieceRect.width - size) / 2, y: pieceRect.top - gap - size },
        { x: pieceRect.left + (pieceRect.width - size) / 2, y: pieceRect.bottom + gap },
      ];
      var otherRects = Array.from(gPieces.querySelectorAll('.pb-piece')).filter(function (el) {
        return el !== selectedEl;
      }).map(function (el) { return el.getBoundingClientRect(); });
      var best = null;
      candidates.forEach(function (c, order) {
        if (c.x < boardRect.left + 4 || c.y < boardRect.top + 4 ||
            c.x + size > boardRect.right - 4 || c.y + size > boardRect.bottom - 4) return;
        var overlap = otherRects.reduce(function (sum, r) {
          var w = Math.max(0, Math.min(c.x + size, r.right) - Math.max(c.x, r.left));
          var h = Math.max(0, Math.min(c.y + size, r.bottom) - Math.max(c.y, r.top));
          return sum + w * h;
        }, 0);
        if (!best || overlap < best.overlap || (overlap === best.overlap && order < best.order)) {
          best = { x: c.x, y: c.y, overlap: overlap, order: order };
        }
      });
      if (!best) { btnPieceTurn.hidden = true; return; }
      btnPieceTurn.style.left = (best.x - wrapRect.left) + 'px';
      btnPieceTurn.style.top = (best.y - wrapRect.top) + 'px';
      btnPieceTurn.hidden = false;
    }

    /* --- drag --------------------------------------------------------------- */
    function candidatesFor(movingPiece) {
      var others = pieces.filter(function (p) { return p !== movingPiece; });
      var pts = G.snapPoints(others);
      var t = effTargets();
      if (t) {
        var cardPts = G.snapPoints(t);
        for (var i = 0; i < cardPts.length; i++) pts.push(cardPts[i]);
      }
      return pts;
    }

    function beginDrag(e, piece, grabDX, grabDY) {
      drag = {
        origin: {...piece}, piece: piece, grabDX: grabDX, grabDY: grabDY,
        pointerId: e.pointerId, moved: false, sx: 0, sy: 0,
      };
      var p = toMath(e);
      drag.sx = p.x; drag.sy = p.y;
      snapCandidates = candidatesFor(piece);
      btnPieceTurn.hidden = true;
      try { svg.setPointerCapture(e.pointerId); } catch (err) { /* best effort */ }
    }

    function onBoardDown(e) {
      if (e.isPrimary===false || e.button > 0) return;
      if (drag) return; /* a second finger never grabs */
      var p = toMath(e);
      var tol = Math.max(0.1, 7 / view.unitPx);
      if (armed && pieces.length < MAX_PIECES) {
        var block={shape:armed,id:uid++,rot:0,x:p.x,y:p.y};
        arm(null);
        pieces.push(block);
        gPieces.appendChild(pieceEl(block));
        clampIn(block);
        settlePiece(block);
        redraw(block);
        select(block);
        save();
        checkCard();
        return;
      }
      var hit = G.pieceAt(pieces, p, tol);
      if (hit) {
        raise(hit);
        select(hit);
        beginDrag(e, hit, p.x - hit.x, p.y - hit.y);
        sound.play('tap');
      } else {
        pendingDeselect = true;
      }
      e.preventDefault();
    }

    function onPointerMove(e) {
      if (!drag) return;
      if (e.pointerId !== drag.pointerId) return; /* one pointer owns the drag */
      var p = toMath(e);
      if (!drag.moved && drag.fresh && e.clientY>svg.getBoundingClientRect().bottom) return;
      if (!drag.moved) {
        var ddx = p.x - drag.sx, ddy = p.y - drag.sy;
        if (ddx * ddx + ddy * ddy > 0.0064) drag.moved = true; /* ~0.08 units */
      }
      if (!drag.moved) return;
      play.hidden=true;
      pendingDeselect = false;
      drag.piece.x = p.x - drag.grabDX;
      drag.piece.y = p.y - drag.grabDY + 42/view.unitPx;
      clampIn(drag.piece);
      redraw(drag.piece);
      updateGhost();
      e.preventDefault();
    }

    function updateGhost() {
      if (!drag || !drag.moved) { ghost.style.display = 'none'; return; }
      var best = G.settle(drag.piece, snapCandidates, G.SNAP_RADIUS);
      if (best.kind !== 'none') {
        var tmp = {
          shape: drag.piece.shape,
          x: drag.piece.x + best.dx, y: drag.piece.y + best.dy,
          rot: drag.piece.rot,
        };
        ghost.setAttribute('d', localPath(tmp));
        ghost.setAttribute('transform', 'translate(' + tmp.x + ' ' + tmp.y + ')');
        ghost.style.display = 'block';
      } else {
        ghost.style.display = 'none';
      }
    }

    function endDrag(e) {
      if (!drag) { if (pendingDeselect) { deselect(); pendingDeselect = false; } return; }
      var piece = drag.piece;
      if (e.pointerId !== drag.pointerId) return;
      if (drag.fresh && drag.moved && e.clientY>svg.getBoundingClientRect().bottom) {
        cancelDrag();
        return;
      }
      if (drag.fresh && !drag.moved) {
        var name=piece.shape;
        cancelDrag();
        arm(name);
        return;
      }
      var moved = drag.moved;
      drag = null;
      ghost.style.display = 'none';
      snapCandidates = null;
      if (moved) {
        clampIn(piece);
        settlePiece(piece);
        redraw(piece);
        save();
        checkCard();
      }
      positionPieceTurn();
      pendingDeselect = false;
    }

    /* Settle onto the dots (or edge-to-edge onto a neighbour, for the square
       and thin rhombus) — geometry.js settle(). A 'snap' click when the piece
       now touches another piece or the card outline, a softer 'place' when it
       only met the dots. */
    function settlePiece(piece) {
      var pts = candidatesFor(piece);
      var s = G.settle(piece, pts, G.SNAP_RADIUS);
      piece.x += s.dx; piece.y += s.dy;
      var vs = G.worldVerts(piece);
      var touches = vs.some(function (v) {
        return pts.some(function (t) { return Math.abs(t.x - v.x) < 1e-6 && Math.abs(t.y - v.y) < 1e-6; });
      });
      sound.play(touches ? 'snap' : 'place',piece.shape);
      resize();
    }

    function clampIn(piece) {
      var bb=G.bounds([piece]);
      piece.x += Math.max(-view.w/2+.1-bb.minX,Math.min(0,view.w/2-.1-bb.maxX));
      piece.y += Math.max(-view.h/2+.1-bb.minY,Math.min(0,view.h/2-.1-bb.maxY));
    }

    var armed = null;
    function arm(name) {
      armed = name;
      Array.from(tray.children).forEach(slot => slot.classList.toggle('picked',slot.dataset.shape===name));
      renderOutline();
    }
    function cancelDrag() {
      pendingDeselect=false;
      if (!drag) return;
      if (drag.fresh) removePiece(drag.piece);
      else { Object.assign(drag.piece,drag.origin); redraw(drag.piece); }
      drag=null;
      checkCard(false);
      ghost.style.display='none';
      positionPieceTurn();
    }
    function secondFinger(e) {
      if (e.isPrimary===false) cancelDrag();
    }
    document.addEventListener('pointerdown',secondFinger,true);

    /* --- tray --------------------------------------------------------------- */
    G.TRAY_ORDER.forEach(function (shapeName) {
      var slot = document.createElement('button');
      slot.type='button';
      slot.setAttribute('aria-label',G.SHAPES[shapeName].label);
      slot.addEventListener('click',e=>{
        if (e.detail===0 && !drag) { deselect(); arm(shapeName); }
      });
      slot.className = 'pb-tray-slot';
      var s = G.SHAPES[shapeName];
      var mini = document.createElementNS('http://www.w3.org/2000/svg', 'svg');
      /* generous viewBox so every shape draws at the same visual scale */
      slot.dataset.shape=shapeName;
      var vs = G.worldVerts(G.basePiece(shapeName)), xs = vs.map(v=>v.x), ys = vs.map(v=>v.y);
      var x0 = Math.min(...xs), x1 = Math.max(...xs), y0 = Math.min(...ys), y1 = Math.max(...ys);
      var VB = Math.max(1.55, Math.max(x1-x0, y1-y0)*1.24);
      mini.setAttribute('viewBox', [(x0+x1-VB)/2, (0-y0-y1-VB)/2, VB, VB].join(' ')); /* screen y runs down */
      var pv = document.createElementNS('http://www.w3.org/2000/svg', 'path');
      pv.setAttribute('d', G.screenPath({ shape: shapeName, x: 0, y: 0, rot: 0 }));
      pv.setAttribute('fill', s.color);
      pv.setAttribute('stroke', s.stroke);
      pv.setAttribute('stroke-width', '0.07');
      pv.setAttribute('stroke-linejoin', 'round');
      mini.appendChild(pv);
      wood(pv);
      slot.appendChild(mini);
      slot.addEventListener('pointerdown', function (e) {
        if (e.isPrimary===false || e.button > 0) return;
        if (drag) return;
        if (pieces.length >= MAX_PIECES) return;
        arm(null);
        sound.play('tap');
        var p = toMath(e);
        var piece = { id: uid++, shape: shapeName, x: p.x, y: p.y, rot: 0 };
        pieces.push(piece);
        gPieces.appendChild(pieceEl(piece));
        raise(piece);
        select(piece);
        beginDrag(e, piece, 0, 0);
        drag.fresh = true;
        e.preventDefault();
      });
      tray.appendChild(slot);
    });

    /* --- board wiring ---------------------------------------------------------- */
    svg.addEventListener('pointerdown', onBoardDown);
    svg.addEventListener('pointermove', onPointerMove);
    svg.addEventListener('pointerup', endDrag);
    svg.addEventListener('pointercancel', cancelDrag);
    svg.addEventListener('lostpointercapture', function () { if (drag) cancelDrag(); });

    /* --- actions ---------------------------------------------------------------- */
    function turnSelected() {
      if (!canTurn(selected) || drag) return;
      turnPiece(selected);
      sound.play('rotate');
      save();
      checkCard();
      positionPieceTurn();
    }

    btnRotate.addEventListener('click', turnSelected);
    btnPieceTurn.addEventListener('pointerdown', function (e) { e.stopPropagation(); });
    btnPieceTurn.addEventListener('click', turnSelected);

    /* Turn: 60 degrees for the hexagon, triangle, blue rhombus and trapezoid
       (any other angle takes their corners off the dots), 30 degrees for the
       square and thin rhombus. Then re-settle — a triangle turned about its
       centre lands between dots, so it steps to the nearest dotted spot. */
    function turnPiece(piece) {
      piece.rot = (piece.rot + G.turnStep(piece.shape)) % 12;
      var s = G.settle(piece, candidatesFor(piece), G.SNAP_RADIUS);
      piece.x += s.dx; piece.y += s.dy;
      redraw(piece);
      resize();
    }

    btnDelete.addEventListener('click', function () {
      if (!selected || drag) return;
      removePiece(selected);
      sound.play('delete');
      save();
    });

    function removePiece(piece) {
      var el = gPieces.querySelector('.pb-piece[data-id="' + piece.id + '"]');
      if (el) el.remove();
      var i = pieces.indexOf(piece);
      if (i >= 0) pieces.splice(i, 1);
      if (selected === piece) deselect();
      checkCard(false);
    }

    btnClear.addEventListener('click', function () {
      cancelDrag();
      arm(null);
      if (btnClear.classList.contains('is-armed')) {
        disarmClear();
        for (var i = pieces.length - 1; i >= 0; i--) removePiece(pieces[i]);
        sound.play('clear');
        save();
      } else {
        btnClear.classList.add('is-armed');
        btnClear.querySelector('span').textContent = 'Sure?';
        sound.play('tap');
        clearTimer = setTimeout(disarmClear, 2500);
      }
    });

    function disarmClear() {
      if (clearTimer) { clearTimeout(clearTimer); clearTimer = null; }
      btnClear.classList.remove('is-armed');
      btnClear.querySelector('span').textContent = 'Clear';
    }

    /* --- modes & cards ------------------------------------------------------------ */
    function setMode(m) {
      stopShow();
      cancelDrag();
      disarmClear();
      deselect();
      mode = m;
      if (!cardId) cardId='fish';
      Object.keys(modeBtns).forEach(function (k) {
        modeBtns[k].classList.toggle('is-active', k === m);
      });
      cardsRow.classList.toggle('is-shown', m === 'cards');
      const shift=cardShift(cardId);
      outlineOffset={dx:shift.x,dy:shift.y};
      readBoard();
      arm(null);
      syncChips();
      resize();
      save();
    }

    function effTargets() {
      if (mode !== 'cards' || !cardId) return null;
      var ts = CARDS.targets(cardId);
      return ts.map(function (t) {
        return { shape: t.shape, x: t.x + outlineOffset.dx, y: t.y + outlineOffset.dy, rot: t.rot };
      });
    }

    function silhouette() { return CARDS.CARDS.find(c=>c.id===cardId)?.outline; }
    // Cancel opposing unit edges. The signed boundary records coverage,
    // including holes and overlaps, independently of the chosen tiling.
    function boundary(set) {
      const edges=new Map();
      const key=p=>Math.round(p.x*1e5)+','+Math.round(p.y*1e5);
      function add(a,b) {
        const k=key(a)+' '+key(b), rev=key(b)+' '+key(a);
        if (edges.has(rev)) {
          if (!--edges.get(rev).count) edges.delete(rev);
        } else if (edges.has(k)) edges.get(k).count++;
        else edges.set(k,{a,b,count:1});
      }
      set.forEach(p=>{
        const vs=G.worldVerts(p);
        vs.forEach((a,i)=>{
          const b=vs[(i+1)%vs.length];
          if (Math.hypot(a.x-b.x,a.y-b.y)>1.5) {
            const mid={x:(a.x+b.x)/2,y:(a.y+b.y)/2};
            add(a,mid); add(mid,b);
          } else add(a,b);
        });
      });
      return edges;
    }
    function contour(ts) {
      return [...boundary(ts).values()].map(({a,b})=>'M'+a.x+' '+a.y+'L'+b.x+' '+b.y).join('');
    }
    function renderOutline() {
      gOutline.innerHTML = '';
      if (mode !== 'cards' || !cardId) return;
      var ts = CARDS.targets(cardId);
      gOutline.setAttribute('transform',
        'translate(' + outlineOffset.dx + ' ' + outlineOffset.dy + ')');
      if (silhouette()) {
        gOutline.innerHTML='<path style="fill:none;stroke:#477060;stroke-linecap:round" d="'+contour(ts)+'"/>';
        return;
      }
      ts.forEach(function (t) {
        var p = document.createElementNS('http://www.w3.org/2000/svg', 'path');
        p.setAttribute('d', localPath(t));
        p.setAttribute('transform', 'translate(' + t.x + ' ' + t.y + ')');
        if (t.shape===(armed || selected?.shape) || (starter && t===ts[2])) {
          p.style.fill=G.SHAPES[t.shape].color+'66';
          p.style.stroke=G.SHAPES[t.shape].stroke;
        }
        gOutline.appendChild(p);
      });
    }

    function chipThumb(card) {
      var ts = CARDS.targets(card.id);
      var bb = G.bounds(ts);
      var pad = 0.35;
      var vb = (bb.minX - pad) + ' ' + (-(bb.maxY + pad)) + ' ' +
               (bb.w + 2 * pad) + ' ' + (bb.h + 2 * pad);
      if (card.outline) return '<svg viewBox="'+vb+'"><path transform="scale(1 -1)" fill="none" stroke="#386457" stroke-width=".22" d="'+contour(ts)+'"/></svg>';
      var svgStr = '<svg viewBox="' + vb + '" aria-hidden="true">';
      ts.forEach(function (t) {
        svgStr += '<path transform="translate(' + t.x + ' ' + (-t.y) + ')" d="' + G.screenPath(t) +
                  '" fill="' + G.SHAPES[t.shape].color + '" stroke="' + G.SHAPES[t.shape].stroke + '" stroke-width="' +
                  Math.min(bb.w, bb.h) * 0.045 + '" stroke-linejoin="round"/>';
      });
      return svgStr + '</svg>';
    }

    function buildChips() {
      cardsRow.innerHTML = '';
      CARDS.CARDS.forEach(function (card) {
        var chip = document.createElement('button');
        chip.type = 'button';
        chip.className = 'pb-card-chip';
        chip.dataset.card = card.id;
        chip.setAttribute('aria-label',card.label);
        chip.innerHTML =
          chipThumb(card) +
          '<span class="pb-chip-label">' + card.label + '</span>' +
          '<span class="pb-chip-done" aria-hidden="true">&#10003;</span>';
        chip.addEventListener('click', function () {
          selectCard(card.id);
          sound.play('tap');
        });
        cardsRow.appendChild(chip);
      });
      syncChips();
    }

    function syncChips() {
      cardsRow.querySelectorAll('.pb-card-chip').forEach(function (chip) {
        chip.classList.toggle('is-active', chip.dataset.card === cardId);
        chip.classList.toggle('is-done', !!done[chip.dataset.card]);
      });
    }

    function selectCard(id) {
      cardId = id;
      setMode("cards");
      syncChips();
      save();
    }

    const play=root.querySelector('#pb-play');
    let frame=0;
    function matched() {
      const targets=effTargets();
      if (!targets) return [];
      const used=[];
      for (const t of targets) {
        const p=pieces.find(p=>!used.includes(p)&&G.samePlacement(p,t));
        if (!p) {
          if (!silhouette()) return [];
          const a=boundary(targets), b=boundary(pieces);
          return a.size===b.size && [...a.keys()].every(k=>b.get(k)?.count===1) ? pieces : [];
        }
        used.push(p);
      }
      return used;
    }
    function checkCard(animate=true) {
      const set=matched();
      const was= !play.hidden;
      play.hidden=!set.length;
      if (!set.length) return;
      done[cardId]=true;
      syncChips();
      if (animate && !was) celebrate(set);
    }
    function stopShow() {
      if (!frame) return;
      cancelAnimationFrame(frame);
      sound.stop();
      frame=0;
      gFx.replaceChildren();
      gOutline.style.visibility='';
      renderPieces();
    }
    root.addEventListener('pointerdown',stopShow,true);
    play.onclick=()=>celebrate(matched());
    function celebrate(set) {
      stopShow();
      if (!set.length) return;
      deselect();
      sound.play('success');
      const id=cardId, sea=id==='fish'||id==='boat', rocket=id==='rocket';
      if (rocket) sound.play('rush');
      const reduced=matchMedia('(prefers-reduced-motion: reduce)').matches;
      const start=performance.now(), tau=Math.PI*2;
      const nodes=set.map(p=>gPieces.querySelector('[data-id="'+p.id+'"]'));
      const b=G.bounds(set), cx=(b.minX+b.maxX)/2;
      gOutline.style.visibility='hidden';
      function paint(now) {
        const t=Math.min(1,(now-start)/(reduced?650:2500));
        if (t>=1) { stopShow(); return; }
        const wave=Math.sin(Math.PI*t), phase=t*tau, motion=reduced?0:wave;
        const x=motion*Math.sin(phase)*(id==='fish'?1.55:.65);
        const y=motion*Math.sin(phase*2)*.2;
        let art='';
        function puff(px,py,r,fill,stroke='none') {
          art+='<circle cx="'+px+'" cy="'+py+'" r="'+r+'" fill="'+fill+'" stroke="'+stroke+'" stroke-width=".04"/>';
        }
        if (sea) {
          for(let i=-5;i<5;i++) {
            const h=b.minY-.22+.07*motion*Math.sin(i+phase*3);
            art+='<path d="M'+(i+x*.25)+' '+h+'q.25 .18 .5 0t.5 0" stroke="#379eb3" stroke-width=".075" fill="none"/>';
          }
          for(let i=0;i<9;i++){
            const f=reduced?i/9:(t*1.7+i/9)%1;
            puff(x+b.maxX+.3+i%3*.4+.13*Math.sin(f*10),-1+f*3.6,.07+.09*f,'#c6f6ff','#389db5');
          }
          if(id==='fish') puff(x+.64,y+.31,.084,'#422f25');
        } else {
          if (id==='house') {
            const roof=set[0];
            art+='<g transform="translate('+roof.x+' '+(roof.y+1/Math.sqrt(3))+')">';
            art+='<rect x="-.39" y="-.64" width=".25" height=".75" fill="#995637"/>';
            art+='</g>';
            set.filter(p=>p.shape==='square').forEach(p=>{
              art+='<rect x="'+(p.x-.31)+'" y="'+(p.y-.31)+'" width=".62" height=".62" rx=".06" fill="#fff6a0" stroke="#834321" stroke-width=".05"/><path d="M'+p.x+' '+(p.y-.31)+'v.62m-.31 -.31h.62" stroke="#834321" stroke-width=".04"/>';
            });
          }
          if (rocket||id==='house') for(let i=0;i<8;i++) {
            const f=reduced?i/8:(t*2+i/8)%1;
            puff(rocket?Math.sin(i*2)*f:set[0].x-.26-f*.8+.09*Math.sin(f*9),rocket?b.minY+motion-.2-f*1.8:set[0].y+1/Math.sqrt(3)+.24+f*1.7,.09+f*.21,'rgba(135,155,171,'+(1-f)+')');
          }
          for(let i=0;i<14;i++){
            const a=i*tau/14;
            const px=cx+Math.cos(a)*3.8,py=Math.sin(a)*2.7;
            art+='<path transform="translate('+px+' '+py+')" opacity="'+(.65+.35*motion*Math.sin(i+phase*3))+'" fill="#eba329" d="M0 .18L.05 .05 .16 0 .05 -.05 0 -.18 -.05 -.05 -.16 0 -.05 .05Z"/>';
          }
        }
        gFx.innerHTML=art;
        gFx.setAttribute('opacity',Math.min(1,wave*4));
        nodes.forEach((node,i)=>{
          const p=set[i];
          let dx=0,dy=0,spin=0;
          if (sea) { dx=x; dy=y+(id==='fish'&&i===1 ? .09*motion*Math.sin(phase*5):0); }
          else if(rocket) dy=motion;
          else if(id==='medallion'&&!reduced) spin=180*(1-Math.cos(Math.PI*t));
          else if(id==='border') dy=motion*.48*Math.sin(i-phase*2);
          else if(id!=='house') { dx=p.x*motion*.14; dy=p.y*motion*.14; }
          node.setAttribute('transform','rotate('+spin+') translate('+(p.x+dx)+' '+(p.y+dy)+')');
        });
        frame=requestAnimationFrame(paint);
      }
      frame=requestAnimationFrame(paint);
    }

    /* --- persistence ---------------------------------------------------------------- */
    const storage=SafeStorage.local, prefix='toybox.pattern-blocks.v2.';
    let starter=false;
    function read(key) {
      try { return JSON.parse(storage.getItem(key)); } catch (_) { return null; }
    }
    function boardKey() { return prefix+(mode==='free'?'free':cardId); }
    function save() {
      if (drag) return;
      if (starter) {
        starter=mode==='cards' && cardId==='fish' && pieces.length===4 &&
          G.cardComplete(pieces,effTargets().filter((_,i)=>i!==2));
      }
      tray.classList.toggle('start',starter);
      storage.setItem(boardKey(),JSON.stringify({pieces,starter}));
      storage.setItem(prefix+'last',JSON.stringify({mode,cardId,done}));
      renderOutline();
    }
    function readBoard() {
      const data=read(boardKey());
      starter=!!data?.starter;
      pieces=(data?.pieces||[]).map(p=>({...p,id:uid++}));
      renderPieces();
      checkCard(false);
      tray.classList.toggle('start',starter);
    }
    function restore() {
      const last=read(prefix+'last');
      const old=read(STORE_KEY);
      const state=last||old;
      mode=state?.mode==='free'?'free':'cards';
      cardId=CARDS.CARDS.some(c=>c.id===state?.cardId)?state.cardId:'fish';
      done=state?.done||{};
      if (last || read(boardKey())) return;
      const shift=cardShift(cardId);
      if (old?.v===1 && Array.isArray(old.pieces)) {
        cardsRow.classList.toggle('is-shown',mode==='cards');
        const r=wrap.getBoundingClientRect(), unit=Math.min(64,Math.max(40,r.width/15));
        const b=G.bounds(CARDS.targets(cardId));
        const off=G.nearestLattice({x:r.width/unit/2-(b.minX+b.maxX)/2,y:r.height/unit/2-(b.minY+b.maxY)/2});
        pieces=old.pieces.filter(p=>G.SHAPES[p.s]).map(p=>{
          let rot=((p.r|0)%12+12)%12;
          if(G.LATTICE_SHAPES[p.s] && rot%2) rot=(rot+1)%12;
          return {shape:p.s,x:(+p.x||0)-off.x+shift.x,y:(+p.y||0)-off.y+shift.y,rot};
        });
      } else {
        starter=true;
        pieces=effTargets().filter((_,i)=>i!==2);
      }
      save();
    }

    function renderPieces() {
      gPieces.innerHTML = '';
      pieces.forEach(function (p) { gPieces.appendChild(pieceEl(p)); });
    }

    /* --- keyboard (a freebie for desktop use) ------------------------------------------ */
    function onKey(e) {
      if (drag) return;
      stopShow();
      if (e.key === 'Escape') { arm(null); deselect(); }
      else if ((e.key === 'Delete' || e.key === 'Backspace') && selected) {
        removePiece(selected); sound.play('delete'); save();
      } else if ((e.key === 'r' || e.key === 'R') && canTurn(selected)) {
        turnSelected();

      }
    }
    window.addEventListener('keydown', onKey);

    /* --- go ---------------------------------------------------------------------------- */
    buildChips();
    restore();
    setMode(mode);
    ro = new ResizeObserver(resize);
    ro.observe(wrap);

    function onHidden() { if(document.hidden) { cancelDrag(); stopShow(); save(); } }
    document.addEventListener('visibilitychange', onHidden);

    window.PatternBlocks.destroy = function () {
      document.removeEventListener('pointerdown',secondFinger,true);

      save();
      stopShow();
      if (clearTimer) { clearTimeout(clearTimer); clearTimer = null; }
      disarmClear();
      if (ro) ro.disconnect();
      document.removeEventListener('visibilitychange', onHidden);
      window.removeEventListener('keydown', onKey);
      root.innerHTML = '';
    };
  }

  window.PatternBlocks = { mount: mount, destroy: function () {} };
})();
