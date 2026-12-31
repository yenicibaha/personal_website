import {
  AdditiveBlending, BoxGeometry, BufferAttribute, BufferGeometry, CanvasTexture, DirectionalLight, Group, HemisphereLight, InstancedMesh, MathUtils, Matrix4, Mesh, MeshBasicMaterial, MeshLambertMaterial,
  MirroredRepeatWrapping, PerspectiveCamera, PlaneGeometry, Points, PointsMaterial, Scene, ShaderMaterial, SRGBColorSpace, TextureLoader, WebGLRenderer, type Material,
} from "three";
import { GLTFLoader } from "three/examples/jsm/loaders/GLTFLoader.js";
import { BASE, FLOOR, W, front, outline, portal, rounded, sides, sign } from "./house";
import { createPace } from "./pace";

// The road keeps to one margin and changes sides wherever the page changes sections. It ends with the page.
const EYE = 2.6, FAR = 95, SHEET = 960;
const SPEED = 0.024, START = 3; // road units per scrolled pixel, and where the page's top is
const SWING = 2.4, TURN = 2.6, TURNS = 8; // how far a crossing goes sideways, how long it takes, the most there can be

interface House { name: string[]; textures: Record<string, string>; car: { model: string; skin: string }; glow: string }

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
    // The bends are worked out per row of the ground, not per pixel: that was most of the cost of a frame.
    vertexShader: `uniform float s, base, mid, turns[${TURNS}]; varying vec2 w, bend; varying float d;
      float road(float s){ float v = 1., k = 1.; for (int i = 0; i < ${TURNS}; i++) { v -= k*(1. + tanh(clamp((s - turns[i])/${TURN}, -9., 9.))); k = -k; } return ${SWING}*v; }
      void main(){ float t = uv.y; d = mix(.6, ${FAR}., t*t); w = vec2(mid + position.x*(30. + d*5.), s + d); bend = vec2(road(w.y), (road(w.y+.05) - road(w.y-.05))/.1);
        float h = .55*sin(w.y*.083) + .3*sin(w.y*.19) - base;
        gl_Position = projectionMatrix * viewMatrix * vec4(w.x, h, -d, 1.); }`,
    fragmentShader: `uniform float half_, end; varying vec2 w, bend; varying float d;
      float line(float v, float width){ float f = fwidth(v); return 1. - smoothstep(width, width + f*1.4, abs(v)); }
      void main(){
        float off = (w.x - bend.x)/sqrt(1. + bend.y*bend.y), over = w.y - (end - half_);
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

  // ---- a 1963 Beetle, one unit wide, nose towards -z
  scene.add(new HemisphereLight("#e3e9ff", "#6a5a80", 2.7));
  const sun = new DirectionalLight("#ffe6c4", 2.2); sun.position.set(-3, 5, 4); scene.add(sun);
  const loader = new TextureLoader(), pic = (url: string) => { const t = loader.load(url, () => wake()); t.colorSpace = SRGBColorSpace; t.anisotropy = 4; return t; };
  const car = new Group(); scene.add(car);
  new GLTFLoader().load(house.car.model, ({ scene: beetle }) => {
    const paint = pic(house.car.skin); paint.flipY = false;
    beetle.traverse((o) => { const m = o as Mesh; if (m.isMesh) m.material = (m.material as Material).name.startsWith("lambert1") ? new MeshLambertMaterial({ map: paint }) : new MeshLambertMaterial({ color: "#0b1226" }); });
    beetle.rotation.y = Math.PI; car.add(beetle); wake();
  });
  for (const s of [-1, 1]) {
    put(car, new PlaneGeometry(0.42, 0.4), glow(255, 60, 40), s * 0.37, 0.42, 1.18);
    const beam = put(car, new PlaneGeometry(1.5, 4.6).rotateX(-Math.PI / 2), glow(255, 214, 150), s * 0.3, 0.05, -3.4); (beam.material as MeshBasicMaterial).opacity = 0.55;
  }
  const plate = (() => {
    const c = document.createElement("canvas"); c.width = 512; c.height = 128;
    const k = c.getContext("2d")!; k.fillStyle = "#f6f6f2"; k.fillRect(0, 0, 512, 128); k.fillStyle = "#1d3fb8"; k.fillRect(0, 0, 48, 128); k.fillStyle = "#fff"; k.font = "700 26px sans-serif"; k.textAlign = "center"; k.fillText("TR", 24, 114);
    k.fillStyle = "#0c0c0c"; k.font = "700 92px Arial, sans-serif"; k.fillText("35 YNC 45", 280, 97, 446);
    const t = new CanvasTexture(c); t.colorSpace = SRGBColorSpace; t.anisotropy = 4; return t;
  })();
  put(car, new PlaneGeometry(0.46, 0.115).rotateX(-0.3), new MeshBasicMaterial({ map: plate }), 0, 0.45, 1.165);

  // ---- App Artman, where the road ends: the same building as in city.ts
  const home = new Group(), FLOORS = 11, OPEN = 1, tile = pic(house.textures.coalTile); tile.wrapS = tile.wrapT = MirroredRepeatWrapping;
  put(home, front(FLOORS), new MeshBasicMaterial({ map: pic(house.textures.coal), alphaTest: 0.5 }));
  put(home, sides(FLOORS), new MeshBasicMaterial({ map: tile, color: "#7c84a6" }));
  put(home, outline(), new MeshBasicMaterial({ color: house.glow }), 0, BASE + OPEN * FLOOR, 0.03);
  const icon = new MeshBasicMaterial({ map: pic(house.textures.icon), transparent: true }); put(home, rounded(0.22).scale(1.1, 1.1, 1), icon, 0, BASE + OPEN * FLOOR + 1.2, 0.05);
  put(home, new PlaneGeometry(3.7, 0.4), new MeshBasicMaterial({ map: sign(house.name), transparent: true, depthWrite: false }), 0, 2.49, 0.2);
  put(home, portal(), new MeshBasicMaterial({ color: "#c98a4a", transparent: true, opacity: 0.55, blending: AdditiveBlending, depthWrite: false }), 0, 0, 0.02);
  put(home, new PlaneGeometry(5.5, 5), glow(255, 170, 90), 0, 1.2, 0.5);
  scene.add(home);

  let width = 0, height = 0, depth = 4, size = 0.6, focal = 1, reach = 1, bottom = 1e9, enter = 0, target = scrollY, now = scrollY, pending = false, rolling = false, last = 0;
  const pace = createPace(renderer, 1.25, () => renderer.setSize(width, height, false));
  const m = new Matrix4();
  function draw() {
    const s = START + now * SPEED, at = s + depth, base = y(at), here = side(at);
    uniforms.s.value = s; uniforms.base.value = base; uniforms.mid.value = SWING * here;
    // The camera stays behind the car, and the picture slides so that the road stands in its margin.
    sky.position.x = SWING * here - (reach * here * 190) / focal;
    const kx = slope(x, at), turn = (kx - slope(x, at - 1.2)) * 0.4, yaw = Math.atan(kx);
    car.position.set(x(at) + half * 0.42 * Math.cos(yaw), 0.01, -depth + half * 0.42 * Math.sin(yaw));
    car.rotation.set(Math.atan(slope(y, at)), -yaw * 0.95, MathUtils.clamp(turn, -0.08, 0.08), "YXZ");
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
    const dt = Math.min(0.05, (ms - last) / 1000 || 0.016); if (rolling) pace.tick(ms - last); rolling = true; last = ms;
    now = still ? target : MathUtils.damp(now, target, 6, dt);
    if (Math.abs(now - target) < 0.3) now = target;
    draw();
    pending = now !== target;
    if (!pending) onStop(target >= bottom - 4);
    if (pending) requestAnimationFrame(frame); else rolling = false;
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
    renderer.setSize(width, height, false);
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
