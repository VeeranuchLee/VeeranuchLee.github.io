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
  ];

  root.ToyBoxShelf = { TOYS: TOYS };
})(typeof window !== 'undefined' ? window : globalThis);
