import {
  BoxGeometry, BufferAttribute, BufferGeometry, DirectionalLight, HemisphereLight, InstancedMesh, MathUtils, Matrix4, Mesh, MeshBasicMaterial, PerspectiveCamera, PlaneGeometry, Points, PointsMaterial, Quaternion, Scene, ShaderMaterial, Vector3, WebGLRenderer,
} from "three";
import { createCar, type CarFiles } from "./car";
import { createPace } from "./pace";
import { PARKED, createTower, hero, type TowerFiles } from "./tower";

// The road keeps to one margin and changes sides wherever the page changes sections. It ends with the page.
const EYE = 2.6, FAR = 95, SHEET = 960;
const SPEED = 0.024, START = 3; // road units per scrolled pixel, and where the page's top is
const SWING = 2.4, TURN = 2.6, TURNS = 8; // how far a crossing goes sideways, how long it takes, the most there can be

interface House { name: string; keys: string[]; files: TowerFiles; car: CarFiles }

export function createRoad(canvas: HTMLCanvasElement, still: boolean, house: House, onStop: (atEnd: boolean) => void) {
  const renderer = new WebGLRenderer({ canvas, antialias: true, alpha: true });
  const scene = new Scene(), camera = new PerspectiveCamera(50, 1, 0.1, 2000);
  const turns = new Array<number>(TURNS).fill(1e5);
  let half = 1, end = 1e5;
  // 1 in the right margin, -1 in the left one.
  const side = (s: number) => turns.reduce((v, c, i) => v - (i % 2 ? -1 : 1) * (1 + Math.tanh((s - c) / TURN)), 1);
  const x = (s: number) => SWING * side(s);
  const y = (s: number) => 0.55 * Math.sin(s * 0.083) + 0.3 * Math.sin(s * 0.19);
  const slope = (f: (s: number) => number, s: number) => (f(s + 0.05) - f(s - 0.05)) / 0.1;

  // ---- squared ground with the road drawn into it
  const uniforms = { s: { value: 0 }, turns: { value: turns }, half_: { value: 1 }, keep: { value: 1 }, base: { value: 0 }, mid: { value: 0 }, end: { value: end } };
  const ground = new Mesh(new PlaneGeometry(1, 1, 1, 260), new ShaderMaterial({
    uniforms, transparent: true, depthWrite: false,
    // The bends are worked out per row of the ground, not per pixel: that was most of the cost of a frame.
    vertexShader: `uniform float s, base, mid, turns[${TURNS}]; varying vec2 w, bend; varying float d;
      float road(float s){ float v = 1., k = 1.; for (int i = 0; i < ${TURNS}; i++) { v -= k*(1. + tanh(clamp((s - turns[i])/${TURN}, -9., 9.))); k = -k; } return ${SWING}*v; }
      void main(){ float t = uv.y; d = mix(.6, ${FAR}., t*t); w = vec2(mid + position.x*(30. + d*5.), s + d); bend = vec2(road(w.y), (road(w.y+.05) - road(w.y-.05))/.1);
        float h = .55*sin(w.y*.083) + .3*sin(w.y*.19) - base;
        gl_Position = projectionMatrix * viewMatrix * vec4(w.x, h, -d, 1.); }`,
    fragmentShader: `uniform float half_, end, keep; varying vec2 w, bend; varying float d;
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
        gl_FragColor = vec4(c.rgb, c.a*keep);
        #include <colorspace_fragment>
      }`,
  }));
  ground.frustumCulled = false; scene.add(ground);

  // ---- reflector posts, for a sense of speed
  const COUNT = 44, GAP = 4.4;
  const posts = new InstancedMesh(new BoxGeometry(0.05, 0.42, 0.05).translate(0, 0.21, 0), new MeshBasicMaterial({ color: "#565c86", transparent: true }), COUNT);
  const lamps = new InstancedMesh(new BoxGeometry(0.07, 0.08, 0.06).translate(0, 0.4, 0.01), new MeshBasicMaterial({ color: "#ffc477", transparent: true }), COUNT);
  posts.frustumCulled = lamps.frustumCulled = false; scene.add(posts, lamps);

  // ---- stars above the horizon
  const dots = new Float32Array(150 * 3);
  for (let i = 0, r = 7; i < 150; i++) { const n = () => (r = (r * 16807) % 2147483647) / 2147483647; dots.set([(n() - 0.5) * 460, 4 + n() * 90, -190], i * 3); }
  const stars = new BufferGeometry(); stars.setAttribute("position", new BufferAttribute(dots, 3));
  const sky = new Points(stars, new PointsMaterial({ size: 1.6, sizeAttenuation: false, color: "#dfe4ff", transparent: true, opacity: 0.7 }));
  scene.add(sky);

  scene.add(new HemisphereLight("#e8edff", "#9a90a8", 2.7));
  const sun = new DirectionalLight("#ffe9d6", 1.9); sun.position.set(-3, 5, 6); scene.add(sun);
  const car = createCar(house.car, () => wake()); scene.add(car);

  // ---- App Artman, where the road ends: the very building the flight goes around, its windows lit
  const tower = createTower(house.files, house.keys, house.name, () => wake()), home = tower.root; tower.evening(0); scene.add(home);

  let width = 0, height = 0, depth = 4, size = 0.6, focal = 1, reach = 1, bottom = 1e9, enter = 0, target = scrollY, now = scrollY, pending = false, rolling = false, last = 0;
  const pace = createPace(renderer, 1.25, () => renderer.setSize(width, height, false));
  const m = new Matrix4(), spot = new Vector3(), eye = new Vector3(), face = new Quaternion(), FOV = MathUtils.radToDeg(2 * Math.atan(0.5 / 0.9));
  function draw() {
    const s = START + now * SPEED, at = s + depth, base = y(at), here = side(at);
    uniforms.s.value = s; uniforms.base.value = base; uniforms.mid.value = SWING * here;
    // The camera stays behind the car, and the picture slides so that the road stands in its margin.
    sky.position.x = SWING * here - (reach * here * 190) / focal;
    const kx = slope(x, at), turn = (kx - slope(x, at - 1.2)) * 0.4, yaw = Math.atan(kx);
    car.position.set(x(at) + half * 0.42 * Math.cos(yaw), 0.01, -depth + half * 0.42 * Math.sin(yaw));
    car.rotation.set(Math.atan(slope(y, at)), -yaw * 0.95, MathUtils.clamp(turn, -0.08, 0.08), "YXZ");
    const k = home.scale.x, wall = end + 17 * k; home.position.set(x(wall), y(wall) - base, -(wall - s));
    camera.position.set(SWING * here, EYE, 0); camera.quaternion.identity();
    // Going in: the car rolls on to its place while the camera rises from it and draws back until the whole
    // building stands in the evening, exactly as the flight will show it first.
    const e = MathUtils.smootherstep(enter, 0, 1), h = hero(width / height), night = MathUtils.smoothstep(enter, 0.3, 0.95);
    if (enter) {
      const roll = MathUtils.smootherstep(enter, 0, 0.85);
      spot.set(PARKED.x, 0.02, PARKED.z).multiplyScalar(k).add(home.position);
      car.position.lerp(spot, roll); car.position.x += Math.sin(Math.PI * roll) * -2.2 * k;
      car.rotation.set(car.rotation.x * (1 - roll), MathUtils.lerp(car.rotation.y, PARKED.turn, MathUtils.smoothstep(roll, 0.35, 1)), 0, "YXZ");
      eye.copy(h.pos).multiplyScalar(k).add(home.position); spot.copy(h.look).multiplyScalar(k).add(home.position);
      camera.position.lerp(eye, e); face.setFromRotationMatrix(m.lookAt(eye, spot, camera.up)); camera.quaternion.slerp(face, e);
    }
    camera.fov = MathUtils.lerp(FOV, 40, e);
    camera.setViewOffset(width, height, MathUtils.lerp(-reach * here, h.shift.x * width, e), height * MathUtils.lerp(0.5 - HORIZON, h.shift.y, e), width, height);
    tower.evening(night); tower.sky.position.copy(camera.position).sub(home.position).divideScalar(k);
    for (const [i, w] of tower.windows.entries()) w.uniforms.open.value = MathUtils.clamp((0.95 - enter) * 3 - (i / 11) * 0.8, 0, 1);
    uniforms.keep.value = posts.material.opacity = lamps.material.opacity = 1 - night; sky.visible = night < 0.5;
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
    focal = height * 0.9; camera.aspect = width / height;
    camera.position.set(0, EYE, 0); depth = (EYE * 0.9) / (foot - HORIZON);
    // Next to the boxes where there is room, else behind them.
    const margin = (width - SHEET) / 2, roomy = margin > 90, road = roomy ? Math.min(margin * 0.43, 170) : Math.min(width * 0.235, 120);
    reach = roomy ? SHEET / 2 + Math.min(margin * 0.5, 260) : width / 2 - road * 1.1;
    half = (road * depth) / focal; size = half * 0.88;
    car.scale.setScalar(size); home.scale.setScalar(size / 1.7); uniforms.half_.value = half;
    measure();
  }
  resize(); draw();
  return {
    drive(top: number) { target = Math.max(0, top); wake(); }, resize, measure,
    /** Drives up to the building, then calls back with the last picture, for the next page to open with. */
    enter(done: (last: string) => void) {
      const since = performance.now();
      const step = (ms: number) => {
        enter = MathUtils.clamp((ms - since) / 3400, 0, 1); draw();
        if (enter < 1) return void requestAnimationFrame(step);
        const small = document.createElement("canvas"), f = Math.min(1, 1100 / width); small.width = width * f; small.height = height * f;
        small.getContext("2d")!.drawImage(canvas, 0, 0, small.width, small.height); done(small.toDataURL("image/jpeg", 0.82));
      };
      requestAnimationFrame(step);
    },
    leave() { enter = 0; wake(); },
  };
}
