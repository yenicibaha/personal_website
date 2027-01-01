import { AdditiveBlending, BufferAttribute, BufferGeometry, CustomBlending, DstColorFactor, Group, Mesh, PlaneGeometry, Points, ShaderMaterial, ZeroFactor } from "three";

// On the way to the Empire State Building somebody takes over its lights: window after window flickers and goes out, until
// those still burning spell a name. At the end of the road there is a surprise: touch the tower, or type the name, for
// colours and fireworks. A blinking light on the mast is the only hint.
const LENGTH = 17, TAKEOVER = 9; // seconds the lights need at the very least, however fast the car is
// Ten floors a letter; every column is three windows wide.
const A = ["00100", "01110", "11011", "10001", "10001", "11111", "11111", "10001", "10001", "10001"], LETTERS: Record<string, string[]> = { A, B: ["11110", "11111", "10001", "10001", "11110", "11110", "10001", "10001", "11111", "11110"], H: ["10001", "10001", "10001", "10001", "11111", "11111", "10001", "10001", "10001", "10001"] };
const HUE = "vec3 hue(float h){ return .5 + .5*cos(6.2832*(h + vec3(0., .33, .67))); }";
const NIGHT = "vec3 night(float d){ return vec3(.088, .050, .135)*smoothstep(30., 620., d)*.55; }"; // the haze in front of a black wall

/** Local space: x to the right, y up, z towards the car; the origin is the foot of the tower. */
export function createParty(still: boolean) {
  const group = new Group(), t = { value: -1 }, clock = { value: 0 }, high = { value: 800 }, hack = { value: 0 }; let wanted = 0;
  const bits = [..."BAHA"].flatMap((c) => ["00000", ...LETTERS[c], "00000"]).slice(0, 47).map((r) => parseInt(r, 2)); // 47 floors of 5
  // The windows of the tower are 1.5 by 1.8 metres. Each has its own moment: it stutters, then it is out, or it is part of the name.
  const lights = new ShaderMaterial({ transparent: true, premultipliedAlpha: true, depthWrite: false, uniforms: { t, clock, hack, bits: { value: bits } },
    vertexShader: "varying vec3 p, eye; varying float d; void main(){ vec4 q = modelMatrix*vec4(position, 1.), e = viewMatrix*q; p = position; eye = (inverse(modelMatrix)*vec4(cameraPosition, 1.)).xyz; d = length(e.xyz); gl_Position = projectionMatrix*e; }",
    fragmentShader: `uniform float t, clock, hack, bits[47]; varying vec3 p, eye; varying float d; ${HUE} ${NIGHT} float hash(vec2 p){ return fract(sin(dot(p, vec2(12.9898, 78.233)))*43758.5453); }
      void main(){ vec3 ray = normalize(p - eye); bool front = p.y > 54. && p.y < 139.6;
        vec2 q = p.xy + ray.xy/max(-ray.z, .05)*(front ? (abs(p.x) < 6.75 ? .62 : 2.) : .6); // where the look meets the wall behind this sheet
        float party = smoothstep(.3, 1.2, t)*(1. - smoothstep(${(LENGTH - 1.6).toFixed(1)}, ${LENGTH.toFixed(1)}, t));
        if (p.y > 139.6) { // the floodlit crown: one setback after the other fails
          float h = q.y > 186. ? .10 : q.y > 166. ? .18 : q.y > 161. ? .27 : q.y > 152. ? .38 : .52, k = (hack - h)/.07, off = step(1., k) + step(0., k)*step(k, 1.)*step(.45 - k*.3, hash(vec2(floor(clock*13.), h)));
          float a = min(off, 1.)*.985*(1. - party); gl_FragColor = vec4(night(d)*a, a); return; }
        vec2 cell = vec2(floor((q.x + 11.25)/1.5), floor((138.6 - q.y)/1.8)), in_ = vec2(fract((q.x + 11.25)/1.5), fract((138.6 - q.y)/1.8)), f = fwidth(vec2(p.x/1.5, p.y/1.8));
        float on = 0., col = floor(cell.x/3.); if (front && col >= 0. && col < 5. && cell.y >= 0. && cell.y < 47.) { int row = int(cell.y); float v = 0.; for (int i = 0; i < 47; i++) if (i == row) v = bits[i]; on = mod(floor(v/pow(2., 4. - col) + .001), 2.); }
        float pane = smoothstep(.17 - f.x, .22 + f.x, in_.x)*smoothstep(1.02 + f.x, .96 - f.x, in_.x)*smoothstep(.08 - f.y, .14 + f.y, in_.y)*smoothstep(.94 + f.y, .86 - f.y, in_.y); pane = mix(pane, .62, smoothstep(.5, 1.2, max(f.x, f.y)));
        float own = hash(cell + 3.), near = hash(floor(cell/vec2(4., 5.)) + 40.), h = on > .5 ? .22 + .68*own : .03 + .85*mix(own, near, .42), k = (hack - h)/.05, beat = hash(cell + floor(clock*15. + own*9.)*.37);
        float stutter = step(0., k)*step(k, 1.), done = step(1., k), slip = step(.02, hack)*step(hack, .985)*step(.988, hash(vec2(cell.y, floor(clock*9.)))); // now and then a whole floor drops out
        float lit = on*done + stutter*step(.5, beat)*(.5 + .5*on), out_ = max(max(done, stutter), slip);
        lit *= 1. - slip*.85; if (t >= 0.) { float r = cell.y/47.; lit = on*max(1. - smoothstep(.0, .5, t), smoothstep(0., .25, t - 1. - r*1.5 - own*.4)); out_ = 1.; }
        float stone = smoothstep(.05, .95, hack)*.97, dark = mix(stone, max(out_*.985, stone*.0), pane); if (hack <= 0. && t < 0.) dark = 0.;
        vec3 c = mix(mix(vec3(1., .86, .58), vec3(1., .76, .42), own*.7), hue(floor((cell.y - 1.)/12.)*.25 - t*.16), smoothstep(5., 6.5, t)*(1. - smoothstep(13., 14.5, t))*.8); c = mix(c, vec3(.45, 1., .68), stutter*(1. - done)*.55);
        gl_FragColor = vec4(c*lit*pane*(1.75 + .6*own) + night(d)*dark, dark); }` });
  for (const [w, y0, y1, z] of [[27.6, 54.2, 139.6, 6.05], [23.4, 139.6, 152, 2.7], [18.8, 152, 161, 0.7], [11.2, 161, 166.2, -3], [8.4, 166.2, 178.2, -5.4], [6.8, 178.2, 186.2, -5.3], [1.6, 186.2, 211.6, -7.9], [37, 40.6, 55, 8.7], [46, 13.6, 41, 11.7], [55, 4.9, 14, 16.9]]) { const m = new Mesh(new PlaneGeometry(w, y1 - y0).translate(0, (y0 + y1) / 2, z), lights); m.renderOrder = 1; group.add(m); }

  // The lit crown is dyed: these sheets multiply what is behind them.
  const dye = new ShaderMaterial({ transparent: true, depthWrite: false, blending: CustomBlending, blendSrc: DstColorFactor, blendDst: ZeroFactor, uniforms: { t }, vertexShader: "varying float y; void main(){ y = position.y; gl_Position = projectionMatrix*modelViewMatrix*vec4(position, 1.); }",
    fragmentShader: `uniform float t; varying float y; ${HUE} void main(){ float k = smoothstep(.6, 1.6, t)*(1. - smoothstep(${(LENGTH - 1.6).toFixed(1)}, ${LENGTH.toFixed(1)}, t)); vec3 flag = mix(vec3(1.5, .06, .05), vec3(1.5), step(.5, fract(y*.0 + t*.5))); vec3 c = mix(flag, hue(t*.16)*1.6, smoothstep(5., 6., t)*(1. - smoothstep(13., 14., t))); gl_FragColor = vec4(mix(vec3(1.), c, k), 1.); }` });
  for (const [w, y0, y1, z] of [[23.2, 139.9, 151, 2.6], [18.7, 151.9, 160, 0.6], [5.9, 166, 182, -5.5]]) { const m = new Mesh(new PlaneGeometry(w, y1 - y0), dye); m.position.set(0, (y0 + y1) / 2, z); m.renderOrder = 2; group.add(m); }

  // Fireworks: every shell climbs, bursts and falls. All of it is worked out on the graphics card.
  const SHELLS = 22, SPARKS = 130, from: number[] = [], way: number[] = [], data: number[] = []; let seed = 7; const random = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
  for (let i = 0; i < SHELLS; i++) { const at = 2.6 + i * 0.5 + random() * 0.4, side = i % 2 ? 1 : -1, x = side * (10 + random() * 26), y = 146 + random() * 62, z = -24 - random() * 30, size = 20 + random() * 14, h = random();
    for (let j = 0; j < SPARKS; j++) { const a = random() * 6.2832, c = random() * 2 - 1, r = Math.sqrt(1 - c * c), k = size * (0.82 + random() * 0.18); from.push(x, y, z); way.push(Math.cos(a) * r * k, c * k, Math.sin(a) * r * k); data.push(at, h, j < 16 ? j / 16 : -1, random()); } }
  const g = new BufferGeometry(); g.setAttribute("position", new BufferAttribute(new Float32Array(from), 3)); g.setAttribute("way", new BufferAttribute(new Float32Array(way), 3)); g.setAttribute("data", new BufferAttribute(new Float32Array(data), 4));
  const sparks = new Points(g, new ShaderMaterial({ transparent: true, depthWrite: false, blending: AdditiveBlending, uniforms: { t, high }, vertexShader: `uniform float t, high; attribute vec3 way; attribute vec4 data; varying vec3 c; ${HUE}
      void main(){ float q = t - data.x; vec3 p = position; float a = 0., size = 1.; vec3 tone = mix(hue(data.y), vec3(1., .82, .5), .25);
        if (q < 0.) { float k = 1. + q/.9 - data.z*.12; if (data.z >= 0. && k > 0.) { p.y = mix(60., position.y, 1. - (1. - k)*(1. - k)); a = (1. - data.z)*.8; tone = vec3(1., .75, .45); } }
        else { p += way*(1. - exp(-2.6*q)) - vec3(0., 3.2*q*q, 0.); a = exp(-q*1.05)*smoothstep(3., 1.8, q)*(q > .9 ? .45 + .9*step(.5, fract(q*6. + data.w*7.)) : 1.2); size = 1.9; tone = mix(vec3(1.), tone, smoothstep(0., .25, q)); }
        c = tone*a*7.; vec4 e = modelViewMatrix*vec4(p, 1.); gl_Position = a > .004 ? projectionMatrix*e : vec4(2., 2., 2., 1.); gl_PointSize = max(2., size*projectionMatrix[1][1]*high*.5/-e.z); }`,
    fragmentShader: "varying vec3 c; void main(){ float r = length(gl_PointCoord - .5)*2.; gl_FragColor = vec4(c*pow(max(0., 1. - r), 1.6), 1.); }" })); sparks.frustumCulled = false; group.add(sparks);

  const hint = new Mesh(new PlaneGeometry(7, 7), new ShaderMaterial({ transparent: true, depthWrite: false, blending: AdditiveBlending, uniforms: { clock }, vertexShader: "varying vec2 u; void main(){ u = uv - .5; gl_Position = projectionMatrix*modelViewMatrix*vec4(position, 1.); }",
    fragmentShader: "uniform float clock; varying vec2 u; void main(){ float r = max(0., 1. - length(u)*2.), beat = pow(.5 + .5*sin(clock*3.4), 6.); gl_FragColor = vec4(vec3(1., .08, .05)*(pow(r, 3.)*2.5 + pow(r, 14.)*8.)*beat, 1.); }" })); hint.position.set(0, 212.4, -8); group.add(hint);

  const shows = [sparks, ...group.children.filter((m) => (m as Mesh).material === dye)], show = (on: boolean) => shows.forEach((m) => { m.visible = on && !(still && m === sparks); }); show(false);
  return {
    group,
    /** How much of the tower should be taken over, from the place on the road: 0 is its end, -1 the last screen, and so on back. */
    near(u: number) { wanted = t.value >= 0 ? 1 : u < -0.35 ? 0.58 * Math.max(0, (u + 5.4) / 5.05) ** 1.3 : Math.min(1, 0.58 + (0.42 * (u + 0.35)) / 0.3); }, // the last letters are left for the end of the road
    get on() { return t.value >= 0 && !still; },
    /** With reduced motion the name simply stands there, and goes at the next touch. */
    start() { if (still) { t.value = t.value < 0 ? 4.9 : -1; show(t.value >= 0); } else { t.value = 0; show(true); } },
    tick(dt: number, now: number, height: number) { high.value = height; clock.value = still ? 0.46 : now; hack.value = still ? (wanted > 0.97 ? 1 : 0) : hack.value + Math.max(-dt * 0.5, Math.min(dt / TAKEOVER, wanted - hack.value)); if (t.value < 0 || still) return; t.value += dt; if (t.value > LENGTH) { t.value = -1; show(false); } },
  };
}
