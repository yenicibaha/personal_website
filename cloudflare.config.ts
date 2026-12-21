import { defineConfig } from "cf/config";

export default defineConfig({
  worker: {
    name: "bahayenici-portfolyo",
    compatibilityDate: "2026-12-21",
    workersDev: true,
    observability: {
      enabled: true,
      traces: {
        enabled: true,
      },
    },
    assets: {
      htmlHandling: "auto-trailing-slash",
      notFoundHandling: "404-page",
    },
  },
});
