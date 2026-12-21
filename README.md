# Baha Yenici — Portfolio

Personal developer portfolio and interactive CV built with **Astro**, **Tailwind CSS v4**, and deployed on **Cloudflare Workers Static Assets** (`bahayenici-portfolyo`) & **Cloudflare Pages** (`devportfolio-dyo.pages.dev`).

## Features

- **Bilingual (EN / TR)** instant switcher persisted in `localStorage`
- **Dark / Light** theme toggle with `#9333ea` violet accent and `IBM Plex Mono` + `Space Grotesk` typography
- **Updated CV data** covering CyprusGO, Zeytin App, Nosyon Design Innovation, NeoOne Technology, Twinleon Software, Innolife Mechatronics, education, skills, and summits/competitions
- **Filterable project showcase** with verified live App Store, website, demo, and GitHub links
- **Interactive `/cv` page** with print layout and downloadable 1-page PDF (`/Baha-Yenici-CV.pdf`)
- **SEO ready**: Open Graph, Twitter Card, JSON-LD `Person` schema, sitemap, and `robots.txt`

## Development

```bash
npm install
npm run dev
npm run build
```

## Deployment

- **Cloudflare Worker (`bahayenici-portfolyo`):**
  ```bash
  npm run deploy
  ```
- **Cloudflare Pages (`devportfolio` / `devportfolio-dyo.pages.dev`):** used for attaching `baha.is-a.dev` via `is-a-dev/register` (since `is-a.dev` disallows CNAMEs pointing directly to `*.workers.dev`).

## Structure

- `src/data/portfolio.ts` — single source of truth for EN/TR portfolio & CV content
- `src/pages/index.astro` — main portfolio page
- `src/pages/cv.astro` — printable interactive CV page
- `public/Baha-Yenici-CV.pdf` — generated 1-page ATS-friendly PDF resume
- `cloudflare.config.ts` — Cloudflare Workers configuration (`cf` CLI)
