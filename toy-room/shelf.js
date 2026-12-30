/* Toy Box — the shelf list.
 *
 * The settled structure (owner, 2026-08-28): each substantial toy is its own
 * standalone app, and this room is a navigation layer that LINKS to them.
 * One entry per toy: `href` is where the app lives (a sibling folder while
 * everything is served from one origin). `soon` entries render as honest
 * non-tappable placeholders until their app exists — and on those, `soon`
 * alone draws the "Coming soon" badge, so `subtitle` still describes the TOY.
 * The pegs card carried both and printed "Coming soon" twice on one card.
 *
 * `href` uses each toy's PUBLIC folder name, which drops the private folder's
 * `-app` suffix — `pattern-blocks-app/` publishes as `/pattern-blocks/`, the
 * convention site/README.md sets and `/pattern-pegs/` already follows live. So
 * these links resolve on the published site and NOT against a server pointed
 * at the private repository root; QA the shelf from a publish candidate laid
 * out with the public names, the way the other apps here are checked.
 *
 * `art` is a self-contained inline SVG shown on the card. It is shelf
 * decoration, deliberately NOT the toy's live geometry: the card should read
 * at 60 px, and each app draws the real thing on its own screen.
 */
(function (root) {
  'use strict';

  var TOYS = [
    {
      id: 'pattern-blocks',
      title: 'Pattern Blocks',
      subtitle: 'Build pictures with shapes',
      href: '../pattern-blocks/',
      // Fish card paths in screen coordinates, with the same five pieces.
      art: `<svg viewBox="-2.45 -2 4.45 4" aria-hidden="true">
        <defs><linearGradient id="cut" x1=".7" y1="0" x2=".4" y2="1"><stop stop-color="#fff2cd"/><stop offset="1" stop-color="#985421"/></linearGradient></defs>
        <g stroke="url(#cut)" stroke-width=".055" stroke-linejoin="round">
          <path fill="#ffc53d" d="M1 0 .5 -.866H-.5L-1 0 -.5 .866H.5Z"/>
          <path fill="#ff6b6b" d="M-1 -1.732 -2 0H-1L-.5 -.866Z"/>
          <path fill="#6bcb77" d="M-.5 -.866H.5L0 -1.732ZM.5 .866H-.5L0 1.732ZM.5 -.866 1 0 1.5 -.866Z"/>
        </g>
        <circle cx=".59" cy="-.31" r=".092" fill="#49332c"/>
        <g stroke="#489ba4" fill="#c5f3ee" stroke-width=".035"><circle cx="1.52" cy="-1.2" r=".11"/><circle cx="1.75" cy="-1.55" r=".16"/></g>
      </svg>`,
    },
    {
      id: 'pattern-pegs-and-beads',
      title: 'Pattern Pegs & Beads',
      subtitle: 'Five games with beads and pegs',
      href: '../pattern-pegs/',
      art: `<svg viewBox="0 0 240 208" aria-hidden="true">
        <defs><linearGradient id="rod"><stop stop-color="#915126"/><stop offset=".65" stop-color="#ffd293"/><stop offset="1" stop-color="#b16628"/></linearGradient>
        <linearGradient id="edge" x1=".75" y1="0" x2=".4" y2="1"><stop stop-color="#fff0ad"/><stop offset="1" stop-color="#693922"/></linearGradient></defs>
        <g fill="url(#rod)" stroke="#935222" stroke-width="2">
          <rect x="57" y="63" width="14" height="117" rx="7"/><rect x="113" y="9" width="14" height="171" rx="7"/><rect x="169" y="111" width="14" height="69" rx="7"/>
          <rect x="25" y="177" width="190" height="19" rx="9"/></g>
        <g stroke="url(#edge)" stroke-width="3" stroke-linejoin="round">
          <circle fill="#e86262" cx="64" cy="152" r="24"/><rect x="40" y="79" width="48" height="48" rx="10" fill="#5b8dd9"/>
          <rect x="96" y="129" width="48" height="48" rx="10" fill="#6fbf73"/><circle fill="#9a6ad6" cx="120" cy="103" r="24"/>
          <path fill="#ffc53d" d="M120 22 129 40 149 43 134 57 138 77 120 67 102 77 106 57 91 43 111 40Z"/>
          <circle fill="#5b8dd9" cx="176" cy="152" r="24"/>
        </g>
      </svg>`,
    },
    {
      id: 'bead-frame',
      title: 'Bead Frame',
      subtitle: 'Slide a hundred beads',
      href: '../bead-frame/',
      art: `<svg viewBox="0 0 240 184" aria-hidden="true">
        <defs><linearGradient id="bp" x2="0" y2="1"><stop stop-color="#ff9cc0"/><stop offset="1" stop-color="#e83a7c"/></linearGradient>
        <linearGradient id="bv" x2="0" y2="1"><stop stop-color="#b897ff"/><stop offset="1" stop-color="#7a3fe0"/></linearGradient></defs>
        <rect x="8" y="12" width="224" height="160" rx="16" fill="#fff4e4" stroke="#efb46f" stroke-width="13"/>
        <path d="M22 50H218" stroke="#c59a52" stroke-width="3"/><ellipse cx="33.0" cy="50" rx="8.4" ry="15" fill="url(#bp)"/><ellipse cx="50.2" cy="50" rx="8.4" ry="15" fill="url(#bp)"/><ellipse cx="67.4" cy="50" rx="8.4" ry="15" fill="url(#bp)"/><ellipse cx="84.6" cy="50" rx="8.4" ry="15" fill="url(#bp)"/><ellipse cx="101.8" cy="50" rx="8.4" ry="15" fill="url(#bp)"/><ellipse cx="119.0" cy="50" rx="8.4" ry="15" fill="url(#bv)"/><ellipse cx="136.2" cy="50" rx="8.4" ry="15" fill="url(#bv)"/><ellipse cx="153.4" cy="50" rx="8.4" ry="15" fill="url(#bv)"/><ellipse cx="170.6" cy="50" rx="8.4" ry="15" fill="url(#bv)"/><ellipse cx="187.8" cy="50" rx="8.4" ry="15" fill="url(#bv)"/><path d="M22 92H218" stroke="#c59a52" stroke-width="3"/><ellipse cx="33.0" cy="92" rx="8.4" ry="15" fill="url(#bp)"/><ellipse cx="50.2" cy="92" rx="8.4" ry="15" fill="url(#bp)"/><ellipse cx="67.4" cy="92" rx="8.4" ry="15" fill="url(#bp)"/><ellipse cx="84.6" cy="92" rx="8.4" ry="15" fill="url(#bp)"/><ellipse cx="101.8" cy="92" rx="8.4" ry="15" fill="url(#bp)"/><ellipse cx="119.0" cy="92" rx="8.4" ry="15" fill="url(#bv)"/><ellipse cx="136.2" cy="92" rx="8.4" ry="15" fill="url(#bv)"/><ellipse cx="153.4" cy="92" rx="8.4" ry="15" fill="url(#bv)"/><ellipse cx="170.6" cy="92" rx="8.4" ry="15" fill="url(#bv)"/><ellipse cx="187.8" cy="92" rx="8.4" ry="15" fill="url(#bv)"/><path d="M22 134H218" stroke="#c59a52" stroke-width="3"/><ellipse cx="33.0" cy="134" rx="8.4" ry="15" fill="url(#bp)"/><ellipse cx="50.2" cy="134" rx="8.4" ry="15" fill="url(#bp)"/><ellipse cx="67.4" cy="134" rx="8.4" ry="15" fill="url(#bp)"/><ellipse cx="84.6" cy="134" rx="8.4" ry="15" fill="url(#bp)"/><ellipse cx="128.0" cy="134" rx="8.4" ry="15" fill="url(#bp)"/><ellipse cx="145.2" cy="134" rx="8.4" ry="15" fill="url(#bv)"/><ellipse cx="162.4" cy="134" rx="8.4" ry="15" fill="url(#bv)"/><ellipse cx="179.6" cy="134" rx="8.4" ry="15" fill="url(#bv)"/><ellipse cx="196.8" cy="134" rx="8.4" ry="15" fill="url(#bv)"/><ellipse cx="214.0" cy="134" rx="8.4" ry="15" fill="url(#bv)"/>
      </svg>`,
    },
    {
      id: 'soroban-garden',
      title: 'Soroban Garden',
      subtitle: 'Make numbers on an abacus',
      href: '../soroban-garden/',
      art: `<svg viewBox="0 0 240 184" aria-hidden="true">
        <defs><linearGradient id="sp" x2="0" y2="1"><stop stop-color="#ff9cc0"/><stop offset="1" stop-color="#e83a7c"/></linearGradient>
        <linearGradient id="sv" x2="0" y2="1"><stop stop-color="#b897ff"/><stop offset="1" stop-color="#7a3fe0"/></linearGradient></defs>
        <rect x="22" y="12" width="196" height="160" rx="14" fill="#fff4e4" stroke="#b8793d" stroke-width="13"/>
        <path d="M60 18V166" stroke="#c59a52" stroke-width="4"/><path d="M39 32L52 22H68L81 32L68 42H52Z" fill="url(#sv)"/><path d="M39 82L52 72H68L81 82L68 92H52Z" fill="url(#sp)"/><path d="M39 112L52 102H68L81 112L68 122H52Z" fill="url(#sp)"/><path d="M39 132L52 122H68L81 132L68 142H52Z" fill="url(#sp)"/><path d="M39 152L52 142H68L81 152L68 162H52Z" fill="url(#sp)"/><path d="M100 18V166" stroke="#c59a52" stroke-width="4"/><path d="M79 52L92 42H108L121 52L108 62H92Z" fill="url(#sv)"/><path d="M79 82L92 72H108L121 82L108 92H92Z" fill="url(#sp)"/><path d="M79 102L92 92H108L121 102L108 112H92Z" fill="url(#sp)"/><path d="M79 122L92 112H108L121 122L108 132H92Z" fill="url(#sp)"/><path d="M79 152L92 142H108L121 152L108 162H92Z" fill="url(#sp)"/><path d="M140 18V166" stroke="#c59a52" stroke-width="4"/><path d="M119 32L132 22H148L161 32L148 42H132Z" fill="url(#sv)"/><path d="M119 82L132 72H148L161 82L148 92H132Z" fill="url(#sp)"/><path d="M119 102L132 92H148L161 102L148 112H132Z" fill="url(#sp)"/><path d="M119 132L132 122H148L161 132L148 142H132Z" fill="url(#sp)"/><path d="M119 152L132 142H148L161 152L148 162H132Z" fill="url(#sp)"/><path d="M180 18V166" stroke="#c59a52" stroke-width="4"/><path d="M159 52L172 42H188L201 52L188 62H172Z" fill="url(#sv)"/><path d="M159 92L172 82H188L201 92L188 102H172Z" fill="url(#sp)"/><path d="M159 112L172 102H188L201 112L188 122H172Z" fill="url(#sp)"/><path d="M159 132L172 122H188L201 132L188 142H172Z" fill="url(#sp)"/><path d="M159 152L172 142H188L201 152L188 162H172Z" fill="url(#sp)"/><path d="M28 67H212" stroke="#b8793d" stroke-width="7"/>
      </svg>`,
    },
  ];

  root.ToyBoxShelf = { TOYS: TOYS };
})(typeof window !== 'undefined' ? window : globalThis);
