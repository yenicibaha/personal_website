import type { ImageMetadata } from "astro";
import plan from "./tower.json";
import { projects, type Lang } from "./content";

type Text = Record<Lang, string>;
const insides = import.meta.glob<{ default: ImageMetadata }>("../assets/inside/*.webp", { eager: true });
const icons = import.meta.glob<{ default: ImageMetadata }>("../assets/apps/*.png", { eager: true });

const window = (key: string) => plan.boxes[key as keyof typeof plan.boxes];

/** Links and buttons come from `projects`; only the short line and the icon live here. */
const app = (name: string, icon: string, tr: string, en: string) => {
  const project = projects.find((p) => p.name === name);
  if (!project) throw new Error(`No project called ${name}`);
  return {
    name,
    icon: icons[`../assets/apps/${icon}.png`].default,
    key: icon,
    /** What its window shows: a cover, then the app itself. */
    cover: insides[`../assets/inside/${icon}-cover.webp`]?.default ?? project.image,
    inside: insides[`../assets/inside/${icon}.webp`].default,
    /** Glass in m², as drawn in tower.json. */
    glass: Math.round((window(icon).w - 0.6) * ((window(icon).w - 0.7) / 2.048 + 0.1)),
    floor: Math.round(window(icon).y / 4) + 1,
    text: { tr, en } as Text,
    tech: project.tech,
    url: (project.live?.url ?? project.code)!,
    live: Boolean(project.live),
    label: project.live?.label ?? ({ tr: "GitHub", en: "GitHub" } as Text),
  };
};

/** Most valuable first, so it gets the top flat. */
const apps = [
  app("Zeytin", "zeytin", "Günün sonunda kalan yemekler, indirimli sürpriz paketlerde. İzmir'de.", "End-of-day food in discounted surprise bags. In Izmir."),
  app("CyprusGO", "cyprusgo", "Kıbrıs'ın otobüsleri, servisleri ve taksileri tek haritada. Çevrimdışı da çalışır.", "Buses, shuttles and taxis in Cyprus on one map. Works offline too."),
  app("Pin Person", "pinperson", "Ünlünün yüzünü gör, doğduğu yeri haritada işaretle. Tek başına ya da düelloda.", "See a famous face, pin where they were born. Alone or in duels."),
  app("Know My BOO!", "knowmyboo", "Çiftler için iki telefonla oynanan test. 12 dilde, uçtan uca şifreli.", "A quiz for couples on two phones. 12 languages, end-to-end encrypted."),
  app("23.59 PARTY", "party", "Tarayıcıda yılbaşı partisi: arkadaşlarınla 15 tane 3D oyun.", "A New Year party in the browser: 15 3D games with your friends."),
  app("BırakGez", "birakgez", "Bavulunu yakındaki dükkâna bırak, şehri elin boş gez. Demo.", "Leave your bag at a nearby shop and walk the city hands-free. Demo."),
  app("5x5x5", "5x5x5", "Her kapı aynı odaya açılıyor ve her seferinde bir şey yanlış. Bilgisayarda.", "Every door opens into the same room, and something is always wrong. On PC."),
  app("Grandma's Couch", "grandmas-couch", "Babaannenin yüzüğü koltuğun içinde. Kaz ve geçmişe in. Bilgisayarda.", "Grandma's ring is lost in the couch. Dig into the past. On PC."),
  app("SkyRidge", "skyridge", "Uçan adalarda tokatlı, fizik tabanlı parti oyunu. Yapım aşamasında.", "A physics party game of slaps on floating islands. In development."),
  app("Almost Abroad", "almost-abroad", "Eski bir arabayla 1-4 kişilik yolculuk oyunu. Yapım aşamasında.", "A road trip in an old car for 1 to 4 players. In development."),
  app("AJANS", "ajans", "Birden fazla yapay zekâ ajanını tek projede çalıştıran araç.", "Runs several AI agents together on one codebase."),
];

/** From the lowest window to the highest, the way the stork meets them. */
export const flats = apps.toReversed();
