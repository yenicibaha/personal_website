import { AdditiveBlending, BufferAttribute, BufferGeometry, CustomBlending, DstColorFactor, Group, Mesh, PlaneGeometry, Points, ShaderMaterial, ZeroFactor } from "three";

// A surprise at the end of the road: touch the Empire State Building and its windows go dark, light up again as a name,
// the crown changes colour and fireworks go off behind it. A blinking light on the mast is the only hint.
const LENGTH = 17, LETTERS: Record<string, string[]> = { B: ["11110", "10001", "10001", "11110", "10001", "10001", "11110"], A: ["01110", "10001", "10001", "11111", "10001", "10001", "10001"], H: ["10001", "10001", "10001", "11111", "10001", "10001", "10001"] };
const HUE = "vec3 hue(float h){ return .5 + .5*cos(6.2832*(h + vec3(0., .33, .67))); }";

/** Local space: x to the right, y up, z towards the car; the origin is the foot of the tower. */
export function createParty(still: boolean) {
  const group = new Group(), t = { value: -1 }, clock = { value: 0 }, high = { value: 800 };
  const rows = [..."BAHA"].flatMap((c) => [...LETTERS[c], "00000"]).slice(0, -1), bits = rows.map((r) => parseInt(r, 2)); // 31 rows of 5
  const name = new Mesh(new PlaneGeometry(26.4, 84), new ShaderMaterial({ transparent: true, premultipliedAlpha: true, depthWrite: false, uniforms: { t, bits: { value: bits } },
    vertexShader: "varying vec2 p; void main(){ p = position.xy + vec2(13.2, 42.); gl_Position = projectionMatrix*modelViewMatrix*vec4(position, 1.); }",
    fragmentShader: `uniform float t, bits[31]; varying vec2 p; ${HUE} float hash(vec2 p){ return fract(sin(dot(p, vec2(12.9898, 78.233)))*43758.5453); }
      void main(){ float sweep = smoothstep(0., .06, t*.75 - p.y/84.), gone = smoothstep(${(LENGTH - 1.6).toFixed(1)}, ${LENGTH.toFixed(1)}, t), dark = sweep*(1. - gone)*.93;
        vec2 dot_ = vec2((p.x - 2.7)/4.2, (83. - p.y)/2.65); float on = 0.; if (dot_.x > 0. && dot_.x < 5. && dot_.y > 0. && dot_.y < 31.) { int row = int(dot_.y); float v = 0.; for (int i = 0; i < 31; i++) if (i == row) v = bits[i]; on = mod(floor(v/pow(2., 4. - floor(dot_.x)) + .001), 2.); }
        vec2 window = fract(vec2(dot_.x*2., dot_.y)); float pane = smoothstep(.06, .16, window.x)*smoothstep(.94, .84, window.x)*smoothstep(.10, .2, window.y)*smoothstep(.92, .82, window.y);
        float lit = on*pane*smoothstep(0., .25, t - 1.7 - (1. - dot_.y/31.)*1.5 - hash(floor(vec2(dot_.x*2., dot_.y)))*.5);
        vec3 c = mix(vec3(1., .86, .58), hue(floor(dot_.y/8.)*.25 - t*.16), smoothstep(5., 6.5, t)*(1. - smoothstep(13., 14.5, t))*.8);
        gl_FragColor = vec4(c*lit*2.1*(1. - gone), dark); }` })); name.position.set(0, 97, 6.05); group.add(name);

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

  const shows = [name, sparks, ...group.children.filter((m) => (m as Mesh).material === dye)], show = (on: boolean) => shows.forEach((m) => { m.visible = on && !(still && m === sparks); }); show(false);
  return {
    group,
    get on() { return t.value >= 0 && !still; },
    /** With reduced motion the name simply stands there, and goes at the next touch. */
    start() { if (still) { t.value = t.value < 0 ? 4.9 : -1; show(t.value >= 0); } else { t.value = 0; show(true); } },
    tick(dt: number, now: number, height: number) { high.value = height; clock.value = still ? 0.46 : now; if (t.value < 0 || still) return; t.value += dt; if (t.value > LENGTH) { t.value = -1; show(false); } },
  };
}
