// The live layer behind every page: one full-screen fragment shader, with a
// different scene per page. Drawn small and at 30 fps, then stretched.
// Without WebGL the page keeps its flat CSS colour.

import { onFrame } from '../core/clock.js';
import { on } from '../core/bus.js';
import { isStill, isLite } from '../core/perf.js';
import { pulse } from './pulse.js';

const SCENES = { introduction: 0, about: 1, interests: 2, music: 3, creations: 4, thoughts: 5, memories: 6, currently: 7, interact: 8, notfound: 7 };

const VERTEX = 'attribute vec2 p; void main() { gl_Position = vec4(p, 0.0, 1.0); }';

const FRAGMENT = `
precision mediump float;
uniform vec2 size;
uniform float time, hit, beat, scene, scroll;
uniform vec2 mouse;

const vec3 INK = vec3(.039,.039,.047), CHALK = vec3(.933,.933,.91), ACID = vec3(.49,.98,.17),
  ULTRA = vec3(.165,.122,.84), TEAL = vec3(.043,.545,.54), FLARE = vec3(.96,.15,.06), LILAC = vec3(.55,.53,.95);

float hash(vec2 p) { return fract(sin(dot(p, vec2(41.3, 289.1))) * 43758.5453); }
float noise(vec2 p) {
  vec2 i = floor(p), f = fract(p); f = f * f * (3. - 2. * f);
  return mix(mix(hash(i), hash(i + vec2(1,0)), f.x), mix(hash(i + vec2(0,1)), hash(i + vec2(1,1)), f.x), f.y);
}
float line(float v, float w) { return step(abs(fract(v - .5) - .5), w); }
float ring(vec2 p, float r, float w) { return step(abs(length(p) - r), w); }
mat2 turn(float a) { return mat2(cos(a), -sin(a), sin(a), cos(a)); }

// Corrupted-signal offset: some horizontal blocks jump sideways for a beat.
float tear(vec2 uv) {
  float row = floor(uv.y * 14. + hash(vec2(beat, 3.)) * 9.);
  float on = step(.9 - hit * .12, hash(vec2(row, beat)));
  return on * (hash(vec2(beat, row)) - .5) * .22;
}

vec3 sheet(vec2 p, vec2 uv) {
  vec3 c = CHALK;
  vec2 q = p - vec2(.35, .05) - mouse * .05;
  // slabs sliding past
  for (int i = 0; i < 4; i++) {
    float k = float(i);
    vec2 s = turn(-.5 + k * .06) * p;
    float x = fract(s.x * .22 + time * (.015 + k * .006) + k * .27);
    float band = step(x, .05 + k * .012) * step(abs(s.y - (k - 1.5) * .42), .07 + .02 * k);
    c = mix(c, i == 1 ? LILAC : (i == 3 ? ACID : INK), band * (i == 2 ? .9 : .8));
  }
  float a = atan(q.y, q.x);
  for (int i = 1; i <= 6; i++) {
    float r = float(i) * .17 + hit * .012 * float(i);
    float gap = step(.18, fract(a / 6.283 + time * (mod(float(i), 2.) * .1 - .05) + float(i) * .21));
    c = mix(c, INK, ring(q, r, i == 4 ? .006 : .0018) * gap);
  }
  c = mix(c, INK, max(line(p.x * 1.6 + .2, .0016), line(p.y * 2.3, .0022)) * .45);
  float blob = step(length(q) - .3 - .08 * noise(q * 5. + time * .4), 0.);
  c = mix(c, mix(LILAC, ULTRA, noise(q * 3. - time * .2)), blob * .9);
  c = mix(c, INK, step(.62, noise(q * vec2(3., 22.) + time)) * blob * .5);
  return c;
}

vec3 crt(vec2 p) {
  vec2 q = p * (1. + .22 * dot(p, p)) + vec2(time * .02, scroll * .25) - mouse * .03;
  vec3 c = ACID;
  float thin = max(line(q.x * 9., .025), line(q.y * 11., .03));
  float fat = max(line(q.x * 1.5, .009), line(q.y * 1.8, .011));
  // picket marks marching across the middle
  vec2 m = vec2(q.x * 7. - time * 1.4 + q.y * 1.6, q.y);
  float post = step(abs(fract(m.x) - .5), .09) * step(abs(q.y - scroll * .25 - .02), .26);
  c = mix(c, vec3(1., .98, .55), step(abs(fract(m.x + .34) - .5), .09) * step(abs(q.y - scroll * .25 - .1), .3));
  c = mix(c, CHALK, post);
  c = mix(c, ULTRA, post * step(abs(fract(m.x) - .5), .03));
  c = mix(c, vec3(.0,.6,.05), step(.66, noise(q * 2.2 + time * .25)) * .45);
  c = mix(c, INK, thin * .55);
  c = mix(c, INK, fat);
  return c;
}

vec3 photocopy(vec2 p) {
  vec3 c = ULTRA;
  vec2 q = turn(time * .03) * (p - vec2(-.4, .2));
  float warp = noise(q * 3.) * .2 + noise(q * 9.) * .04;
  c = mix(c, LILAC, step(.55, fract((length(q) + warp) * 14. - time * .3)) * step(length(q), .85));
  vec2 g = turn(.5) * p * 34.;
  float dots = step(length(fract(g) - .5), .15 + .3 * noise(p * 1.7 - time * .12));
  c = mix(c, INK, dots * step(.3, p.x + noise(p * 3.) * .4 - .2));
  float ray = step(.86, fract(atan(p.y + .5, p.x - .8) * 9. + time * .12));
  c = mix(c, ACID, ray * step(.62, length(p - vec2(.8, -.5))) * step(p.y, -.1 + hit * .1));
  return c;
}

vec3 lens(vec2 p) {
  vec2 q = p - vec2(mouse.x * .04, .12 + scroll * .12);
  float d = length(q * vec2(.8, 1.));
  vec3 c = mix(vec3(.09,.08,.12), vec3(.36,.31,.5), exp(-d * d * 2.2));
  c += LILAC * exp(-pow(length(q * vec2(1., 1.5) - vec2(0,.05)) * 3., 2.)) * (1. + hit * .5);
  c += vec3(1., .92, 1.) * exp(-pow(length(q * vec2(1.4, 3.)) * 4.5, 2.));
  float horizon = -.02 - q.x * q.x * .09;
  c *= 1. - .4 * step(q.y, horizon) * exp(-(horizon - q.y) * 3.);
  c += CHALK * step(abs(q.y - horizon), .0025) * exp(-q.x * q.x * 2.);
  for (int i = 0; i < 6; i++) {
    float k = float(i);
    float y = fract(k * .17 + time * (.05 + hash(vec2(k, 1.)) * .05)) * 2. - 1.;
    c = mix(c, CHALK, ring(q - vec2((hash(vec2(k, 2.)) - .5) * .08, y), .012 + hash(vec2(k, 3.)) * .045 + hit * .006, .0022) * .85);
  }
  c = mix(c, CHALK, ring(q, .72 + hit * .02, .003) * .4);
  return c;
}

vec3 tunnel(vec2 p) {
  vec2 q = p - vec2(.05, .02) - mouse * .1;
  float a = atan(q.y, q.x), r = max(abs(q.x), abs(q.y) * 1.3);
  float z = .28 / max(r, .001) + time * .55 + hit * .06;
  float sector = floor(a * 11. / 6.283);
  float shade = hash(vec2(sector, floor(z * 2.2)));
  vec3 c = vec3(step(.5, shade) * .72 + .1 * shade);
  c = mix(c, INK, line(a * 22. / 6.283, .08));
  c = mix(c, LILAC, step(.93, hash(vec2(floor(z * 5.), sector))));
  c = mix(c, ACID, ring(p, .5 + .03 * sin(time), .012) * step(.3, fract(a / 6.283 - time * .12)));
  c *= smoothstep(0., .3, r);
  return c * .62;
}

vec3 paper(vec2 p) {
  vec3 c = vec3(.984, .984, .968);
  float y = p.y * 26. + scroll * 40.;
  float row = floor(y);
  float bar = step(abs(fract(y) - .5), .12) * step(.82, hash(vec2(row, 7.)));
  float x = fract(p.x * .3 + time * (.02 + hash(vec2(row, 1.)) * .05) + hash(vec2(row, 2.)));
  c = mix(c, hash(vec2(row, 4.)) > .7 ? ULTRA : INK, bar * step(x, .1) * step(.55, abs(p.x)) * .8);
  c = mix(c, FLARE, step(abs(p.x + .62), .0016));
  return c;
}

vec3 blueprint(vec2 p) {
  vec3 c = LILAC;
  for (int i = 0; i < 7; i++) {
    float k = fract(float(i) / 7. + time * .035);
    vec2 q = turn((1. - k) * .7) * (p - mouse * .06 * k);
    float box = max(abs(q.x) / 1.4, abs(q.y));
    c = mix(c, i == 3 ? INK : CHALK, step(abs(box - k * k * 1.5), .0016 + k * .004));
  }
  c = mix(c, CHALK, max(line(p.x * 12., .012), line(p.y * 12., .012)) * .3);
  c = mix(c, ULTRA, step(.64, noise(p * 2.4 + time * .1)) * step(.5, fract(p.y * 90.)) * .55);
  return c;
}

vec3 mosh(vec2 p) {
  vec2 block = floor(vec2(p.x * 9. + noise(p * 2.) * 2., p.y * 24.));
  float n = hash(block + floor(time * .7 + hash(block) * 4.));
  vec3 c = vec3(.96);
  c = mix(c, ACID, step(.9, n));
  c = mix(c, FLARE, step(.965, n));
  c = mix(c, LILAC, step(.6, noise(vec2(p.x * 1.2 - time * .12, floor(p.y * 40.) * .4))) * step(.3, abs(p.x)));
  c = mix(c, INK, step(.985, n));
  c = mix(c, INK, step(.5, fract(p.y * 120.)) * .07);
  c = mix(c, c.brg, step(.8, noise(vec2(floor(p.y * 7.), floor(time * 1.3)))) * step(.4, abs(p.x)));
  return c;
}

vec3 machine(vec2 p) {
  vec3 c = INK;
  float y = p.y + .08;
  float z = .42 / max(abs(y), .02);
  float grid = max(line(p.x * z * 2.4, .035 * z * .5), line(z * 2. - time * 1.6, .06));
  c = mix(c, y < 0. ? ACID : ULTRA, grid * smoothstep(.02, .3, abs(y)));
  c += ACID * step(abs(y), .004 + hit * .008);
  float sun = step(length(p - vec2(.45, .28)), .2 + hit * .02) * step(.4, fract(p.y * 30. - time));
  return mix(c, FLARE, sun);
}

vec3 paint(vec2 p, vec2 uv) {
  if (scene < .5) return sheet(p, uv);
  if (scene < 1.5) return crt(p);
  if (scene < 2.5) return photocopy(p);
  if (scene < 3.5) return lens(p);
  if (scene < 4.5) return tunnel(p);
  if (scene < 5.5) return paper(p);
  if (scene < 6.5) return blueprint(p);
  if (scene < 7.5) return mosh(p);
  return machine(p);
}

void main() {
  vec2 uv = gl_FragCoord.xy / size;
  vec2 p = (gl_FragCoord.xy * 2. - size) / min(size.x, size.y) * .72;
  float jump = tear(uv);
  p.x += jump;
  // Colour fringe: red and blue are read from slightly different places.
  vec2 split = vec2(.004 + hit * .014 + abs(jump) * .1, 0.) * (.4 + dot(p, p));
  vec3 c = paint(p, uv);
  c.r = paint(p + split, uv).r;
  c.b = paint(p - split, uv).b;
  c += (hash(gl_FragCoord.xy + fract(time)) - .5) * .09;
  gl_FragColor = vec4(c, 1.);
}`;

export function initBackdrop() {
  const canvas = document.createElement('canvas');
  canvas.className = 'backdrop';
  canvas.setAttribute('aria-hidden', 'true');
  const gl = canvas.getContext('webgl', { antialias: false, powerPreference: 'low-power' });
  if (!gl) return;

  const compile = (type, source) => {
    const shader = gl.createShader(type);
    gl.shaderSource(shader, source);
    gl.compileShader(shader);
    if (!gl.getShaderParameter(shader, gl.COMPILE_STATUS)) throw new Error(gl.getShaderInfoLog(shader));
    return shader;
  };
  let uniforms;
  const build = () => {
    const program = gl.createProgram();
    gl.attachShader(program, compile(gl.VERTEX_SHADER, VERTEX));
    gl.attachShader(program, compile(gl.FRAGMENT_SHADER, FRAGMENT));
    gl.linkProgram(program);
    gl.useProgram(program);
    gl.bindBuffer(gl.ARRAY_BUFFER, gl.createBuffer());
    gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 3, -1, -1, 3]), gl.STATIC_DRAW);
    const at = gl.getAttribLocation(program, 'p');
    gl.enableVertexAttribArray(at);
    gl.vertexAttribPointer(at, 2, gl.FLOAT, false, 0, 0);
    uniforms = Object.fromEntries(['size', 'time', 'hit', 'beat', 'scene', 'scroll', 'mouse'].map((name) => [name, gl.getUniformLocation(program, name)]));
  };
  build();
  canvas.addEventListener('webglcontextlost', (event) => event.preventDefault());
  canvas.addEventListener('webglcontextrestored', build);
  document.body.prepend(canvas);

  let scene = 0;
  let last = 0;
  const mouse = [0, 0];
  const resize = () => {
    const scale = isLite() || window.innerWidth < 760 ? 0.45 : 0.62;
    canvas.width = Math.round(window.innerWidth * scale);
    canvas.height = Math.round(window.innerHeight * scale);
    gl.viewport(0, 0, canvas.width, canvas.height);
    last = 0;
  };
  const draw = (now) => {
    const still = isStill();
    gl.uniform2f(uniforms.size, canvas.width, canvas.height);
    gl.uniform1f(uniforms.time, still ? 4 : now / 1000);
    gl.uniform1f(uniforms.hit, pulse.hit);
    gl.uniform1f(uniforms.beat, still ? 1 : pulse.count % 97);
    gl.uniform1f(uniforms.scene, scene);
    gl.uniform1f(uniforms.scroll, Math.min(4, window.scrollY / Math.max(1, window.innerHeight)));
    gl.uniform2f(uniforms.mouse, still ? 0 : mouse[0], still ? 0 : mouse[1]);
    gl.drawArrays(gl.TRIANGLES, 0, 3);
  };
  window.addEventListener('resize', resize);
  window.addEventListener('pointermove', (event) => {
    mouse[0] = event.clientX / window.innerWidth - 0.5;
    mouse[1] = 0.5 - event.clientY / window.innerHeight;
  }, { passive: true });
  on('page:show', ({ id }) => {
    scene = SCENES[id] ?? 0;
    last = 0;
    draw(performance.now());
  });
  on('motion:change', resize);
  resize();
  onFrame((time, delta, now) => {
    if (document.hidden || isLite() || document.querySelector('dialog.game')) return;
    if (last && (isStill() || now - last < 32)) return;
    last = now;
    draw(now);
  });
}
