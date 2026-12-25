// Google Search Console ownership check. Keep this file, or the site loses its verification.
// It is a function because Pages redirects static .html files to an address without .html.
export const onRequestGet = () =>
  new Response("google-site-verification: google767ed1e97a680158.html", { headers: { "content-type": "text/html; charset=utf-8" } });
