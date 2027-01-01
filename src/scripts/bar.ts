// When the navigation bar is there. It closes as soon as the visitor drives into another part of the page. After a jump from
// the bar itself it stays, until the visitor drives on from there into the next part.
const KEYS = /^(Key[WS]|Arrow(Up|Down)|Page(Up|Down)|Space|Home|End)$/;

/** `part` tells where the page is: below 0 is the opening, where the bar is always there. Call the result whenever the page has moved. */
export function createBar(links: Iterable<HTMLElement>, part: () => number, set: (off: boolean) => void) {
  let jumped = location.hash.length > 1, from: number | undefined; // `from` is the part in which the visitor took the wheel
  const drive = () => { if (jumped && from === undefined) from = part(); };
  for (const a of links) a.addEventListener("click", () => { jumped = true; from = undefined; });
  for (const n of ["wheel", "touchmove"]) addEventListener(n, drive, { passive: true });
  addEventListener("keydown", (e) => { if (KEYS.test(e.code) && !e.altKey && !e.ctrlKey && !e.metaKey) drive(); });
  return () => { const p = part(); if (from !== undefined && (p < 0 || p !== from)) { jumped = false; from = undefined; } set(p >= 0 && !jumped); };
}
