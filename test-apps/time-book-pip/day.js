// Keep the running time signed. Only the face and the picture wrap.
(function () {
  'use strict';
  const moments = [
    ['Wake up', 'wake', 415, 420, 395],
    ['School', 'school', 420, 450, 430],
    ['Snack', 'snack', 945, 970, 935],
    ['Bath', 'bath', 1130, 1140, 1105],
    ['Bed', 'sleep', 1185, 1200, 1165]
  ];
  const scenes = [[0,'sleep'],[420,'wake'],[450,'school'],[930,'home'],
    [970,'snack'],[1140,'bath'],[1185,'story'],[1200,'sleep']];
  const mod = (v,n) => (v % n + n) % n;
  const scene = t => scenes.filter(([at]) => at <= mod(t,1440)).pop()[1];
  const shortest = (delta,period) => mod(delta,period) > period/2 ?
    mod(delta,period)-period : mod(delta,period);

  // Integrate signed angle changes, preserving sub-step travel and the original
  // finger offset. Even at twelve the inner and outer grips are independent.
  function wind(clock, step, change, hourOnly=false) {
    const svg = clock.svg;
    svg.classList.add('clock--draggable');
    svg.classList.toggle('clock--hour-only',hourOnly);
    const grips = [clock.hourHand,clock.minuteHand].map((hand,i) => {
      const dot = document.createElementNS(svg.namespaceURI,'circle');
      dot.setAttribute('r',i ? 6 : 7);
      dot.setAttribute('class',i ? 'longGrip' : 'shortGrip');
      clock.handLayer.append(dot);
      return dot;
    });
    function paint() {
      [clock.hourHand,clock.minuteHand].forEach((hand,i) => {
        for (const axis of ['x','y']) grips[i].setAttribute('c'+axis,hand.getAttribute(axis+'2'));
      });
    }
    paint();
    const set = clock.set.bind(clock);
    clock.set = t => { set(t,true); paint(); };
    function point(e) {
      const box = svg.getBoundingClientRect();
      const x = e.clientX-box.left-box.width/2, y = e.clientY-box.top-box.height/2;
      return {angle:mod(Math.atan2(x,-y)/(2*Math.PI),1), r:200*Math.hypot(x,y)/box.width};
    }
    let drag;
    svg.onpointerdown = e => {
      if (!e.isPrimary || e.button !== 0 || drag) return;
      const {angle,r} = point(e);
      if (r < 10 || r > 102) return;
      const hours = hourOnly || r < 61;
      const period = hours ? 720 : 60;
      const close = Math.abs(shortest(angle-clock.minutes/period,1))*2*Math.PI*r < 16;
      drag = {id:e.pointerId,angle,period,travel:0,done:0,close,r};
      svg.setPointerCapture(e.pointerId);
      svg.classList.add('held');
    };
    svg.onpointermove = e => {
      if (!drag || drag.id !== e.pointerId) return;
      const {angle,r} = point(e);
      if (r < 10) return;
      drag.travel += shortest(angle-drag.angle,1)*drag.period;
      drag.angle = angle;
      const snapped = Math.round(drag.travel/step)*step;
      if (snapped !== drag.done) {
        change(snapped-drag.done);
        drag.done = snapped;
        drag.moved = true;
      }
    };
    function release(e) {
      if (!drag || drag.id !== e.pointerId) return;
      if (e.type === 'pointerup' && !drag.moved && (drag.r >= 56 && (hourOnly || drag.r < 71 || drag.r > 84 || !drag.close))) {
        const period = hourOnly ? 720 : 60;
        const unit = hourOnly ? 60 : Math.max(step,5);
        const target = Math.round(drag.angle*period/unit)*unit;
        change(shortest(target-clock.minutes,period));
      }
      drag = null;
      svg.classList.remove('held');
    }
    svg.onpointerup = svg.onpointercancel = svg.onlostpointercapture = release;
    svg.setAttribute('tabindex','0');
    svg.onkeydown = e => {
      if (['ArrowLeft','ArrowRight','ArrowUp','ArrowDown'].includes(e.key)) {
        e.preventDefault();
        change((['ArrowLeft','ArrowDown'].includes(e.key)?-1:1)*step);
      }
    };
  }
  window.Pip = {moments, scenes, mod, scene, shortest, wind};
})();
