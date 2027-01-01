import { isSliding } from './transition.ts';

/** One glass shape per page. The order matches `shape()` in the shader. */
export const SHAPES: Record<string, number> = { '/': 0, '/activity': 1, '/wallet': 2, '/token': 3, '/about': 4, '/coins': 5 };
const ORB = 6;

const VERTEX = `#version 300 es
in vec2 p; void main(){ gl_Position = vec4(p, 0., 1.); }`;

const FRAGMENT = `#version 300 es
precision highp float;
uniform vec2 uRes, uCenter, uTilt;
uniform float uTime, uSize, uMix, uSpin, uPulse;
uniform int uFrom, uTo;
out vec4 color;

float hash(vec2 p){ p = fract(p * vec2(123.34, 456.21)); p += dot(p, p + 45.32); return fract(p.x * p.y); }
float noise(vec2 p){ vec2 i = floor(p), f = fract(p); f = f*f*(3.-2.*f);
  return mix(mix(hash(i), hash(i+vec2(1,0)), f.x), mix(hash(i+vec2(0,1)), hash(i+vec2(1,1)), f.x), f.y); }
float fbm(vec2 p){ return noise(p)*.55 + noise(p*2.1+7.)*.3 + noise(p*4.3+3.)*.15; }
mat2 rot(float a){ float c = cos(a), s = sin(a); return mat2(c,-s,s,c); }

// The sky: night at the top, violet and blue light rising from below. u is 0..1, y up.
vec3 sky(vec2 u){
  float aspect = uRes.x / uRes.y, t = uTime * .035;
  vec2 q = vec2(u.x * aspect, u.y);
  float warp = fbm(q * 1.3 + vec2(t, -t*.6));
  float veil = fbm(vec2(q.x * 1.5 + warp * 1.5 - t, q.y * .65 + warp * .5));
  vec3 c = mix(vec3(.115,.085,.43), vec3(.018,.02,.075), smoothstep(-.05, .8, u.y));
  c += vec3(.27,.11,.78) * smoothstep(.45, .86, veil) * .8 * smoothstep(1.15, .1, u.y);
  c += vec3(.07,.24,.82) * smoothstep(.5, .9, fbm(q * 1.1 + vec2(-t, 4. + warp))) * .75 * smoothstep(1., 0., u.y);
  vec2 g = (gl_FragCoord.xy * 0. + u * uRes) / 46.;
  vec2 cell = floor(g); float h = hash(cell);
  vec2 off = fract(g) - vec2(fract(h*17.), fract(h*31.)) * .8 - .1;
  c += vec3(.62,.66,1.) * step(.86, h) * smoothstep(.045, 0., length(off)) * (.35 + .35*sin(uTime*.8 + h*40.));
  return c;
}
// Studio lights that only the glass can see.
vec3 studio(vec3 d){
  vec3 c = mix(vec3(.1,.03,.36), vec3(.2,.3,.95), smoothstep(-.7,.9,d.y + d.x*.35));
  c += vec3(1.05,1.,1.12) * smoothstep(.62, .84, dot(d, normalize(vec3(-.55,.75,.45)))) * 1.5;
  c += vec3(.25,.62,1.1) * smoothstep(.55, .95, dot(d, normalize(vec3(.9,.05,.3)))) * 1.1;
  c += vec3(.95,.32,1.15) * smoothstep(.4, .95, dot(d, normalize(vec3(-.5,-.8,.2)))) * 1.1;
  c += vec3(.8,.85,1.) * smoothstep(.05, .0, abs(d.y - .32)) * .8 * smoothstep(-.4,.6,d.x);
  return c;
}
float box(vec3 p, vec3 b, float r){ vec3 q = abs(p) - b + r; return length(max(q,0.)) + min(max(q.x,max(q.y,q.z)),0.) - r; }
// Pointy-top hexagon, like the mark.
float hex(vec3 p, float r, float h, float e){
  p = abs(p); const vec3 k = vec3(-.8660254,.5,.57735);
  p.xy = p.yx; p.xy -= 2.*min(dot(k.xy,p.xy),0.)*k.xy;
  vec2 d = vec2(length(p.xy - vec2(clamp(p.x,-k.z*r,k.z*r), r))*sign(p.y-r), p.z-h) + e;
  return min(max(d.x,d.y),0.) + length(max(d,0.)) - e;
}
float capsule(vec3 p, vec3 a, vec3 b, float r){ vec3 q=p-a, n=b-a; return length(q - n*clamp(dot(q,n)/dot(n,n),0.,1.)) - r; }
float smin(float a, float b, float k){ float h = max(k-abs(a-b),0.)/k; return min(a,b) - h*h*k*.25; }
float smax(float a, float b, float k){ return -smin(-a,-b,k); }

float shape(int s, vec3 p){
  if (s == 0) {
    float ring = smax(hex(p,.76,.19,.07), -hex(p,.5,1.,.05), .09);
    return min(smin(ring, capsule(p, vec3(.1,-.1,0), vec3(.76,-.76,0), .12), .1), length(p) - .24);
  }
  if (s == 1) {
    float d = 9.;
    for (int i = -1; i <= 1; i++) { vec3 q = p - vec3(0, float(i)*.5, 0); q.xz *= rot(float(i)*.5 + uTime*.25*float(i)); d = min(d, box(q, vec3(.56,.17,.56), .09)); }
    return d;
  }
  if (s == 2) {
    vec3 q = p; q.xy *= rot(-.65);
    vec3 r = q - vec3(0,.5,0);
    float d = length(vec2(length(r.xy) - .33, r.z)) - .135;
    d = smin(d, box(q - vec3(0,-.34,0), vec3(.095,.56,.095), .05), .09);
    d = smin(d, box(q - vec3(.2,-.78,0), vec3(.19,.085,.09), .04), .05);
    return smin(d, box(q - vec3(.17,-.5,0), vec3(.15,.085,.09), .04), .05);
  }
  if (s == 3) {
    float d = hex(p,.8,.15,.06);
    vec3 q = vec3(p.xy, abs(p.z) - .17);
    d = smax(d, -hex(q,.62,.055,.03), .03);
    float m = smax(hex(q,.34,.05,.02), -hex(q,.22,1.,.02), .02);
    return min(d, min(m, capsule(q, vec3(0), vec3(.3,-.3,0), .055)));
  }
  if (s == 4) {
    const float g = .58; vec3 i = clamp(floor(p/g + .5), -1., 1.); vec3 q = p - g*i;
    float d = length(q) - .165;
    vec3 a = abs(p);
    float rx = max(length(q.yz) - .035, a.x - g), ry = max(length(q.xz) - .035, a.y - g), rz = max(length(q.xy) - .035, a.z - g);
    return min(d, min(rx, min(ry, rz)));
  }
  if (s == 5) {
    float a = length(p.xy), d = smax(a - .76, abs(p.z) - .15, .1);
    d = smax(d, -max(abs(a - .58) - .035, .1 - abs(p.z)), .03);
    d = smin(d, hex(p, .3, .19, .05), .04);
    for (int i = 0; i < 3; i++) { float t = uTime*.5 + float(i)*2.094; d = min(d, length(p - vec3(cos(t)*.98, sin(t*.9)*.5, sin(t)*.98)) - .085); }
    return d;
  }
  return length(p) - .78;
}
float map(vec3 p){
  p.yz *= rot(uTilt.y); p.xz *= rot(uTilt.x + uSpin);
  float d = shape(uTo, p);
  if (uMix < 1.) { float m = sin(uMix*3.14159); d = mix(shape(uFrom, p), d, uMix) - m*.06; }
  return d - sin(length(p)*7. - uPulse*9.) * .035 * exp(-uPulse*2.2) * step(.001, uPulse);
}
vec3 normal(vec3 p){ vec2 e = vec2(.0025,-.0025);
  return normalize(e.xyy*map(p+e.xyy) + e.yyx*map(p+e.yyx) + e.yxy*map(p+e.yxy) + e.xxx*map(p+e.xxx)); }

void main(){
  vec2 u = gl_FragCoord.xy / uRes;
  vec3 c = sky(u);
  vec2 q = (gl_FragCoord.xy - uCenter) / uSize;
  float far = length(q);
  c += (vec3(.3,.18,.95)*.5 + vec3(.1,.3,1.)*.18) * exp(-far*far*.62) * .75;
  if (far < 1.35) {
    vec3 ro = vec3(0,0,4.2), rd = normalize(vec3(q*.262, -1.));
    float t = 2.9, near = 1.; bool hit = false;
    for (int i = 0; i < 56; i++) { float d = map(ro + rd*t); near = min(near, d); if (d < .0018) { hit = true; break; } t += d*.82; if (t > 5.6) break; }
    if (hit) {
      vec3 p = ro + rd*t, n = normal(p), r = refract(rd, n, .74);
      float fres = .05 + .95*pow(1. - max(dot(-rd,n),0.), 3.6), s = .05;
      for (int i = 0; i < 26; i++) { float d = -map(p + r*s); if (d < .003) break; s += max(d, .012); }
      vec3 n2 = -normal(p + r*s);
      vec3 o = refract(r, n2, 1.32); if (dot(o,o) < .01) o = reflect(r, n2);
      // A little dispersion splits the light at the edges.
      vec3 through = vec3(studio(normalize(o + n2*.1)).r, studio(o).g, studio(normalize(o - n2*.1)).b);
      vec3 body = sky(clamp(u + o.xy*.2, 0., 1.))*1.3 + through*.95;
      body *= mix(vec3(1.), vec3(.66,.6,1.08), 1. - exp(-s*1.2));
      vec3 glass = mix(body, studio(reflect(rd,n))*1.5, clamp(fres + .06, 0., 1.));
      glass += vec3(1.) * pow(max(dot(reflect(rd,n), normalize(vec3(-.5,.75,.55))),0.), 60.) * 1.3;
      c = glass;
    } else {
      // Softens the silhouette without a second pass.
      c = mix(vec3(.55,.55,1.), c, smoothstep(0., 2.2/uSize, near));
    }
  }
  c += (hash(gl_FragCoord.xy + fract(uTime)) - .5) * .018;
  color = vec4(pow(max(c, 0.), vec3(.95)), 1.);
}`;

const UNIFORMS = ['uRes', 'uCenter', 'uTilt', 'uTime', 'uSize', 'uMix', 'uSpin', 'uPulse', 'uFrom', 'uTo'] as const;
const MORPH_MS = 750;

export interface SceneControl {
  goTo: (path: string) => void;
  destroy: () => void;
}

/**
 * Draws the backdrop and the glass object. The object sits on whichever element
 * carries `data-scene`, so layout stays in CSS. Returns null where WebGL 2 is
 * missing, and the CSS gradient behind the canvas stays.
 */
export function startScene(canvas: HTMLCanvasElement, path: string, still: boolean): SceneControl | null {
  const gl = canvas.getContext('webgl2', { antialias: false, alpha: false, powerPreference: 'low-power' });
  if (!gl) return null;
  const program = gl.createProgram();
  for (const [type, source] of [[gl.VERTEX_SHADER, VERTEX], [gl.FRAGMENT_SHADER, FRAGMENT]] as const) {
    const shader = gl.createShader(type)!;
    gl.shaderSource(shader, source);
    gl.compileShader(shader);
    gl.attachShader(program, shader);
  }
  gl.linkProgram(program);
  if (!gl.getProgramParameter(program, gl.LINK_STATUS)) return null;
  gl.useProgram(program);
  gl.bindBuffer(gl.ARRAY_BUFFER, gl.createBuffer());
  gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 3, -1, -1, 3]), gl.STATIC_DRAW);
  gl.enableVertexAttribArray(0);
  gl.vertexAttribPointer(gl.getAttribLocation(program, 'p'), 2, gl.FLOAT, false, 0, 0);
  const at = Object.fromEntries(UNIFORMS.map((n) => [n, gl.getUniformLocation(program, n)])) as Record<(typeof UNIFORMS)[number], WebGLUniformLocation | null>;

  let from = SHAPES[path] ?? ORB, to = from, morphAt = -MORPH_MS;
  let quality = 1, frozen = still, frame = 0, ticks = 0, slow = 0, last = 0, clock = 20, dead = false;
  let anchor: Element | null = null;
  let x = 0, y = 0, size = 0, offX = 0, offY = 0, offSize = 0;
  let mx = 0, my = 0, tx = 0, ty = 0, spin = 0, spinSpeed = 0, pulseAt = -1e9;

  const resize = () => {
    const w = canvas.clientWidth, h = canvas.clientHeight;
    // Glass is soft, so about a pixel per CSS pixel is plenty. Large screens get fewer.
    const scale = Math.min(Math.min(1.25, devicePixelRatio || 1), Math.sqrt(1_100_000 / Math.max(1, w * h))) * quality;
    canvas.width = Math.max(1, Math.round(w * scale));
    canvas.height = Math.max(1, Math.round(h * scale));
    gl.viewport(0, 0, canvas.width, canvas.height);
  };
  const place = (decay: number) => {
    const el = document.querySelector('.page:not(.page-copy) [data-scene]');
    if (el) {
      const box = el.getBoundingClientRect();
      const nx = box.left + box.width / 2, ny = box.top + box.height / 2, ns = Math.min(box.width, box.height) / 2;
      // On a new page the object glides over from where it was instead of jumping.
      if (anchor && el !== anchor) [offX, offY, offSize] = [x - nx, y - ny, size - ns];
      offX *= decay; offY *= decay; offSize *= decay;
      x = nx + offX; y = ny + offY; size = ns + offSize;
    } else {
      y = -9999;
    }
    anchor = el;
  };
  const draw = (now: number) => {
    const s = canvas.width / Math.max(1, canvas.clientWidth);
    const t = Math.min(1, (now - morphAt) / MORPH_MS);
    const swing = to === 1 || to === 4 ? clock * 0.28 : Math.sin(clock * 0.45) * 0.55;
    gl.uniform2f(at.uRes, canvas.width, canvas.height);
    gl.uniform2f(at.uCenter, x * s, canvas.height - y * s);
    gl.uniform1f(at.uSize, Math.max(1, size * s));
    gl.uniform2f(at.uTilt, swing + tx * 0.5, (to === 1 || to === 4 ? 0.42 : 0.12) + Math.sin(clock * 0.6) * 0.06 + ty * 0.35);
    gl.uniform1f(at.uTime, clock);
    gl.uniform1f(at.uSpin, spin);
    gl.uniform1f(at.uMix, 1 - (1 - t) ** 3);
    gl.uniform1f(at.uPulse, Math.max(0, (now - pulseAt) / 1000));
    gl.uniform1i(at.uFrom, from);
    gl.uniform1i(at.uTo, to);
    gl.drawArrays(gl.TRIANGLES, 0, 3);
  };
  /** One finished picture: for reduced motion and for devices too slow to animate it. */
  const drawStill = () => {
    if (dead) return;
    from = to;
    anchor = null;
    offX = offY = offSize = 0;
    place(0);
    draw(performance.now());
  };
  const loop = (now: number) => {
    if (dead || frozen) return;
    frame = requestAnimationFrame(loop);
    const dt = Math.min(100, now - last);
    last = now;
    ticks++;
    place(Math.exp(-dt / 150));
    const visible = y + size * 1.4 > 0 && y - size * 1.4 < canvas.clientHeight;
    // Save power when only the sky shows, and leave room for a page slide.
    if (!visible && ticks % 6) return;
    if (isSliding() && ticks % 2) return;
    clock += (dt / 1000) * (visible ? 1 : 6);
    tx += (mx - tx) * 0.06;
    ty += (my - ty) * 0.06;
    spin += spinSpeed * (dt / 1000);
    // A tap sends it round, and it always settles facing forward.
    spinSpeed += (-spinSpeed * 1.6 - Math.sin(spin) * 3) * (dt / 1000);
    draw(now);
    // Too slow? Draw fewer pixels, then give up on motion rather than on smooth scrolling.
    if (visible && ticks > 12 && !isSliding()) slow += dt > 26 ? 1 : slow > 0 ? -0.5 : 0;
    if (slow > 14) {
      slow = 0;
      if (quality > 0.5) {
        quality *= 0.72;
        resize();
      } else if (dt > 38) {
        frozen = true;
        canvas.dataset.still = '';
        drawStill();
      }
    }
  };
  const start = () => {
    cancelAnimationFrame(frame);
    last = performance.now();
    if (frozen) drawStill();
    else if (!document.hidden) frame = requestAnimationFrame(loop);
  };
  const onResize = () => {
    resize();
    if (frozen) drawStill();
  };
  const onScroll = () => {
    if (frozen) {
      cancelAnimationFrame(frame);
      frame = requestAnimationFrame(drawStill);
    }
  };
  const onMove = (e: PointerEvent) => {
    if (e.pointerType !== 'mouse') return;
    mx = (e.clientX / innerWidth) * 2 - 1;
    my = (e.clientY / innerHeight) * 2 - 1;
  };
  const onDown = (e: PointerEvent) => {
    if (frozen || Math.hypot(e.clientX - x, e.clientY - y) > size) return;
    if ((e.target as Element).closest('a, button, input')) return;
    pulseAt = performance.now();
    spinSpeed = (e.clientX < x ? -1 : 1) * 9;
  };
  const onLost = () => {
    dead = true;
    canvas.style.visibility = 'hidden';
    document.documentElement.toggleAttribute('data-no-scene', true);
  };
  const ro = new ResizeObserver(onResize);
  ro.observe(canvas);
  canvas.addEventListener('webglcontextlost', onLost);
  document.addEventListener('visibilitychange', start);
  addEventListener('scroll', onScroll, { passive: true });
  addEventListener('pointermove', onMove, { passive: true });
  addEventListener('pointerdown', onDown, { passive: true });
  resize();
  start();

  return {
    goTo(next) {
      const shape = SHAPES[next] ?? ORB;
      if (shape === to) return;
      from = to;
      to = shape;
      morphAt = performance.now();
      if (frozen) drawStill();
    },
    destroy() {
      dead = true;
      cancelAnimationFrame(frame);
      ro.disconnect();
      canvas.removeEventListener('webglcontextlost', onLost);
      document.removeEventListener('visibilitychange', start);
      removeEventListener('scroll', onScroll);
      removeEventListener('pointermove', onMove);
      removeEventListener('pointerdown', onDown);
      gl.deleteProgram(program);
    },
  };
}
