// Shows the 5x5x5 game, which is served from its own server, under /5x5x5/ of this site.
const ORIGIN = "https://5x5x5.92-5-50-141.sslip.io";
const BASE = "/5x5x5";

export async function onRequest({ request }) {
  const url = new URL(request.url);
  if (url.pathname === BASE) return Response.redirect(url.origin + BASE + "/" + url.search, 301);
  if (request.method !== "GET" && request.method !== "HEAD") return new Response(null, { status: 405 });

  // The game is static files: no cookies or other visitor headers are passed on.
  const answer = await fetch(ORIGIN + url.pathname.slice(BASE.length) + url.search, { method: request.method, redirect: "manual" });
  const result = new Response(answer.body, answer);
  // The game server marks its own address noindex, so only the address on this site is listed in search.
  if (url.pathname === BASE + "/" && answer.ok) result.headers.delete("x-robots-tag");
  return result;
}
