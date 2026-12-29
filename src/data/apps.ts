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

export const appGroups: { title: Text; apps: ReturnType<typeof app>[] }[] = [
  {
    title: { tr: "Girişimlerim", en: "My startups" },
    apps: [
      app("CyprusGO", "cyprusgo", "Kıbrıs'ta otobüs, servis ve taksi", "Buses, shuttles and taxis in Cyprus"),
      app("Zeytin", "zeytin", "İzmir'de indirimli sürpriz paketler", "Discounted surprise food bags in Izmir"),
    ],
  },
  {
    title: { tr: "Uygulamalar ve oyunlar", en: "Apps and games" },
    apps: [
      app("Pin Person", "pinperson", "Ünlünün doğduğu yeri haritada bul", "Pin where a famous person was born"),
      app("Know My BOO!", "knowmyboo", "İki telefonla oynanan çift testi", "A couples quiz for two phones"),
      app("23.59 PARTY", "party", "15 oyunlu çevrimiçi yılbaşı partisi", "An online New Year party with 15 games"),
      app("BırakGez", "birakgez", "Bavulunu bir dükkâna bırak, gez", "Leave your bags at a local shop"),
      app("5x5x5", "5x5x5", "Gerilim bulmacası, bilgisayarda oynanır", "Horror puzzle, played on a computer"),
      app("Babaannenin Koltuğu", "babaannenin-koltugu", "3D kazı oyunu, bilgisayarda oynanır", "3D digging game, played on a computer"),
    ],
  },
  {
    title: { tr: "Geliştirdiğim diğer projeler", en: "Also building" },
    apps: [
      app("SkyRidge", "skyridge", "Uçan adalarda parti oyunu", "A party game on floating islands"),
      app("Almost Abroad", "almost-abroad", "Birlikte oynanan yolculuk oyunu", "A co-op road trip game"),
      app("AJANS", "ajans", "Yapay zekâ ajanlarını yöneten araç", "A tool that coordinates AI agents"),
    ],
  },
];
