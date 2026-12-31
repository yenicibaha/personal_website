import type { ImageMetadata } from "astro";
import { projects, type Lang } from "./content";

type Text = Record<Lang, string>;
const insides = import.meta.glob<{ default: ImageMetadata }>("../assets/inside/*.webp", { eager: true });
const icons = import.meta.glob<{ default: ImageMetadata }>("../assets/apps/*.png", { eager: true });

/** Floors and glass as built in scenes/tower.py: eight, eleven and twelve storeys on top of a hall. */
const FLOOR: Record<string, number> = { ajans: 2, "almost-abroad": 3, skyridge: 5, "grandmas-couch": 6, "5x5x5": 7, birakgez: 10, party: 12, knowmyboo: 15, pinperson: 17, aerhold: 19, cyprusgo: 22, zeytin: 28 };

/** Links and buttons come from `projects`; only the short line and the icon live here. */
const app = (name: string, icon: string, tr: string, en: string) => {
  const project = projects.find((p) => p.name === name);
  if (!project) throw new Error(`No project called ${name}`);
  return {
    name,
    icon: icons[`../assets/apps/${icon}.png`].default,
    key: icon,
    /** The app itself, shown after the poster. */
    inside: insides[`../assets/inside/${icon}.webp`].default,
    /** Glass in m². */
    glass: icon === "zeytin" || icon === "cyprusgo" ? 346 : 150,
    floor: FLOOR[icon],
    text: { tr, en } as Text,
    tech: project.tech,
    url: project.live?.url ?? project.code,
    live: Boolean(project.live),
    label: project.live?.label ?? ({ tr: "GitHub", en: "GitHub" } as Text),
  };
};

/** Most valuable first, so it gets the top flat. */
const apps = [
  app("Zeytin", "zeytin", "Günün sonunda kalan yemekler, indirimli sürpriz paketlerde. İzmir'de.", "End-of-day food in discounted surprise bags. In Izmir."),
  app("CyprusGO", "cyprusgo", "Kıbrıs'ın otobüsleri, servisleri ve taksileri tek haritada. Çevrimdışı da çalışır.", "Buses, shuttles and taxis in Cyprus on one map. Works offline too."),
  app("Aerhold", "aerhold", "Uçan adalarda, 8 kişiye kadar internetten üs savunma oyunu. Yapım aşamasında.", "Online base defence on floating islands for up to 8 players. In development."),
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
