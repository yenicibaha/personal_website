import type { ImageMetadata } from "astro";
import { projects } from "./content";

const insides = import.meta.glob<{ default: ImageMetadata }>("../assets/inside/*.webp", { eager: true });
/** One big screen along the avenue, in the order the car meets them. `light` is the average colour of its picture: what it throws on the street. */
const sign = (name: string, key: string, tone: string, light: number[]) => {
  const project = projects.find((p) => p.name === name);
  if (!project) throw new Error(`No project called ${name}`);
  return { project, key, tone, light, cover: insides[`../assets/inside/${key}-cover.webp`]?.default ?? project.image, inside: insides[`../assets/inside/${key}.webp`].default };
};

export const signs = [
  sign("Zeytin", "zeytin", "#9ddc5a", [0.89, 0.87, 0.82]),
  sign("CyprusGO", "cyprusgo", "#ff9a3d", [0.24, 0.23, 0.22]),
  sign("Aerhold", "aerhold", "#ffb14a", [0.45, 0.36, 0.32]),
  sign("Pin Person", "pinperson", "#ff4b5f", [0.62, 0.1, 0.14]),
  sign("23.59 PARTY", "party", "#38e0c4", [0.11, 0.18, 0.19]),
  sign("Know My BOO!", "knowmyboo", "#ffe04a", [0.87, 0.77, 0.39]),
  sign("5x5x5", "5x5x5", "#ffc24d", [0.15, 0.12, 0.09]),
  sign("Grandma's Couch", "grandmas-couch", "#a9d977", [0.51, 0.45, 0.32]),
  sign("BırakGez", "birakgez", "#ff5240", [0.26, 0.14, 0.14]),
  sign("SkyRidge", "skyridge", "#54c8ff", [0.43, 0.43, 0.37]),
  sign("Almost Abroad", "almost-abroad", "#ff8f4d", [0.4, 0.38, 0.29]),
  sign("AJANS", "ajans", "#6f9bff", [0.15, 0.15, 0.18]),
];
