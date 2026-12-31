// The Beetle's engine: a soft putt-putt made from scratch, heard only while the car moves. Going back sounds like a record
// wound back by hand, and quick turns back and forth like a DJ scratching it. Browsers allow sound after the
// first tap or key press, so it waits for one; the button in the header switches it off for good.
const KEY = "engine", RATE = 44100, BEAT = 11, BEATS = 8;

export function putter(ctx: BaseAudioContext) {
  const length = Math.round((RATE * BEATS) / BEAT), buffer = ctx.createBuffer(1, length, RATE), out = buffer.getChannelData(0), force = [1, 0.78, 0.92, 0.7, 0.97, 0.8, 0.88, 0.66], late = [0, 0.004, -0.002, 0.006, 0.001, 0.005, -0.003, 0.003];
  let seed = 3; const noise = () => ((seed = (seed * 16807) % 2147483647) / 1073741824) - 1;
  for (let b = 0; b < BEATS; b++) {
    const start = Math.round((b / BEAT + late[b]) * RATE), tone = 1 + (b % 2 ? -0.06 : 0.03); let dull = 0, phase = 0;
    for (let i = 0; i < RATE * 0.17; i++) {
      const t = i / RATE, rise = Math.min(1, t / 0.003); phase += ((62 + 85 * Math.exp(-t * 42)) * tone) / RATE; dull += (noise() - dull) * 0.12;
      const thump = Math.sin(phase * 6.2832) * Math.exp(-t * 24), pipe = Math.sin(t * 6.2832 * 236 * tone) * Math.exp(-t * 46) * 0.42 + Math.sin(t * 6.2832 * 471 * tone) * Math.exp(-t * 70) * 0.2, puff = dull * Math.exp(-t * 38) * 0.9;
      out[(start + i + length) % length] += (thump * 0.8 + pipe + puff) * rise * force[b];
    }
  }
  for (let i = 0; i < length; i++) out[i] = Math.tanh(out[i] * 1.2) * 0.7;
  return buffer;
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

export function createEngine(button: HTMLButtonElement) {
  let ctx: AudioContext | undefined, gain: GainNode, source: AudioBufferSourceNode, disc: AudioBufferSourceNode, wind: GainNode, aah: AudioBuffer, on = true, calm = 0, way = 0, swung = -9, moved = 0, busy = 0;
  try { on = localStorage.getItem(KEY) !== "off"; } catch {}
  const show = () => { const live = on && ctx?.state === "running"; button.setAttribute("aria-pressed", String(live)); button.title = live ? button.dataset.on! : button.dataset.off!; };
  const wake = async () => {
    if (!on) return;
    if (!ctx) { ctx = new AudioContext(); gain = ctx.createGain(); gain.gain.value = 0; const soft = ctx.createBiquadFilter(); soft.type = "lowpass"; soft.frequency.value = 1500; source = ctx.createBufferSource(); source.buffer = putter(ctx); source.loop = true; source.connect(soft).connect(gain).connect(ctx.destination); source.start();
      wind = ctx.createGain(); wind.gain.value = 0; disc = ctx.createBufferSource(); disc.buffer = record(ctx); disc.loop = true; disc.connect(wind).connect(ctx.destination); disc.start(); aah = voice(ctx); ctx.onstatechange = show; }
    if (!document.hidden) await ctx.resume().catch(() => {}); show();
  };
  const first = (e: Event) => { if (!button.contains(e.target as Node)) void wake(); if (navigator.userActivation?.hasBeenActive ?? true) for (const n of ["pointerup", "keydown", "click"]) removeEventListener(n, first, true); };
  for (const n of ["pointerup", "keydown", "click"]) addEventListener(n, first, true);
  button.addEventListener("click", () => { on = !(on && ctx?.state === "running"); try { localStorage.setItem(KEY, on ? "on" : "off"); } catch {} if (on) void wake(); else void ctx?.suspend().then(show); });
  document.addEventListener("visibilitychange", () => { if (document.hidden) void ctx?.suspend(); else void wake(); });
  /** One stroke of the hand: the pitch leaps up and falls back, or the other way round. */
  const stroke = (back: boolean, power: number) => {
    const at = ctx!.currentTime, s = ctx!.createBufferSource(), g = ctx!.createGain(), band = ctx!.createBiquadFilter(), long = 0.17 - power * 0.05; s.buffer = aah; band.type = "bandpass"; band.Q.value = 0.8; band.frequency.setValueAtTime(back ? 2200 : 900, at); band.frequency.exponentialRampToValueAtTime(back ? 700 : 2600, at + long);
    const top = 1.7 + power * 1.3; s.playbackRate.setValueAtTime(back ? top : 0.35, at); s.playbackRate.exponentialRampToValueAtTime(back ? 0.3 : top, at + long);
    g.gain.setValueAtTime(0, at); g.gain.linearRampToValueAtTime(0.42, at + 0.008); g.gain.setValueAtTime(0.42, at + long * 0.65); g.gain.linearRampToValueAtTime(0, at + long); s.connect(band).connect(g).connect(ctx!.destination); s.start(at, 0.1, long * 4); busy = at + 0.32;
  };
  button.hidden = false; show();
  return {
    /** Metres a second, negative when going back. Everything fades out when the car stands. */
    drive(speed: number, dt: number) {
      if (!ctx || ctx.state !== "running") return; const v = Math.abs(speed), now = ctx.currentTime; calm = v > 0.6 ? 0 : calm + dt; const quiet = calm > 0.35, back = speed < -0.6, hush = now < busy ? 0.15 : 1;
      gain.gain.setTargetAtTime(quiet || back ? 0 : (0.2 + Math.min(1, v / 50) * 0.2) * hush, now, quiet ? 0.3 : 0.07); source.playbackRate.setTargetAtTime(0.8 + Math.min(1, v / 70) * 0.75, now, 0.16);
      wind.gain.setTargetAtTime(!quiet && back ? (0.24 + Math.min(1, v / 60) * 0.14) * hush : 0, now, quiet ? 0.16 : 0.05); disc.playbackRate.setTargetAtTime(quiet ? 0.25 : 0.7 + Math.min(1, v / 60) * 1.7, now, 0.1); // a record that stops drops in pitch
    },
    /** How far the page has just moved. Two quick changes of direction in a row are a scratch. */
    scroll(by: number) {
      const at = performance.now() / 1000, d = Math.sign(by), pace = Math.abs(by) / Math.max(0.008, at - moved); moved = at; if (!d || Math.abs(by) < 3) return;
      if (way && d !== way) { const quick = at - swung < 0.65; swung = at; if (quick && ctx?.state === "running") stroke(d < 0, Math.min(1, pace / 6000)); } way = d;
    },
    get state() { return { ctx: ctx?.state ?? "none", gain: ctx ? gain.gain.value : 0, rate: ctx ? source.playbackRate.value : 0, wind: ctx ? wind.gain.value : 0, scratching: ctx ? ctx.currentTime < busy : false }; },
  };
}
