import type { Cut } from "../scripts/film";
import cuts from "./films.json";

/** Rendered by scenes/street.py and scenes/tower.py; the pictures are in public/film. */
export const films = cuts as unknown as Record<"streetWide" | "streetTall" | "towerWide" | "towerTall", Cut>;
