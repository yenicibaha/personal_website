import type { ImageMetadata } from "astro";
import atlas from "../assets/street/atlas.webp";
import walls from "../assets/street/walls.webp";
import model from "../assets/models/beetle.glb?url";
import skin from "../assets/models/beetle.webp";
import { projects } from "./content";

const insides = import.meta.glob<{ default: ImageMetadata }>("../assets/inside/*.webp", { eager: true });
/** One big screen along the avenue. The order is also the order of the cells in street/atlas.webp. */
const sign = (name: string, key: string, tone: string) => {
  const project = projects.find((p) => p.name === name);
  if (!project) throw new Error(`No project called ${name}`);
  return { project, key, tone, cover: insides[`../assets/inside/${key}-cover.webp`]?.default ?? project.image, inside: insides[`../assets/inside/${key}.webp`].default };
};

export const signs = [
  sign("Zeytin", "zeytin", "#9ddc5a"),
  sign("CyprusGO", "cyprusgo", "#ff9a3d"),
  sign("Aerhold", "aerhold", "#ffb14a"),
  sign("Pin Person", "pinperson", "#ff4b5f"),
  sign("23.59 PARTY", "party", "#38e0c4"),
  sign("Know My BOO!", "knowmyboo", "#ffe04a"),
  sign("5x5x5", "5x5x5", "#ffc24d"),
  sign("Grandma's Couch", "grandmas-couch", "#a9d977"),
  sign("BırakGez", "birakgez", "#ff5240"),
  sign("SkyRidge", "skyridge", "#54c8ff"),
  sign("Almost Abroad", "almost-abroad", "#ff8f4d"),
  sign("AJANS", "ajans", "#6f9bff"),
];
export const avenueFiles = { walls: walls.src, atlas: atlas.src, car: { model, skin: skin.src } };
