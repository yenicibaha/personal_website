import {
  AdditiveBlending, BoxGeometry, BufferAttribute, BufferGeometry, CanvasTexture, CylinderGeometry, DirectionalLight, ExtrudeGeometry, Group, HemisphereLight, InstancedMesh, MathUtils,
  Matrix4, Mesh, MeshBasicMaterial, MeshStandardMaterial, PerspectiveCamera, PlaneGeometry, Points, PointsMaterial, Scene, ShaderMaterial, Shape, SRGBColorSpace, Vector2, WebGLRenderer, type Material,
} from "three";

// The road is a curve over distance s: it lingers in one margin, then crosses behind the page to the other.
const BEND = 0.105, HOLD = 2.1, EYE = 2.6, FAR = 95;
const SHEET = 960;

export function createRoad(canvas: HTMLCanvasElement, still: boolean) {
  const renderer = new WebGLRenderer({ canvas, antialias: true, alpha: true });
  const scene = new Scene(), camera = new PerspectiveCamera(50, 1, 0.1, 400);
  let sway = 1, half = 1;
  const x = (s: number) => (sway * Math.tanh(HOLD * Math.cos(s * BEND))) / Math.tanh(HOLD);
  const y = (s: number) => 0.55 * Math.sin(s * 0.083) + 0.3 * Math.sin(s * 0.19);
  const slope = (f: (s: number) => number, s: number) => (f(s + 0.05) - f(s - 0.05)) / 0.1;

  // ---- squared ground with the road drawn into it
  const uniforms = { s: { value: 0 }, sway: { value: 1 }, half_: { value: 1 }, base: { value: 0 } };
  const ground = new Mesh(new PlaneGeometry(1, 1, 1, 260), new ShaderMaterial({
    uniforms, transparent: true, depthWrite: false,
    vertexShader: `uniform float s, base; varying vec2 w; varying float d;
      void main(){ float t = uv.y; d = mix(.6, ${FAR}., t*t); w = vec2(position.x*(30. + d*4.), s + d);
        float h = .55*sin(w.y*.083) + .3*sin(w.y*.19) - base;
        gl_Position = projectionMatrix * viewMatrix * vec4(w.x, h, -d, 1.); }`,
    fragmentShader: `uniform float sway, half_; varying vec2 w; varying float d;
      float road(float s){ return sway*tanh(${HOLD}*cos(s*${BEND}))/tanh(${HOLD}); }
      float line(float v, float width){ float f = fwidth(v); return 1. - smoothstep(width, width + f*1.4, abs(v)); }
      void main(){
        float k = (road(w.y+.05) - road(w.y-.05))/.1, off = (w.x - road(w.y))/sqrt(1. + k*k);
        vec2 g = w/1.6, f = fwidth(g), n = abs(fract(g - .5) - .5)/max(f, vec2(1e-4)); vec2 q = (1. - min(n, 1.))*(1. - smoothstep(.12, .5, f));
        vec4 c = vec4(.70,.74,1., max(q.x, q.y)*.34);
        float a = 1. - smoothstep(half_, half_ + fwidth(off)*1.4, abs(off));
        c = mix(c, vec4(.030,.034,.085,.96), a);
        float edge = line(abs(off) - half_*.9, half_*.028); c = mix(c, vec4(.80,.84,1.,.95), edge);
        float dash = line(off, half_*.03)*step(.5, fract(w.y/2.4)); c = mix(c, vec4(1.,.76,.42,1.), dash);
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
  for (let i = 0, r = 7; i < 150; i++) { const n = () => (r = (r * 16807) % 2147483647) / 2147483647; dots.set([(n() - 0.5) * 420, 4 + n() * 90, -190], i * 3); }
  const stars = new BufferGeometry(); stars.setAttribute("position", new BufferAttribute(dots, 3));
  scene.add(new Points(stars, new PointsMaterial({ size: 1.6, sizeAttenuation: false, color: "#dfe4ff", transparent: true, opacity: 0.7 })));

  // ---- the car, one unit wide, nose towards -z
  scene.add(new HemisphereLight("#b9c4ff", "#3a2440", 2.6));
  const sun = new DirectionalLight("#ffd9b0", 3); sun.position.set(-3, 5, 4); scene.add(sun);
  const car = new Group(), wheels: Mesh[] = [];
  const paint = new MeshStandardMaterial({ color: "#f2752f", roughness: 0.35, metalness: 0.15 }), glass = new MeshStandardMaterial({ color: "#131a36", roughness: 0.15, metalness: 0.4 });
  const chrome = new MeshStandardMaterial({ color: "#cfd4e6", roughness: 0.3, metalness: 0.6 }), rubber = new MeshStandardMaterial({ color: "#0c0d14", roughness: 0.9 });
  const slab = (points: number[][], width: number, bevel: number) => {
    const g = new ExtrudeGeometry(new Shape(points.map(([a, b]) => new Vector2(a, b))), { depth: width - 2 * bevel, bevelSize: bevel, bevelThickness: bevel, bevelSegments: 4, steps: 1 });
    return g.translate(0, 0, -(width - 2 * bevel) / 2).rotateY(Math.PI / 2);
  };
  put(car, slab([[-0.98, 0.24], [0.98, 0.24], [1, 0.42], [0.92, 0.5], [0.3, 0.55], [-0.9, 0.56], [-1, 0.48]], 1, 0.05), paint);
  put(car, slab([[-0.72, 0.56], [0.42, 0.56], [0.12, 0.86], [-0.52, 0.87]], 0.84, 0.05), glass);
  put(car, slab([[-0.54, 0.89], [0.13, 0.88], [0.1, 0.92], [-0.5, 0.93]], 0.84, 0.03), paint);
  for (const s of [-1, 1]) {
    put(car, new BoxGeometry(0.035, 0.36, 0.05).rotateX(-0.5), paint, s * 0.41, 0.73, 0.64);
    put(car, new BoxGeometry(0.2, 0.1, 0.03), new MeshBasicMaterial({ color: "#ff3b30" }), s * 0.35, 0.45, 1.045);
    put(car, new PlaneGeometry(0.62, 0.5), glow(255, 60, 40), s * 0.35, 0.45, 1.08);
    for (const z of [-0.62, 0.62]) wheels.push(put(car, new CylinderGeometry(0.21, 0.21, 0.2, 22).rotateZ(Math.PI / 2), rubber, s * 0.42, 0.21, z));
    const beam = put(car, new PlaneGeometry(1.5, 4.6).rotateX(-Math.PI / 2), glow(255, 214, 150), s * 0.3, 0.05, -3); (beam.material as MeshBasicMaterial).opacity = 0.55;
  }
  put(car, new BoxGeometry(1.02, 0.09, 0.08), chrome, 0, 0.27, 1.03);
  const plate = document.createElement("canvas"); plate.width = 192; plate.height = 48;
  const ink = plate.getContext("2d")!; ink.fillStyle = "#f4f4f0"; ink.fillRect(0, 0, 192, 48); ink.fillStyle = "#1d3fb8"; ink.fillRect(0, 0, 20, 48); ink.fillStyle = "#111"; ink.font = "700 38px sans-serif"; ink.textAlign = "center"; ink.fillText("35 BAHA", 106, 38);
  const number = new CanvasTexture(plate); number.colorSpace = SRGBColorSpace;
  put(car, new PlaneGeometry(0.34, 0.085), new MeshBasicMaterial({ map: number }), 0, 0.42, 1.06);
  // Roof rack with luggage.
  for (const z of [-0.02, 0.4]) put(car, new BoxGeometry(0.8, 0.025, 0.03), chrome, 0, 0.965, z);
  put(car, new BoxGeometry(0.44, 0.17, 0.42), new MeshStandardMaterial({ color: "#8a5a34", roughness: 0.8 }), -0.14, 1.065, 0.2);
  put(car, new BoxGeometry(0.24, 0.13, 0.36), new MeshStandardMaterial({ color: "#3f6fae", roughness: 0.8 }), 0.24, 1.045, 0.2);
  scene.add(car);

  let width = 0, height = 0, depth = 4, size = 0.6, target = scrollY, now = scrollY, pending = false, last = 0;
  const m = new Matrix4();
  function draw() {
    const s = 3 + now * 0.017, at = s + depth, base = y(at);
    uniforms.s.value = s; uniforms.base.value = base;
    const kx = slope(x, at), turn = (kx - slope(x, at - 1.2)) * 0.5;
    car.position.set(x(at) + half * 0.42 * Math.cos(Math.atan(kx)), 0.01, -depth);
    car.rotation.set(Math.atan(slope(y, at)), -Math.atan(kx) * 0.9, MathUtils.clamp(turn, -0.08, 0.08), "YXZ");
    for (const w of wheels) w.rotation.x = -at / (0.21 * size);
    const first = Math.ceil((s + 1.5) / GAP);
    for (let i = 0; i < COUNT; i++) {
      const p = (first + (i >> 1)) * GAP, k = Math.sqrt(1 + slope(x, p) ** 2), side = (i % 2 ? 1 : -1) * half * 1.2 * k;
      m.makeScale(size * 1.5, size * 1.5, size * 1.5).setPosition(x(p) + side, y(p) - base, -(p - s));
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
    if (pending) requestAnimationFrame(frame);
  }
  const wake = () => { if (!pending) { pending = true; last = performance.now(); requestAnimationFrame(frame); } };
  function resize() {
    width = canvas.clientWidth; height = canvas.clientHeight;
    renderer.setPixelRatio(Math.min(devicePixelRatio, 2)); renderer.setSize(width, height, false);
    const focal = height * 0.9, horizon = 0.24, foot = width < 700 ? 0.8 : 0.84;
    camera.fov = MathUtils.radToDeg(2 * Math.atan(0.5 / 0.9)); camera.aspect = width / height;
    camera.position.set(0, EYE, 0); camera.setViewOffset(width, height, 0, height * (0.5 - horizon), width, height);
    depth = (EYE * 0.9) / (foot - horizon);
    const margin = (width - SHEET) / 2, px = margin > 90 ? SHEET / 2 + margin * 0.3 : width * 0.2;
    const carPx = margin > 90 ? MathUtils.clamp(margin * 0.4, 64, 140) : 104;
    size = (carPx * depth) / focal; half = size * 1.35; sway = (px * depth) / focal - half * 0.42;
    car.scale.setScalar(size); uniforms.sway.value = sway; uniforms.half_.value = half;
    wake();
  }
  resize(); draw();
  return { drive(top: number) { target = Math.max(0, top); wake(); }, resize };
}
