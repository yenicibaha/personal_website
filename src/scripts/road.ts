import {
  AdditiveBlending, BoxGeometry, BufferAttribute, BufferGeometry, CanvasTexture, CapsuleGeometry, CatmullRomCurve3, CylinderGeometry, DirectionalLight, DoubleSide, Float32BufferAttribute, Group,
  HemisphereLight, InstancedMesh, MathUtils, Matrix4, Mesh, MeshBasicMaterial, MeshStandardMaterial, PerspectiveCamera, PlaneGeometry, Points, PointsMaterial, Scene, ShaderMaterial, SphereGeometry,
  SRGBColorSpace, TextureLoader, Vector3, WebGLRenderer, type Material,
} from "three";

// The road keeps to one margin and changes sides wherever the page changes sections. It ends with the page.
const EYE = 2.6, FAR = 95, SHEET = 960;
const SPEED = 0.024, START = 3; // road units per scrolled pixel, and where the page's top is
const SWING = 2.4, TURN = 2.6, TURNS = 8; // how far a crossing goes sideways, how long it takes, the most there can be

interface House { sign: string; textures: Record<string, string> }

export function createRoad(canvas: HTMLCanvasElement, still: boolean, house: House, onStop: (atEnd: boolean) => void) {
  const renderer = new WebGLRenderer({ canvas, antialias: true, alpha: true });
  const scene = new Scene(), camera = new PerspectiveCamera(50, 1, 0.1, 400);
  const turns = new Array<number>(TURNS).fill(1e5);
  let half = 1, end = 1e5;
  // 1 in the right margin, -1 in the left one.
  const side = (s: number) => turns.reduce((v, c, i) => v - (i % 2 ? -1 : 1) * (1 + Math.tanh((s - c) / TURN)), 1);
  const x = (s: number) => SWING * side(s);
  const y = (s: number) => 0.55 * Math.sin(s * 0.083) + 0.3 * Math.sin(s * 0.19);
  const slope = (f: (s: number) => number, s: number) => (f(s + 0.05) - f(s - 0.05)) / 0.1;

  // ---- squared ground with the road drawn into it
  const uniforms = { s: { value: 0 }, turns: { value: turns }, half_: { value: 1 }, base: { value: 0 }, mid: { value: 0 }, end: { value: end } };
  const ground = new Mesh(new PlaneGeometry(1, 1, 1, 260), new ShaderMaterial({
    uniforms, transparent: true, depthWrite: false,
    vertexShader: `uniform float s, base, mid; varying vec2 w; varying float d;
      void main(){ float t = uv.y; d = mix(.6, ${FAR}., t*t); w = vec2(mid + position.x*(30. + d*5.), s + d);
        float h = .55*sin(w.y*.083) + .3*sin(w.y*.19) - base;
        gl_Position = projectionMatrix * viewMatrix * vec4(w.x, h, -d, 1.); }`,
    fragmentShader: `uniform float half_, end, turns[${TURNS}]; varying vec2 w; varying float d;
      float road(float s){ float v = 1., k = 1.; for (int i = 0; i < ${TURNS}; i++) { v -= k*(1. + tanh(clamp((s - turns[i])/${TURN}, -9., 9.))); k = -k; } return ${SWING}*v; }
      float line(float v, float width){ float f = fwidth(v); return 1. - smoothstep(width, width + f*1.4, abs(v)); }
      void main(){
        float k = (road(w.y+.05) - road(w.y-.05))/.1, off = (w.x - road(w.y))/sqrt(1. + k*k), over = w.y - (end - half_);
        float mid_ = off; if (over > 0.) off = length(vec2(off, over)); // the road closes in a half circle
        vec2 g = w/1.6, f = fwidth(g), n = abs(fract(g - .5) - .5)/max(f, vec2(1e-4)); vec2 q = (1. - min(n, 1.))*(1. - smoothstep(.12, .5, f));
        vec4 c = vec4(.70,.74,1., max(q.x, q.y)*.34);
        float a = 1. - smoothstep(half_, half_ + fwidth(off)*1.4, abs(off));
        c = mix(c, vec4(.030,.034,.085,.96), a);
        float edge = line(abs(off) - half_*.9, half_*.028); c = mix(c, vec4(.80,.84,1.,.95), edge);
        float dash = line(mid_, half_*.03)*step(.5, fract(w.y/2.4))*step(over, -half_); c = mix(c, vec4(1.,.76,.42,1.), dash);
        c.a *= exp(-d*d/2600.)*smoothstep(${FAR}., ${FAR - 25}., d);
        gl_FragColor = c;
        #include <colorspace_fragment>
      }`,
  }));
  ground.frustumCulled = false; scene.add(ground);

  const put = (parent: Group | Scene, g: BufferGeometry, m: Material, px = 0, py = 0, pz = 0) => { const o = new Mesh(g, m); o.position.set(px, py, pz); parent.add(o); return o; };
  const glow = (r: number, gr: number, b: number) => {
    const c = document.createElement("canvas"); c.width = c.height = 64;
    const k = c.getContext("2d")!, g = k.createRadialGradient(32, 32, 0, 32, 32, 32);
    g.addColorStop(0, `rgb(${r} ${gr} ${b} / 1)`); g.addColorStop(0.3, `rgb(${r} ${gr} ${b} / 0.35)`); g.addColorStop(1, `rgb(${r} ${gr} ${b} / 0)`);
    k.fillStyle = g; k.fillRect(0, 0, 64, 64);
    return new MeshBasicMaterial({ map: new CanvasTexture(c), transparent: true, blending: AdditiveBlending, depthWrite: false });
  };

  // ---- reflector posts, for a sense of speed
  const COUNT = 44, GAP = 4.4;
  const posts = new InstancedMesh(new BoxGeometry(0.05, 0.42, 0.05).translate(0, 0.21, 0), new MeshBasicMaterial({ color: "#565c86" }), COUNT);
  const lamps = new InstancedMesh(new BoxGeometry(0.07, 0.08, 0.06).translate(0, 0.4, 0.01), new MeshBasicMaterial({ color: "#ffc477" }), COUNT);
  posts.frustumCulled = lamps.frustumCulled = false; scene.add(posts, lamps);

  // ---- stars above the horizon
  const dots = new Float32Array(150 * 3);
  for (let i = 0, r = 7; i < 150; i++) { const n = () => (r = (r * 16807) % 2147483647) / 2147483647; dots.set([(n() - 0.5) * 460, 4 + n() * 90, -190], i * 3); }
  const stars = new BufferGeometry(); stars.setAttribute("position", new BufferAttribute(dots, 3));
  const sky = new Points(stars, new PointsMaterial({ size: 1.6, sizeAttenuation: false, color: "#dfe4ff", transparent: true, opacity: 0.7 }));
  scene.add(sky);

  // ---- an old Beetle, one unit wide, nose towards -z
  scene.add(new HemisphereLight("#c3ccff", "#3a2440", 2.6));
  const sun = new DirectionalLight("#ffd9b0", 3); sun.position.set(-3, 5, 4); scene.add(sun);
  const car = new Group(), wheels: Group[] = [], PAINT = "#f2752f";
  const paint = new MeshStandardMaterial({ color: PAINT, roughness: 0.32, metalness: 0.1 });
  const chrome = new MeshStandardMaterial({ color: "#dfe3f2", roughness: 0.25, metalness: 0.55 }), rubber = new MeshStandardMaterial({ color: "#0c0d14", roughness: 0.9 });
  const picture = (w: number, h: number, draw: (k: CanvasRenderingContext2D) => void) => {
    const c = document.createElement("canvas"); c.width = w; c.height = h; draw(c.getContext("2d")!);
    const t = new CanvasTexture(c); t.colorSpace = SRGBColorSpace; t.anisotropy = 8; return t;
  };
  // Windows and panel lines, unrolled: across is left to right over the roof, down is nose to tail.
  const LONG = 1.2;
  const skin = picture(1024, 1024, (k) => {
    const U = (u: number) => u * 1024, Z = (z: number) => ((z + LONG) / (2 * LONG)) * 1024;
    k.fillStyle = PAINT; k.fillRect(0, 0, 1024, 1024);
    const pane = (u0: number, u1: number, z0: number, z1: number, r: number) => {
      k.beginPath(); k.roundRect(U(u0), Z(z0), U(u1 - u0), Z(z1) - Z(z0), r); k.fillStyle = "#141b38"; k.fill(); k.lineWidth = 9; k.strokeStyle = "#d9deee"; k.stroke();
    };
    pane(0.24, 0.76, -0.5, -0.31, 26); pane(0.34, 0.66, 0.4, 0.64, 46);
    for (const [a, b] of [[0.07, 0.25], [0.75, 0.93]]) { pane(a, b, -0.3, 0.06, 22); pane(a, b, 0.11, 0.42, 34); }
    k.strokeStyle = "rgb(90 30 5 / 0.75)"; k.lineWidth = 6;
    for (let i = 0; i < 9; i++) for (const u of [0.385, 0.515]) { k.beginPath(); k.moveTo(U(u + i * 0.0125), Z(0.69)); k.lineTo(U(u + i * 0.0125), Z(0.76)); k.stroke(); }
    k.lineWidth = 5; k.beginPath(); k.roundRect(U(0.27), Z(0.8), U(0.46), Z(1.3) - Z(0.8), 70); k.stroke();
    k.beginPath(); k.roundRect(U(0.2), Z(-1.3), U(0.6), Z(-0.58) - Z(-1.3), 90); k.stroke();
  });
  const shell = () => {
    const spine = new CatmullRomCurve3([
      [-1.2, 0.34, 0.1], [-1.12, 0.47, 0.22], [-0.9, 0.59, 0.31], [-0.55, 0.67, 0.37], [-0.28, 0.91, 0.385], [0, 0.985, 0.39], [0.28, 0.965, 0.385],
      [0.55, 0.86, 0.37], [0.8, 0.71, 0.33], [1.02, 0.54, 0.27], [1.15, 0.41, 0.2], [1.2, 0.32, 0.1],
    ].map(([z, t, w]) => new Vector3(z, t, w)));
    const rows = spine.getPoints(70), N = 40, at: number[] = [], uv: number[] = [], index: number[] = [];
    rows.forEach(({ x: z, y: top, z: w }, r) => {
      const belt = Math.min(0.42, top - 0.05);
      for (let i = 0; i <= N + 2; i++) {
        const a = MathUtils.clamp((i - 1) / N, 0, 1), c = -Math.cos(a * Math.PI), h = Math.sin(a * Math.PI), low = i === 0 || i === N + 2;
        at.push(w * Math.sign(c) * Math.abs(c) ** 0.82, low ? 0.2 : belt + (top - belt) * Math.max(0, h) ** 0.82, z); uv.push(a, 1 - (z + LONG) / (2 * LONG));
        if (r && i) { const q = r * (N + 3) + i, p = q - N - 3; index.push(p - 1, q - 1, p, p, q - 1, q); }
      }
    });
    const g = new BufferGeometry(); g.setAttribute("position", new Float32BufferAttribute(at, 3)); g.setAttribute("uv", new Float32BufferAttribute(uv, 2)); g.setIndex(index); g.computeVertexNormals();
    return g;
  };
  put(car, shell(), new MeshStandardMaterial({ map: skin, roughness: 0.32, metalness: 0.1, side: DoubleSide }));
  const ball = new SphereGeometry(1, 28, 18), red = new MeshBasicMaterial({ color: "#ff3b30" });
  const blob = (m: Material, px: number, py: number, pz: number, sx: number, sy: number, sz: number) => put(car, ball, m, px, py, pz).scale.set(sx, sy, sz);
  for (const s of [-1, 1]) {
    for (const z of [-0.78, 0.78]) {
      blob(paint, s * 0.355, 0.27, z, 0.145, 0.27, 0.36);
      const w = new Group(); w.position.set(s * 0.41, 0.19, z); car.add(w); wheels.push(w);
      put(w, new CylinderGeometry(0.19, 0.19, 0.15, 24).rotateZ(Math.PI / 2), rubber);
      put(w, ball, chrome, s * 0.07).scale.set(0.03, 0.1, 0.1);
    }
    put(car, new BoxGeometry(0.12, 0.04, 0.95), rubber, s * 0.42, 0.19, 0);
    blob(chrome, s * 0.37, 0.415, 1.02, 0.058, 0.088, 0.06); blob(red, s * 0.37, 0.415, 1.045, 0.045, 0.072, 0.055);
    put(car, new PlaneGeometry(0.5, 0.45), glow(255, 60, 40), s * 0.37, 0.415, 1.13);
    blob(chrome, s * 0.36, 0.42, -1.06, 0.085, 0.085, 0.06);
    put(car, new CapsuleGeometry(0.022, 0.13, 4, 10), chrome, s * 0.22, 0.29, 1.3); // overriders
    put(car, new CylinderGeometry(0.024, 0.024, 0.16, 12).rotateX(Math.PI / 2), chrome, s * 0.1, 0.17, 1.22); // exhausts
    const beam = put(car, new PlaneGeometry(1.5, 4.6).rotateX(-Math.PI / 2), glow(255, 214, 150), s * 0.3, 0.05, -3.3); (beam.material as MeshBasicMaterial).opacity = 0.55;
  }
  for (const z of [-1.24, 1.26]) put(car, new CapsuleGeometry(0.034, 0.84, 6, 14).rotateZ(Math.PI / 2), chrome, 0, 0.27, z);
  const number = picture(512, 112, (k) => {
    k.fillStyle = "#f6f6f2"; k.fillRect(0, 0, 512, 112); k.fillStyle = "#1d3fb8"; k.fillRect(0, 0, 44, 112); k.fillStyle = "#fff"; k.font = "700 24px sans-serif"; k.textAlign = "center"; k.fillText("TR", 22, 100);
    k.fillStyle = "#0c0c0c"; k.font = "700 84px Arial, sans-serif"; k.fillText("35 YNC 45", 278, 87, 446);
  });
  put(car, new PlaneGeometry(0.46, 0.1).rotateX(-0.28), new MeshBasicMaterial({ map: number }), 0, 0.42, 1.235);
  // Roof rack with luggage.
  for (const z of [-0.16, 0.2]) put(car, new BoxGeometry(0.58, 0.02, 0.025), chrome, 0, 1.0, z);
  put(car, new BoxGeometry(0.32, 0.15, 0.36), new MeshStandardMaterial({ color: "#8a5a34", roughness: 0.8 }), -0.1, 1.085, 0.02);
  put(car, new BoxGeometry(0.17, 0.11, 0.3), new MeshStandardMaterial({ color: "#3f6fae", roughness: 0.8 }), 0.17, 1.065, 0.02);
  scene.add(car);

  // ---- Baha Apartmanı, where the road ends. Same façade pictures and measures as in city.ts.
  const home = new Group(), W = 4.64, FLOOR = 2.92, BASE = 2.52, FLOORS = 11;
  const loader = new TextureLoader(), pic = (name: string) => { const t = loader.load(house.textures[name], () => wake()); t.colorSpace = SRGBColorSpace; t.anisotropy = 8; return new MeshBasicMaterial({ map: t }); };
  const face = pic("redDark"), faceLit = pic("redLit"), shut = pic("screen"), film = pic("poster"), roof = pic("redRoof"), storey = new PlaneGeometry(W, FLOOR), opening = new PlaneGeometry(4.08, 1.76);
  shut.color.set("#5a628c"); roof.transparent = true; roof.alphaTest = 0.25;
  const night = new MeshBasicMaterial({ color: "#141c3c" }), stone = new MeshBasicMaterial({ color: "#5d6177" }), brick = new MeshBasicMaterial({ color: "#2a1c22" });
  put(home, new BoxGeometry(W, BASE + FLOORS * FLOOR, 6), brick, 0, (BASE + FLOORS * FLOOR) / 2, -3.02);
  put(home, new PlaneGeometry(W, BASE), pic("redDoorLit"), 0, BASE / 2);
  for (let f = 0; f < FLOORS; f++) {
    const base = BASE + f * FLOOR, lit = f === 1;
    put(home, storey, lit ? faceLit : face, 0, base + FLOOR / 2);
    put(home, opening, lit ? film : f % 3 ? night : shut, 0, base + 1.12, 0.02);
    put(home, new BoxGeometry(W + 0.12, 0.125, 0.3), stone, 0, base - 0.06, 0.05);
  }
  put(home, new PlaneGeometry(4.8, 1.9), roof, 0, BASE + FLOORS * FLOOR + 0.95, 0.02);
  put(home, new BoxGeometry(2.7, 0.44, 0.12), new MeshBasicMaterial({ color: "#14100e" }), 0, BASE - 0.02, 0.42);
  put(home, new PlaneGeometry(2.6, 0.36), new MeshBasicMaterial({ map: picture(1040, 144, (k) => { k.fillStyle = "#14100e"; k.fillRect(0, 0, 1040, 144); k.fillStyle = "#ffd9a0"; k.font = "700 100px 'Inter', Arial, sans-serif"; k.textAlign = "center"; k.textBaseline = "middle"; k.fillText(house.sign, 520, 78, 980); }) }), 0, BASE - 0.02, 0.49);
  put(home, new PlaneGeometry(7, 5), glow(255, 190, 110), 0, 1.4, 0.55);
  scene.add(home);

  let width = 0, height = 0, depth = 4, size = 0.6, focal = 1, reach = 1, bottom = 1e9, enter = 0, target = scrollY, now = scrollY, pending = false, last = 0;
  const m = new Matrix4();
  function draw() {
    const s = START + now * SPEED, at = s + depth, base = y(at), here = side(at);
    uniforms.s.value = s; uniforms.base.value = base; uniforms.mid.value = SWING * here;
    // The camera stays behind the car, and the picture slides so that the road stands in its margin.
    sky.position.x = SWING * here - (reach * here * 190) / focal;
    const kx = slope(x, at), turn = (kx - slope(x, at - 1.2)) * 0.4, yaw = Math.atan(kx);
    car.position.set(x(at) + half * 0.42 * Math.cos(yaw), 0.01, -depth + half * 0.42 * Math.sin(yaw));
    car.rotation.set(Math.atan(slope(y, at)), -yaw * 0.95, MathUtils.clamp(turn, -0.08, 0.08), "YXZ");
    for (const w of wheels) w.rotation.x = -at / (0.19 * size);
    const wall = end + half * 0.2, k = home.scale.x; home.visible = wall - s < FAR; home.position.set(x(wall), y(wall) - base, -(wall - s));
    // Going in: the camera leaves the car and glides to the door.
    const e = MathUtils.smootherstep(enter, 0, 1);
    camera.position.set(MathUtils.lerp(SWING * here, x(wall), e), MathUtils.lerp(EYE, y(wall) - base + 1.25 * k, e), MathUtils.lerp(0, -(wall - s) + 1.7 * k, e));
    camera.setViewOffset(width, height, -reach * here * (1 - e), height * (0.5 - HORIZON) * (1 - e), width, height);
    const first = Math.ceil((s + 1.5) / GAP);
    for (let i = 0; i < COUNT; i++) {
      const p = (first + (i >> 1)) * GAP, k = Math.sqrt(1 + slope(x, p) ** 2), side = (i % 2 ? 1 : -1) * half * 1.2 * k;
      m.makeScale(...(p > end - half ? [0, 0, 0] : [size * 1.5, size * 1.5, size * 1.5]) as [number, number, number]).setPosition(x(p) + side, y(p) - base, -(p - s));
      posts.setMatrixAt(i, m); lamps.setMatrixAt(i, m);
    }
    posts.instanceMatrix.needsUpdate = lamps.instanceMatrix.needsUpdate = true;
    renderer.render(scene, camera);
  }
  // Draws only while the car still has somewhere to go.
  function frame(ms: number) {
    const dt = Math.min(0.05, (ms - last) / 1000 || 0.016); last = ms;
    now = still ? target : MathUtils.damp(now, target, 6, dt);
    if (Math.abs(now - target) < 0.3) now = target;
    draw();
    pending = now !== target;
    if (!pending) onStop(target >= bottom - 4);
    if (pending) requestAnimationFrame(frame);
  }
  const wake = () => { if (!pending) { pending = true; last = performance.now(); requestAnimationFrame(frame); } };
  // Finds the open stretches between the page's sections: the car changes sides as each one passes it.
  function measure() {
    const top = canvas.ownerDocument.documentElement, gaps: number[] = [];
    document.querySelectorAll<HTMLElement>("main > section").forEach((el) => {
      const open = parseFloat(getComputedStyle(el).marginTop);
      if (open > 20) gaps.push(el.getBoundingClientRect().top + scrollY - open / 2);
    });
    const early = width < 700 ? 120 : 240;
    turns.fill(1e5); gaps.slice(0, TURNS).forEach((g, i) => (turns[i] = START + Math.max(g - foot * height, early) * SPEED + depth));
    bottom = Math.max(1, top.scrollHeight - innerHeight);
    end = START + bottom * SPEED + depth + size * 1.25 + half * 2.4;
    uniforms.end.value = end; wake();
  }
  const HORIZON = 0.24, foot = 0.84;
  function resize() {
    width = canvas.clientWidth; height = canvas.clientHeight;
    renderer.setPixelRatio(Math.min(devicePixelRatio, 2)); renderer.setSize(width, height, false);
    focal = height * 0.9; camera.fov = MathUtils.radToDeg(2 * Math.atan(0.5 / 0.9)); camera.aspect = width / height;
    camera.position.set(0, EYE, 0); depth = (EYE * 0.9) / (foot - HORIZON);
    // Next to the boxes where there is room, else behind them.
    const margin = (width - SHEET) / 2, roomy = margin > 90, road = roomy ? Math.min(margin * 0.43, 170) : Math.min(width * 0.235, 120);
    reach = roomy ? SHEET / 2 + Math.min(margin * 0.5, 260) : width / 2 - road * 1.1;
    half = (road * depth) / focal; size = half * 0.88;
    car.scale.setScalar(size); home.scale.setScalar((half * 3.7) / W); uniforms.half_.value = half;
    measure();
  }
  resize(); draw();
  return {
    drive(top: number) { target = Math.max(0, top); wake(); }, resize, measure,
    /** Glides to the front door, then calls back. */
    enter(done: () => void) {
      const since = performance.now();
      const step = (ms: number) => { enter = MathUtils.clamp((ms - since) / 1500, 0, 1); draw(); enter < 1 ? requestAnimationFrame(step) : done(); };
      requestAnimationFrame(step);
    },
    leave() { enter = 0; wake(); },
  };
}
