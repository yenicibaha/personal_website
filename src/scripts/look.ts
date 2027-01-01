import { AdditiveBlending, HalfFloatType, RGBFormat, UnsignedInt101111Type, LinearFilter, LinearMipmapLinearFilter, Mesh, NoBlending, OrthographicCamera, PlaneGeometry, Scene, ShaderMaterial, Vector2, WebGLRenderTarget, type Camera, type WebGLRenderer } from "three";

/** Draws the scene in high dynamic range, lets bright things bleed into the picture as they do in a lens, and tones it for the screen. */
export function createLook(renderer: WebGLRenderer) {
  // Eleven bits a colour and no transparency: half the memory to move, and no difference to see.
  const small = renderer.extensions.has("EXT_color_buffer_float") ? { type: UnsignedInt101111Type, format: RGBFormat } : { type: HalfFloatType };
  const wet = new WebGLRenderTarget(4, 4, { ...small, generateMipmaps: true, minFilter: LinearMipmapLinearFilter, magFilter: LinearFilter });
  // One set for the drive and a sharper one for standing still. Both are kept, so that changing between them costs nothing.
  const set = (samples: number) => ({ full: new WebGLRenderTarget(4, 4, { ...small, samples }), steps: Array.from({ length: 4 }, () => new WebGLRenderTarget(4, 4, { ...small, depthBuffer: false })) });
  const sets = { drive: set(2), rest: set(2) }; let { full, steps } = sets.drive;
  const flat = new Scene(), eye = new OrthographicCamera(-1, 1, 1, -1, 0, 1), sheet = new Mesh(new PlaneGeometry(2, 2)); sheet.frustumCulled = false; flat.add(sheet);
  const vertexShader = "varying vec2 u; void main(){ u = uv; gl_Position = vec4(position.xy, 0., 1.); }";
  const make = (fragmentShader: string, more: object = {}) => new ShaderMaterial({ uniforms: { map: { value: null }, glow: { value: null }, px: { value: new Vector2() }, time: { value: 0 }, first: { value: 0 } }, vertexShader, fragmentShader, depthTest: false, depthWrite: false, blending: NoBlending, ...more });
  const down = make(`uniform sampler2D map; uniform vec2 px; uniform float first; varying vec2 u;
    vec3 get(vec2 o){ vec3 c = min(texture2D(map, u + o*px).rgb, 24.); float l = max(c.r, max(c.g, c.b)); return first > .5 ? c*smoothstep(.95, 1.9, l)/(1. + l*.12) : c; }
    void main(){ gl_FragColor = vec4(get(vec2(0.))*.25 + (get(vec2(-1.)) + get(vec2(1.)) + get(vec2(-1.,1.)) + get(vec2(1.,-1.)))*.1875, 1.); }`);
  const up = make(`uniform sampler2D map; uniform vec2 px; varying vec2 u; vec3 get(float x, float y){ return texture2D(map, u + vec2(x, y)*px).rgb; }
    void main(){ gl_FragColor = vec4((get(0.,0.)*4. + (get(-1.,0.) + get(1.,0.) + get(0.,-1.) + get(0.,1.))*2. + get(-1.,-1.) + get(1.,1.) + get(-1.,1.) + get(1.,-1.))/16.*.85, 1.); }`, { blending: AdditiveBlending });
  const last = make(`uniform sampler2D map, glow; uniform float time; varying vec2 u;
    void main(){ vec3 c = texture2D(map, u).rgb + texture2D(glow, u).rgb*.26; vec2 q = u - .5; c *= 1. - dot(q, q)*.38;
      float top = max(c.r, max(c.g, c.b)), knee = .82; if (top > knee) { float t = 1. - (1. - knee)*(1. - knee)/(top + 1. - 2.*knee); c *= t/top; c = mix(c, vec3(t), (1. - 1./(.16*(top - t) + 1.))); } // highlights roll off, colours stay
      c = mix(c*12.92, 1.055*pow(max(c, 0.), vec3(1./2.4)) - .055, step(.0031308, c));
      gl_FragColor = vec4(c + (fract(sin(dot(gl_FragCoord.xy + time, vec2(12.9898, 78.233)))*43758.5453) - .5)/255., 1.); }`);
  const pass = (m: ShaderMaterial, to: WebGLRenderTarget | null) => { sheet.material = m; renderer.setRenderTarget(to); renderer.render(flat, eye); };
  renderer.autoClear = true;
  return {
    wet,
    /** The size to draw in, which is stretched over the whole canvas, and the size of the mirror in the road. */
    size(w: number, h: number, which: keyof typeof sets, mw: number, mh: number) { ({ full, steps } = sets[which]); full.setSize(w, h); wet.setSize(mw, mh); steps.forEach((t, i) => t.setSize(Math.max(2, w >> (i + 2)), Math.max(2, h >> (i + 2)))); },
    draw(scene: Scene, camera: Camera, time: number) {
      renderer.setRenderTarget(full); renderer.render(scene, camera);
      let from = full; steps.forEach((t, i) => { down.uniforms.map.value = from.texture; down.uniforms.px.value.set(0.75 / t.width, 0.75 / t.height); down.uniforms.first.value = i ? 0 : 1; pass(down, t); from = t; });
      renderer.autoClear = false; for (let i = steps.length - 1; i > 0; i--) { up.uniforms.map.value = steps[i].texture; up.uniforms.px.value.set(1 / steps[i].width, 1 / steps[i].height); pass(up, steps[i - 1]); } renderer.autoClear = true;
      last.uniforms.map.value = full.texture; last.uniforms.glow.value = steps[0].texture; last.uniforms.time.value = time % 7; pass(last, null);
    },
  };
}

/** Keeps the drive smooth: less sharp at once when pictures come late, carefully back up when there is room again. */
export function createPace(least: number, start: number, most: number, apply: () => void) {
  let ratio = Math.min(start, most), top = most, sum = 0, count = 0, good = 0, skip = 10;
  const to = (r: number) => { ratio = r; sum = count = good = 0; skip = 6; apply(); };
  return {
    /** With the time since the last picture in ms, while the car moves. */
    tick(ms: number) {
      if (ms > 250 || ms <= 0) return; if (skip > 0) { skip--; return; } // the tab was away
      sum += ms; if (++count < 24 && !(count >= 6 && sum / count > 30)) return; const mean = sum / count; sum = count = 0;
      if (mean > 19.5 && ratio > least) { top = Math.max(least, ratio * 0.95); to(Math.max(least, ratio * (mean > 28 ? 0.72 : 0.86))); }
      else if (mean < 17.6 && ratio < top - 0.01 && ++good > 6) to(Math.min(top, ratio * 1.12));
    },
    /** A first guess from how long one picture took, so that the first scroll is smooth already. */
    guess(ms: number) { if (ms > 9 && ratio > least) to(Math.max(least, ratio * Math.sqrt(9 / ms))); },
    get ratio() { return ratio; },
  };
}
