// The piece is a circle of 50.526 seconds; the file holds a little more than one turn, so the loop has no seam.
const TURN = (60 / 76) * 64, FROM = 0.2, KEY = "muzik";

export function createMusic(button: HTMLButtonElement) {
  let sound: AudioContext | undefined, gain: GainNode | undefined, on = false, ready = false;
  const saved = () => { try { return localStorage.getItem(KEY); } catch { return null; } };
  const save = (v: string) => { try { localStorage.setItem(KEY, v); } catch {} };
  const show = () => button.setAttribute("aria-pressed", String(on));
  const load = async () => {
    const data = await (await fetch(button.dataset.src!)).arrayBuffer(), buffer = await sound!.decodeAudioData(data);
    const source = sound!.createBufferSource(); source.buffer = buffer; source.loop = true; source.loopStart = FROM; source.loopEnd = FROM + TURN;
    source.connect(gain!); source.start(0, FROM);
  };
  const play = async () => {
    on = true; show();
    try {
      if (!sound) { sound = new AudioContext(); gain = sound.createGain(); gain.gain.value = 0; gain.connect(sound.destination); }
      await sound.resume();
      if (!ready) { ready = true; await load(); }
      gain!.gain.cancelScheduledValues(0); gain!.gain.setTargetAtTime(on ? 0.6 : 0, sound.currentTime, 0.7);
    } catch { on = ready = false; show(); }
  };
  const stop = () => { on = false; show(); gain?.gain.setTargetAtTime(0, sound!.currentTime, 0.2); setTimeout(() => { if (!on) sound?.suspend(); }, 1200); };
  button.addEventListener("click", () => { if (on) { stop(); save("off"); } else { play(); save("on"); } });
  document.addEventListener("visibilitychange", () => { if (on) document.hidden ? sound?.suspend() : sound?.resume(); });
  /** Starts with the flight, unless the visitor has switched music off before. */
  return { begin() { if (!on && saved() !== "off") play(); } };
}
