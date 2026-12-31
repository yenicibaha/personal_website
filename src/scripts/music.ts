// "When Time Called Me Darling" by HoliznaCC0, CC0 1.0. It streams, and only once somebody wants to hear it.
const KEY = "music", LOUD = 0.6;

export function createMusic(button: HTMLButtonElement) {
  let song: HTMLAudioElement | undefined, on = false, timer = 0;
  const saved = () => { try { return localStorage.getItem(KEY); } catch { return null; } };
  const save = (v: string) => { try { localStorage.setItem(KEY, v); } catch {} };
  const show = () => button.setAttribute("aria-pressed", String(on));
  const fade = (to: number, step: number, done?: () => void) => {
    clearInterval(timer);
    timer = window.setInterval(() => {
      const v = song!.volume + Math.sign(to - song!.volume) * step, there = Math.abs(to - v) <= step;
      song!.volume = there ? to : Math.min(1, Math.max(0, v));
      if (there) { clearInterval(timer); done?.(); }
    }, 50);
  };
  /** False when the browser wants a tap first. */
  const play = async () => {
    if (!song) { song = new Audio(button.dataset.src); song.loop = true; song.volume = 0; }
    on = true; show();
    try { await song.play(); if (on) fade(LOUD, 0.02); return true; } catch { on = false; show(); return false; }
  };
  const stop = () => { on = false; show(); if (song) fade(0, 0.05, () => { if (!on) song!.pause(); }); };
  button.addEventListener("click", () => { if (on) { stop(); save("off"); } else { play(); save("on"); } });
  document.addEventListener("visibilitychange", () => { if (on && song) document.hidden ? song.pause() : song.play().catch(() => {}); });
  return {
    /** Starts with the flight, unless the visitor has switched music off before. Where sound needs a tap, the next one starts it. */
    async begin() {
      if (on || saved() === "off" || (await play())) return;
      const first = (e: Event) => { removeEventListener("click", first, true); if (!on && saved() !== "off" && !button.contains(e.target as Node) && !(e.target as Element).closest?.("a")) play(); };
      addEventListener("click", first, true);
    },
  };
}
