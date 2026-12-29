import type { ImageMetadata } from "astro";
import { projects, type Lang } from "./content";

type Text = Record<Lang, string>;
const icons = import.meta.glob<{ default: ImageMetadata }>("../assets/apps/*.png", { eager: true });

/** Links and buttons come from `projects`; only the short line and the icon live here. */
const app = (name: string, icon: string, tr: string, en: string) => {
  const project = projects.find((p) => p.name === name);
  if (!project) throw new Error(`No project called ${name}`);
  return {
    name,
    icon: icons[`../assets/apps/${icon}.png`].default,
    text: { tr, en } as Text,
    url: (project.live?.url ?? project.code)!,
    label: project.live?.label ?? ({ tr: "GitHub", en: "GitHub" } as Text),
  };
};

/** Two flats a floor, from the top down: the most valuable ones live at the top. */
export const flats = [
  app("Zeytin", "zeytin", "Sürpriz paketler", "Surprise food bags"),
  app("CyprusGO", "cyprusgo", "Kıbrıs'ta ulaşım", "Transport in Cyprus"),
  app("Pin Person", "pinperson", "Harita oyunu", "Map guessing game"),
  app("Know My BOO!", "knowmyboo", "Çiftler için test", "A quiz for couples"),
  app("23.59 PARTY", "party", "Yılbaşı partisi", "New Year party"),
  app("BırakGez", "birakgez", "Bavul emaneti", "Luggage storage"),
  app("5x5x5", "5x5x5", "Gerilim oyunu, PC", "Horror game, PC"),
  app("Grandma's Couch", "grandmas-couch", "Kazı oyunu, PC", "Digging game, PC"),
  app("SkyRidge", "skyridge", "Parti oyunu, yapımda", "Party game, in the works"),
  app("Almost Abroad", "almost-abroad", "Yol oyunu, yapımda", "Road trip, in the works"),
  app("AJANS", "ajans", "Yapay zekâ ekibi", "A team of AI agents"),
];
