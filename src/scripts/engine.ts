// The Beetle's engine, made from scratch: an air-cooled flat four that purrs at 850 turns a minute while the car stands and
// revs in proportion to its speed. Going back sounds like a record wound back by hand, and quick turns back and
// forth like a DJ scratching it. Browsers allow sound after the first tap or key press, so it waits for one; the button in
// the header switches it off for good.
const KEY = "engine", RATE = 44100, FIRE = 50, IDLE = 850, TOP = 5400, FULL = 45; // the speed at which it turns fastest

/** Sixteen turns of the crank, two cylinders firing each turn. Every cylinder is a little different, as in a real one. */
export function strokes(ctx: BaseAudioContext) {
  const count = 32, step = RATE / FIRE, length = count * step, buffer = ctx.createBuffer(1, length, RATE), out = buffer.getChannelData(0), strong = [1, 0.84, 0.94, 0.76], late = [0, 0.035, -0.02, 0.05];
  let seed = 3; const noise = () => ((seed = (seed * 16807) % 2147483647) / 1073741824) - 1;
  for (let b = 0; b < count; b++) {
    const start = Math.round((b + late[b % 4] + noise() * 0.018) * step), force = strong[b % 4] * (1 + noise() * 0.09); let air = 0;
    for (let i = 0; i < step * 2.2; i++) {
      const t = i / RATE, x = t / 0.0052; air += (noise() - air) * 0.35;
      // the valve opens, the gas rushes out, and a weaker wave comes back from the end of the pipe
      const push = x * Math.exp(1 - x), pull = t > 0.0085 ? ((t - 0.0085) / 0.006) * Math.exp(1 - (t - 0.0085) / 0.006) : 0;
      out[(start + i + length) % length] += force * (push - pull * 0.62 + air * push * 0.34);
    }
    for (let i = 0; i < 90; i++) out[(start + Math.round(step * 0.55) + i + length) % length] += noise() * Math.exp(-i / 16) * 0.05; // the valve gear ticks
  }
  let mean = 0, top = 0; for (const v of out) mean += v / length; for (let i = 0; i < length; i++) { out[i] -= mean; top = Math.max(top, Math.abs(out[i])); } for (let i = 0; i < length; i++) out[i] /= top;
  return buffer;
}
/** Turns a minute for a speed, in direct proportion: faster is always higher, slower is always lower. */
/** On a phone it purrs at most: a small speaker makes high revs shrill. */
const CALM = 2900;
export const revs = (v: number, top = TOP) => IDLE + (top - IDLE) * Math.min(1, v / FULL);
/** The pipes, the tin and the body, whose tones stay the same while the engine turns faster. */
export function exhaust(ctx: BaseAudioContext, to: AudioNode) {
  const into = ctx.createGain(), cover = ctx.createBiquadFilter(), low = ctx.createBiquadFilter(); let last: AudioNode = into;
  for (const [hz, q, gain] of [[78, 1.1, 7], [165, 1.6, 5], [310, 2.2, 6], [540, 3, 5], [930, 4, 4]]) { const n = ctx.createBiquadFilter(); n.type = "peaking"; n.frequency.value = hz; n.Q.value = q; n.gain.value = gain; last.connect(n); last = n; }
  const warm = ctx.createWaveShaper(); warm.curve = Float32Array.from({ length: 1025 }, (_, i) => Math.tanh((i / 512 - 1) * 1.6) / Math.tanh(1.6)); into.gain.value = 0.42;
  low.type = "highpass"; low.frequency.value = 42; cover.type = "lowpass"; cover.Q.value = 0.4; cover.frequency.value = 560; last.connect(warm).connect(low).connect(cover).connect(to); return { into, cover };
}

/** Two bars of a small tune on an old record, crackle and all, already running backwards. */
export function record(ctx: BaseAudioContext) {
  const step = 0.15, notes = [[196, 247, 294], [0], [294, 370], [196], [220, 262, 330], [0], [330, 392], [220], [262, 330, 392], [0], [392, 494], [262], [247, 294, 370], [294], [370, 440], [247]], length = Math.round(RATE * step * notes.length), buffer = ctx.createBuffer(1, length, RATE), out = buffer.getChannelData(0);
  let seed = 9; const random = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
  notes.forEach((chord, n) => { const start = Math.round(n * step * RATE); for (const hz of chord) if (hz) for (let i = 0; i < RATE * 0.42; i++) { const t = i / RATE, p = t * hz * 6.2832; out[(start + i) % length] += (Math.sin(p) + Math.sin(p * 2) * 0.45 + Math.sin(p * 3) * 0.22) * Math.exp(-t * 7) * Math.min(1, t / 0.004) * 0.2; }
    if (n % 4 === 0) for (let i = 0; i < RATE * 0.16; i++) { const t = i / RATE; out[(start + i) % length] += Math.sin(6.2832 * (52 * t + 4 * (1 - Math.exp(-t * 30)))) * Math.exp(-t * 20) * 0.6; } });
  for (let i = 0; i < length; i++) { out[i] = Math.tanh(out[i] * 1.3) * 0.6 + (random() - 0.5) * 0.035; if (random() < 0.00035) for (let j = 0; j < 40 && i + j < length; j++) out[i + j] += (random() - 0.5) * 0.5 * Math.exp(-j / 9); }
  out.reverse(); return buffer;
}
/** A held "aah" with grit: what is under the needle when the record is scratched. */
export function voice(ctx: BaseAudioContext) {
  const length = Math.round(RATE * 1.2), buffer = ctx.createBuffer(1, length, RATE), out = buffer.getChannelData(0); let seed = 5; const noise = () => ((seed = (seed * 16807) % 2147483647) / 1073741824) - 1;
  for (let i = 0; i < length; i++) { const t = i / RATE; let v = noise() * 0.16; for (let h = 1; h < 26; h++) { const hz = h * 155, form = Math.exp(-(((hz - 760) / 260) ** 2)) + 0.8 * Math.exp(-(((hz - 1240) / 300) ** 2)) + 0.4 * Math.exp(-(((hz - 2700) / 500) ** 2)); v += Math.sin(6.2832 * hz * t + h) * form * 0.3; } out[i] = Math.tanh(v * 1.4) * 0.7; }
  return buffer;
}

/** A phone's speaker plays nothing below some 400 Hz, where most of an engine is. What lies above is lifted and the whole made louder, without clipping. */
export function small(ctx: BaseAudioContext, to: AudioNode) {
  const cut = ctx.createBiquadFilter(), lift = ctx.createBiquadFilter(), body = ctx.createBiquadFilter(), loud = ctx.createGain(), round = ctx.createWaveShaper(), soft = ctx.createBiquadFilter(); soft.type = "lowpass"; soft.frequency.value = 1500; soft.Q.value = 0.5;
  cut.type = "highpass"; cut.frequency.value = 130; lift.type = "highshelf"; lift.frequency.value = 480; lift.gain.value = 8; body.type = "peaking"; body.frequency.value = 620; body.Q.value = 0.8; body.gain.value = 7; loud.gain.value = 2.1;
  round.curve = Float32Array.from({ length: 1025 }, (_, i) => Math.tanh((i / 512 - 1) * 1.5) / Math.tanh(1.5) * 0.11); cut.connect(lift).connect(body).connect(loud).connect(round).connect(soft).connect(to); return cut;
}

export function createEngine(button: HTMLButtonElement) {
  const phone = matchMedia("(hover: none) and (pointer: coarse)").matches, OPEN = phone ? 1250 : 560, MOST = phone ? CALM : TOP, EASY = phone ? 0.25 : 1; let ran = false;
  let ctx: AudioContext | undefined, gain: GainNode, source: AudioBufferSourceNode, pipe: ReturnType<typeof exhaust>, fan: OscillatorNode, whir: GainNode, pace = 0, disc: AudioBufferSourceNode, wind: GainNode, hiss: GainNode, aah: AudioBuffer, on = true, calm = 0, way = 0, swung = -9, moved = 0, busy = 0, soft = -9, foot = false, blip = 0, timer = 0, loud = 0;
  let skipping = false, skipped = 0; addEventListener("scroll", () => { if (skipping) skipped = performance.now(); }, { passive: true }); for (const n of ["wheel", "touchmove", "keydown", "pointerdown"]) addEventListener(n, () => { skipping = false; }, { passive: true });
  try { on = localStorage.getItem(KEY) !== "off"; } catch {}
  const show = () => { const live = on && ctx?.state === "running"; button.setAttribute("aria-pressed", String(live)); button.title = live ? button.dataset.on! : button.dataset.off!; document.documentElement.classList.toggle("sounding", live); };
  const HANDS = ["pointerup", "touchend", "keydown", "click"];
  /** Browsers stop the sound when the page is left and may want another tap after coming back, so it keeps listening until it plays. */
  const arm = () => { for (const n of HANDS) addEventListener(n, hand, true); }, disarm = () => { for (const n of HANDS) removeEventListener(n, hand, true); };
  const settle = () => { if (ctx?.state === "running") { ran = true; disarm(); if (document.hidden) void ctx.suspend(); } else if (on && !document.hidden) arm(); show(); };
  const wake = () => {
    if (!on) return; if (ctx?.state === "closed") ctx = undefined;
    if (!ctx) {
      // An iPhone mutes web pages with its silent switch unless they say that they play something.
      try { const s = (navigator as { audioSession?: { type: string } }).audioSession; if (s) s.type = "playback"; } catch {}
      ctx = new AudioContext(); const out = phone ? small(ctx, ctx.destination) : ctx.destination; gain = ctx.createGain(); gain.gain.value = 0; gain.connect(out); pipe = exhaust(ctx, gain); source = ctx.createBufferSource(); source.buffer = strokes(ctx); source.loop = true; source.playbackRate.value = IDLE / 30 / FIRE; source.connect(pipe.into); source.start();
      fan = ctx.createOscillator(); fan.type = "triangle"; fan.frequency.value = 200; whir = ctx.createGain(); whir.gain.value = 0; fan.connect(whir).connect(gain); fan.start();
      wind = ctx.createGain(); wind.gain.value = 0; disc = ctx.createBufferSource(); disc.buffer = record(ctx); disc.loop = true; disc.connect(wind).connect(hiss = ctx.createGain()).connect(ctx.destination); hiss.gain.value = phone ? 0.225 : 1; disc.start(); aah = voice(ctx); ctx.onstatechange = settle; }
    if (!document.hidden) ctx!.resume().then(settle, settle); show();
  };
  const hand = (e: Event) => {
    if (button.contains(e.target as Node) || (!ctx && navigator.userActivation?.isActive === false)) return; // the end of a swipe allows no sound yet
    wake(); const old = ctx;
    setTimeout(() => { if (ran && on && !document.hidden && old && ctx === old && old.state !== "running" && e.type !== "touchend" && navigator.userActivation?.hasBeenActive !== false) { old.onstatechange = null; void old.close().catch(() => {}); ctx = undefined; wake(); } }, 600); // some never wake again: start a new one
  };
  arm();
  button.addEventListener("click", () => { on = !(on && ctx?.state === "running"); try { localStorage.setItem(KEY, on ? "on" : "off"); } catch {} if (on) wake(); else { disarm(); void ctx?.suspend().then(show); } });
  document.addEventListener("visibilitychange", () => { if (document.hidden) void ctx?.suspend(); else back(); });
  const back = () => { if (!ctx) return; wake(); setTimeout(wake, 350); }; // the second call is for browsers that were still falling asleep
  addEventListener("pageshow", (e) => { if (e.persisted) back(); });
  try { if (on && sessionStorage.getItem(KEY)) wake(); } catch {} // came back from a project: it was playing before
  addEventListener("pagehide", () => { try { ctx && on ? sessionStorage.setItem(KEY, "1") : sessionStorage.removeItem(KEY); } catch {} });
  /** One stroke of the hand: the pitch leaps up and falls back, or the other way round. */
  const stroke = (back: boolean, power: number) => {
    const at = ctx!.currentTime, s = ctx!.createBufferSource(), g = ctx!.createGain(), band = ctx!.createBiquadFilter(), long = 0.17 - power * 0.05; s.buffer = aah; band.type = "bandpass"; band.Q.value = 0.8; band.frequency.setValueAtTime(back ? 2200 : 900, at); band.frequency.exponentialRampToValueAtTime(back ? 700 : 2600, at + long);
    const top = 1.7 + power * 1.3; s.playbackRate.setValueAtTime(back ? top : 0.35, at); s.playbackRate.exponentialRampToValueAtTime(back ? 0.3 : top, at + long);
    g.gain.setValueAtTime(0, at); g.gain.linearRampToValueAtTime(0.42, at + 0.008); g.gain.setValueAtTime(0.42, at + long * 0.65); g.gain.linearRampToValueAtTime(0, at + long); s.connect(band).connect(g).connect(hiss); s.start(at, 0.1, long * 4); busy = at + 0.32;
  };
  button.hidden = false; show();
  return {
    /** A jump to a section from the menu: the car hurries there without a sound and only idles, until somebody drives on. */
    skip() { skipping = true; calm = 0; skipped = performance.now(); },
    /** Metres a second, negative when going back. A standing car idles. */
    drive(speed: number, dt: number) {
      if (!ctx || ctx.state !== "running") return; loud = speed; const v = Math.abs(speed), now = ctx.currentTime; calm = v > 0.6 ? 0 : calm + dt; const mute = skipping && (calm < 0.25 || performance.now() - skipped < 600); const quiet = calm > 0.35, held = now - soft < 1.6, back = speed < -0.6, hush = mute ? 0 : now < busy ? 0.15 : 1;
      const want = back ? 0 : Math.min(120, v); pace += (want - pace) * (1 - Math.exp(-dt / (held && v > 0.6 ? 1.2 : 0.1))); if (pace < 0.15) pace = 0;
      const turns = Math.max(revs(pace, MOST), IDLE + (MOST - IDLE) * 0.92 * blip), high = (turns - IDLE) / (MOST - IDLE), load = Math.min(1, Math.max(foot ? 1 : 0, held ? 0 : (want - pace) / 4));
      source.playbackRate.setTargetAtTime(turns / 30 / FIRE, now, 0.05); pipe.cover.frequency.setTargetAtTime(OPEN + (high * 1500 + load * 700) * EASY, now, 0.1);
      gain.gain.setTargetAtTime((back && !blip && !held ? 0.05 : 0.22 + (high * 0.07 + load * 0.05) * (phone ? -0.3 : 1)) * hush, now, mute ? 0.03 : 0.08); fan.frequency.setTargetAtTime((turns / 60) * 13, now, 0.1); whir.gain.setTargetAtTime(high * 0.022 * (phone ? 0 : 1), now, 0.15);
      wind.gain.setTargetAtTime(!quiet && back && !held ? (0.24 + Math.min(1, v / 45) * 0.14) * hush : 0, now, quiet ? 0.16 : 0.05); disc.playbackRate.setTargetAtTime(quiet ? 0.25 : 0.7 + Math.min(1, v / 45) * 1.7, now, 0.1); // a record that stops drops in pitch
    },
    /** The bar opens and closes without a sound of its own: no scratch and no sudden revs, the engine simply runs on. */
    hush() { if (ctx) soft = ctx.currentTime; },
    /** A foot on the gas while the clutch is pressed: the engine revs up and falls back, the car stays where it is. */
    rev(down: boolean) {
      foot = down; if (timer) return; let at = performance.now();
      timer = window.setInterval(() => { const now = performance.now(), dt = Math.min(0.1, (now - at) / 1000); at = now; blip += ((foot ? 1 : 0) - blip) * (1 - Math.exp(-dt / (foot ? 0.13 : 0.24))); if (!foot && blip < 0.01) { blip = 0; clearInterval(timer); timer = 0; } this.drive(loud, 0); }, 30);
    },
    get blip() { return blip; },
    /** How far the page has just moved. Two quick changes of direction in a row are a scratch. */
    scroll(by: number) {
      const at = performance.now() / 1000, d = Math.sign(by), pace = Math.abs(by) / Math.max(0.008, at - moved); moved = at; if (!d || Math.abs(by) < 3) return;
      if (way && d !== way) { const quick = at - swung < 0.65; swung = at; if (quick && !skipping && ctx?.state === "running" && ctx.currentTime - soft > 1.6) stroke(d < 0, Math.min(1, pace / 6000)); } way = d;
    },
    get state() { return { ctx: ctx?.state ?? "none", gain: ctx ? gain.gain.value : 0, turns: ctx ? Math.round(source.playbackRate.value * FIRE * 30) : 0, wind: ctx ? wind.gain.value : 0, scratching: ctx ? ctx.currentTime < busy : false }; },
  };
}
