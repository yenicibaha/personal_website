import { defineConfig } from "astro/config";
import sitemap from "@astrojs/sitemap";

export default defineConfig({
  site: "https://baha.is-a.dev",
  output: "static",
  trailingSlash: "ignore",
  redirects: { "/cv": "/Baha-Yenici-CV.pdf", "/tr/cv": "/Baha-Yenici-CV-TR.pdf" },
  integrations: [sitemap({ customPages: ["https://baha.is-a.dev/grandmascouch/", "https://baha.is-a.dev/birakgez/", "https://baha.is-a.dev/5x5x5/"], filter: (page) => !page.includes("/cv"), i18n: { defaultLocale: "en", locales: { en: "en", tr: "tr" } } })],
});
