import { AdditiveBlending, BufferAttribute, BufferGeometry, CustomBlending, DstColorFactor, Group, Mesh, PlaneGeometry, Points, ShaderMaterial, ZeroFactor } from "three";

// The closer the car comes, the further down the Empire State Building goes dark, and in the dark its windows spell a name.
// At the end of the road there is a surprise: touch the tower, or type the name, for colours and fireworks. A blinking
// light on the mast is the only hint.
const LENGTH = 17, LETTERS: Record<string, string[]> = { B: ["11110", "10001", "10001", "11110", "10001", "10001", "11110"], A: ["01110", "10001", "10001", "11111", "10001", "10001", "10001"], H: ["10001", "10001", "10001", "11111", "10001", "10001", "10001"] };
const HUE = "vec3 hue(float h){ return .5 + .5*cos(6.2832*(h + vec3(0., .33, .67))); }";

const NIGHT = "vec3 night(float d){ return vec3(.088, .050, .135)*smoothstep(30., 620., d)*.55; }"; // the haze in front of a black wall

/** Local space: x to the right, y up, z towards the car; the origin is the foot of the tower. */
export function createParty(still: boolean) {
  const edge = { value: 240 }, group = new Group(), t = { value: -1 }, clock = { value: 0 }, high = { value: 800 };
  const rows = [..."BAHA"].flatMap((c) => [...LETTERS[c], "00000"]).slice(0, -1), bits = rows.map((r) => parseInt(r, 2)); // 31 rows of 5
  const name = new Mesh(new PlaneGeometry(27.6, 85.6), new ShaderMaterial({ transparent: true, premultipliedAlpha: true, depthWrite: false, uniforms: { t, edge, bits: { value: bits } },
    vertexShader: "varying vec2 p; varying float d; void main(){ p = position.xy + vec2(13.2, 42.); vec4 e = modelViewMatrix*vec4(position, 1.); d = length(e.xyz); gl_Position = projectionMatrix*e; }",
    fragmentShader: `uniform float t, edge, bits[31]; varying vec2 p; varying float d; ${HUE} ${NIGHT} float hash(vec2 p){ return fract(sin(dot(p, vec2(12.9898, 78.233)))*43758.5453); }
      void main(){ float dark = smoothstep(edge - 1.5, edge + 1.5, p.y + 55.)*.985;
        vec2 dot_ = vec2((p.x - 2.7)/4.2, (83. - p.y)/2.65); float on = 0.; if (dot_.x > 0. && dot_.x < 5. && dot_.y > 0. && dot_.y < 31.) { int row = int(dot_.y); float v = 0.; for (int i = 0; i < 31; i++) if (i == row) v = bits[i]; on = mod(floor(v/pow(2., 4. - floor(dot_.x)) + .001), 2.); }
        vec2 window = fract(vec2(dot_.x*2., dot_.y)); float pane = smoothstep(.06, .16, window.x)*smoothstep(.94, .84, window.x)*smoothstep(.10, .2, window.y)*smoothstep(.92, .82, window.y);
        float lit = on*pane*smoothstep(1., 5., p.y + 55. - edge - hash(floor(vec2(dot_.x*2., dot_.y)))*6.)*(t < 0. ? 1. : max(1. - smoothstep(.0, .5, t), smoothstep(0., .25, t - 1. - dot_.y/31.*1.5 - hash(floor(vec2(dot_.x*2., dot_.y)))*.4)));
        vec3 c = mix(vec3(1., .86, .58), hue(floor(dot_.y/8.)*.25 - t*.16), smoothstep(5., 6.5, t)*(1. - smoothstep(13., 14.5, t))*.8);
        gl_FragColor = vec4(c*lit*2.1 + night(d)*dark, dark); }` })); name.position.set(0, 97, 6.05); name.renderOrder = 1; group.add(name);

  // Everything else on the front: a dark sheet before each setback. The crown lights up again for the party.
  const shade = new ShaderMaterial({ transparent: true, premultipliedAlpha: true, depthWrite: false, uniforms: { t, edge }, vertexShader: "varying float y, d; void main(){ vec4 q = modelMatrix*vec4(position, 1.), e = viewMatrix*q; y = q.y; d = length(e.xyz); gl_Position = projectionMatrix*e; }",
    fragmentShader: `uniform float t, edge; varying float y, d; ${NIGHT} void main(){ float party = step(139., y)*smoothstep(.3, 1.2, t)*(1. - smoothstep(${(LENGTH - 1.6).toFixed(1)}, ${LENGTH.toFixed(1)}, t)), a = smoothstep(edge - 1.5, edge + 1.5, y)*.985*(1. - party); gl_FragColor = vec4(night(d)*a, a); }` });
  for (const [w, y0, y1, z] of [[23.4, 139.6, 152, 2.7], [18.8, 152, 161, 0.7], [11.2, 161, 166.2, -3], [8.4, 166.2, 178.2, -5.4], [6.8, 178.2, 186.2, -5.3], [1.6, 186.2, 211.6, -7.9], [37, 40.6, 55, 8.7], [46, 13.6, 41, 11.7], [55, 4.9, 14, 16.9]]) { const m = new Mesh(new PlaneGeometry(w, y1 - y0), shade); m.position.set(0, (y0 + y1) / 2, z); m.renderOrder = 1; group.add(m); }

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
    /** How far the darkness has come down, from the place on the road: 0 is its end, -1 the last screen, and so on back. */
    near(u: number) { const at = [[-5.6, 216], [-4, 141], [-1, 104], [-0.14, 54], [-0.02, 0]]; let y = u <= at[0][0] ? 240 : 0; for (let i = 0; i < 4; i++) if (u > at[i][0] && u <= at[i + 1][0]) y = at[i][1] + ((at[i + 1][1] - at[i][1]) * (u - at[i][0])) / (at[i + 1][0] - at[i][0]); edge.value = t.value >= 0 ? Math.min(y, 54) : y; },
    get on() { return t.value >= 0 && !still; },
    /** With reduced motion the name simply stands there, and goes at the next touch. */
    start() { if (still) { t.value = t.value < 0 ? 4.9 : -1; show(t.value >= 0); } else { t.value = 0; show(true); } },
    tick(dt: number, now: number, height: number) { high.value = height; clock.value = still ? 0.46 : now; if (t.value < 0 || still) return; t.value += dt; if (t.value > LENGTH) { t.value = -1; show(false); } },
  };
}
