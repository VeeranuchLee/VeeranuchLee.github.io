/* Little movements for a painted animal (owner, 2026-12-28: "only move a bit. come to life for
   few seconds"). No video: a WebGL shader bends the plate's own pixels around a few soft handles
   (a head, a tail, an ear) and slides the lid over an eye. Every handle fades to nothing at its
   rim and every movement starts and ends at rest, so there is no seam in space or in time.

   Coordinates are plate pixels. A handle: c centre, r radii, p pivot, a degrees, d [dx,dy],
   s swell, f cycles per second, t [start,end] in seconds, m "nod" moves one way and back. */
(() => {
  "use strict";
  const MAX = 6, EYES = 2;
  const VERTEX = "attribute vec2 q;varying vec2 v;void main(){v=vec2(q.x*.5+.5,.5-q.y*.5);gl_Position=vec4(q,0.,1.);}";
  const FRAGMENT = `precision highp float;varying vec2 v;uniform sampler2D art;uniform vec2 plate;uniform vec4 box;
uniform vec4 area[${MAX}];uniform vec4 move[${MAX}];uniform vec2 pivot[${MAX}];uniform vec4 eye[${EYES}];uniform float shut[${EYES}];
void main(){vec2 p=box.xy+v*box.zw;vec2 home=p;
for(int i=0;i<${MAX};i++){if(area[i].z<=0.)continue;float w=1.-smoothstep(.4,1.,length((p-area[i].xy)/area[i].zw));if(w<=0.)continue;
vec2 o=p-pivot[i]-move[i].yz*w;float a=-move[i].x*w;p=pivot[i]+mat2(cos(a),sin(a),-sin(a),cos(a))*o/(1.+move[i].w*w);}
vec3 paint=texture2D(art,p/plate).rgb;
for(int i=0;i<${EYES};i++){if(eye[i].z<=0.||shut[i]<=0.)continue;vec2 e=(p-eye[i].xy)/eye[i].zw;float r=length(e);if(r>=1.25)continue;
vec2 above=vec2(p.x,eye[i].y-eye[i].w*(1.75-.25*e.y));vec3 fur=texture2D(art,above/plate).rgb*(1.-.06*(e.y+1.));
float edge0=-1.2+2.*shut[i]*1.1-.35*e.x*e.x;float lid=1.-smoothstep(edge0-.18,edge0+.18,e.y);float rim=1.-smoothstep(.7,1.25,r);
float lash=shut[i]*(1.-smoothstep(.0,.3,abs(e.y-edge0+.1)))*(1.-smoothstep(.75,1.,abs(e.x)));
paint=mix(paint,mix(fur,fur*.35,lash),max(lid,lash)*rim);}
vec2 edge=min(v,1.-v)*box.zw;float soft=smoothstep(0.,10.,min(edge.x,edge.y));
gl_FragColor=vec4(paint*soft,soft);}`;

  window.makeAlive = (stage, image, animals) => {
    const canvas = document.createElement("canvas");
    canvas.className = "alive"; canvas.hidden = true; canvas.setAttribute("aria-hidden", "true");
    stage.append(canvas);
    const gl = canvas.getContext("webgl", { premultipliedAlpha: true, antialias: false });
    if (!gl) return { play: () => false };
    const program = gl.createProgram();
    for (const [type, source] of [[gl.VERTEX_SHADER, VERTEX], [gl.FRAGMENT_SHADER, FRAGMENT]]) {
      const shader = gl.createShader(type); gl.shaderSource(shader, source); gl.compileShader(shader);
      if (!gl.getShaderParameter(shader, gl.COMPILE_STATUS)) throw new Error(gl.getShaderInfoLog(shader));
      gl.attachShader(program, shader);
    }
    gl.linkProgram(program); gl.useProgram(program);
    gl.bindBuffer(gl.ARRAY_BUFFER, gl.createBuffer());
    gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 3, -1, -1, 3]), gl.STATIC_DRAW);
    const q = gl.getAttribLocation(program, "q"); gl.enableVertexAttribArray(q); gl.vertexAttribPointer(q, 2, gl.FLOAT, false, 0, 0);
    gl.bindTexture(gl.TEXTURE_2D, gl.createTexture());
    for (const [key, value] of [[gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE], [gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE], [gl.TEXTURE_MIN_FILTER, gl.LINEAR], [gl.TEXTURE_MAG_FILTER, gl.LINEAR]]) gl.texParameteri(gl.TEXTURE_2D, key, value);
    gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGB, gl.RGB, gl.UNSIGNED_BYTE, image);
    const at = (name) => gl.getUniformLocation(program, name);
    const W = image.naturalWidth, H = image.naturalHeight;
    gl.uniform2f(at("plate"), W, H);
    const ease = (x) => { const c = Math.min(1, Math.max(0, x)); return c * c * (3 - 2 * c); };

    function draw(plan, now) {
      const area = [], move = [], pivot = [], eye = [], shut = [];
      for (let i = 0; i < MAX; i += 1) {
        const h = plan.handles[i];
        if (!h) { area.push(0, 0, 0, 0); move.push(0, 0, 0, 0); pivot.push(0, 0); continue; }
        const [from, to] = h.t || [0, plan.seconds];
        const u = now - from, span = to - from;
        const envelope = u <= 0 || u >= span ? 0 : Math.min(ease(u / Math.min(.45, span / 2)), ease((span - u) / Math.min(.6, span / 2)));
        const phase = 2 * Math.PI * h.f * u;
        const swing = envelope * (h.m === "nod" ? (1 - Math.cos(phase)) / 2 : Math.sin(phase));
        area.push(...h.c, ...h.r);
        move.push((h.a || 0) * Math.PI / 180 * swing, (h.d ? h.d[0] : 0) * swing, (h.d ? h.d[1] : 0) * swing, (h.s || 0) * swing);
        pivot.push(...(h.p || h.c));
      }
      for (let i = 0; i < EYES; i += 1) {
        const e = plan.eyes && plan.eyes[i];
        eye.push(...(e || [0, 0, 0, 0]));
        shut.push(e ? Math.max(0, ...plan.blinks.map((b) => ease(1 - Math.abs(now - b) / .13))) : 0);
      }
      gl.uniform4fv(at("area"), area); gl.uniform4fv(at("move"), move); gl.uniform2fv(at("pivot"), pivot);
      gl.uniform4fv(at("eye"), eye); gl.uniform1fv(at("shut"), shut);
      gl.drawArrays(gl.TRIANGLES, 0, 3);
    }
    let frame = 0;
    function show(plan) {
      const x0 = Math.max(0, Math.min(...plan.handles.map((h) => h.c[0] - h.r[0])) - 14), y0 = Math.max(0, Math.min(...plan.handles.map((h) => h.c[1] - h.r[1])) - 14);
      const x1 = Math.min(W, Math.max(...plan.handles.map((h) => h.c[0] + h.r[0])) + 14), y1 = Math.min(H, Math.max(...plan.handles.map((h) => h.c[1] + h.r[1])) + 14);
      Object.assign(canvas.style, { left: x0 / W * 100 + "%", top: y0 / H * 100 + "%", width: (x1 - x0) / W * 100 + "%", height: (y1 - y0) / H * 100 + "%" });
      canvas.hidden = false;
      const scale = Math.min(2, window.devicePixelRatio || 1) * stage.clientWidth / W;
      canvas.width = Math.round((x1 - x0) * scale); canvas.height = Math.round((y1 - y0) * scale);
      gl.viewport(0, 0, canvas.width, canvas.height);
      gl.uniform4f(at("box"), x0, y0, x1 - x0, y1 - y0);
    }
    return {
      /* One animal at a time; a second tap starts again. */
      play(name) {
        const plan = animals[name];
        cancelAnimationFrame(frame);
        if (!plan || !stage.clientWidth || matchMedia("(prefers-reduced-motion: reduce)").matches) { canvas.hidden = true; return false; }
        show(plan);
        let start = null;
        const step = (stamp) => {
          if (start === null) start = stamp;
          const now = (stamp - start) / 1000;
          if (now >= plan.seconds) { canvas.hidden = true; return; }
          draw(plan, now); frame = requestAnimationFrame(step);
        };
        frame = requestAnimationFrame(step);
        return true;
      },
      /* For the picture checks: one still moment. */
      hold(name, now) { cancelAnimationFrame(frame); show(animals[name]); draw(animals[name], now); gl.finish(); },
    };
  };
})();
