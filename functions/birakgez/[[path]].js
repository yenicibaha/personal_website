// Shows the BırakGez demo, which runs on its own server, under /birakgez/ of this site.
const ORIGIN = "https://birakgez.92-5-50-141.sslip.io";
const BASE = "/birakgez";

export async function onRequest({ request }) {
  const url = new URL(request.url);
  if (url.pathname === BASE) return Response.redirect(url.origin + BASE + "/" + url.search, 301);

  // Pass on only what the demo needs, and only its own cookie.
  const headers = new Headers();
  for (const name of ["accept", "content-type", "x-booking"]) {
    const value = request.headers.get(name);
    if (value) headers.set(name, value);
  }
  const session = /(?:^|;\s*)(sid=[\w-]+)/.exec(request.headers.get("cookie") ?? "");
  if (session) headers.set("cookie", session[1]);

  const body = ["GET", "HEAD"].includes(request.method) ? undefined : await request.arrayBuffer();
  const answer = await fetch(ORIGIN + url.pathname.slice(BASE.length) + url.search, { method: request.method, headers, body, redirect: "manual" });

  const result = new Response(answer.body, answer);
  // The demo server marks its own address noindex, so only the address on this site is listed in search.
  // Only the home page is: the other addresses are data, files and legal texts.
  if (url.pathname === BASE + "/" && answer.ok) result.headers.delete("x-robots-tag");
  const cookie = result.headers.get("set-cookie");
  if (cookie) result.headers.set("set-cookie", cookie.replace("Path=/;", `Path=${BASE}/;`));
  return result;
}
