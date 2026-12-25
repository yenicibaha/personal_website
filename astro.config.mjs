import { defineConfig } from "astro/config";
import sitemap from "@astrojs/sitemap";

export default defineConfig({
  site: "https://baha.is-a.dev",
  output: "static",
  trailingSlash: "ignore",
  redirects: { "/cv": "/Baha-Yenici-CV.pdf" },
  integrations: [sitemap({ filter: (page) => !page.includes("/cv") })],
});
