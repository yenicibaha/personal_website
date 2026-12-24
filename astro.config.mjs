import { defineConfig } from "astro/config";
import sitemap from "@astrojs/sitemap";

export default defineConfig({
  site: "https://devportfolio-dyo.pages.dev",
  output: "static",
  trailingSlash: "ignore",
  redirects: { "/cv": "/Baha-Yenici-CV.pdf" },
  integrations: [sitemap({ filter: (page) => !page.includes("/cv") })],
});
