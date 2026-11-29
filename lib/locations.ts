import type { GeoPoint } from "./types";

export const DEFAULT_CITY = "Lahore";
export const DEFAULT_COUNTRY = "Pakistan";

export const LAHORE_CENTER: GeoPoint = { lat: 31.5204, lng: 74.3587 };

export interface LahoreArea {
  name: string;
  lat: number;
  lng: number;
  aliases?: string[];
}

export const LAHORE_AREAS: LahoreArea[] = [
  { name: "Gulberg III", lat: 31.5102, lng: 74.3441, aliases: ["gulberg", "gulberg 3", "mm alam"] },
  { name: "Gulberg II", lat: 31.5162, lng: 74.3496, aliases: ["gulberg 2"] },
  { name: "Liberty Market", lat: 31.5121, lng: 74.3416, aliases: ["liberty"] },
  { name: "Model Town", lat: 31.4839, lng: 74.3258, aliases: ["model town"] },
  { name: "Garden Town", lat: 31.5008, lng: 74.3247, aliases: ["garden town", "barkat market"] },
  { name: "Faisal Town", lat: 31.4775, lng: 74.3054, aliases: ["faisal town"] },
  { name: "Johar Town", lat: 31.4697, lng: 74.2728, aliases: ["johar town", "emporium"] },
  { name: "DHA Phase 3", lat: 31.4744, lng: 74.3749, aliases: ["dha 3", "dha phase 3", "y block"] },
  { name: "DHA Phase 5", lat: 31.4638, lng: 74.4094, aliases: ["dha", "dha 5", "dha phase 5"] },
  { name: "DHA Phase 6", lat: 31.4682, lng: 74.4426, aliases: ["dha 6", "dha phase 6"] },
  { name: "Lahore Cantt", lat: 31.5315, lng: 74.3821, aliases: ["cantt", "saddar cantt", "fortress"] },
  { name: "Cavalry Ground", lat: 31.4988, lng: 74.3665, aliases: ["cavalry"] },
  { name: "Mall Road", lat: 31.5546, lng: 74.3239, aliases: ["mall road", "shahrah-e-quaid-e-azam", "charing cross"] },
  { name: "Shadman", lat: 31.5403, lng: 74.3315, aliases: ["shadman"] },
  { name: "Ichhra", lat: 31.5311, lng: 74.3189, aliases: ["ichhra"] },
  { name: "Anarkali", lat: 31.5689, lng: 74.3106, aliases: ["anarkali"] },
  { name: "Data Darbar", lat: 31.582, lng: 74.3095, aliases: ["data darbar", "walled city", "androon lahore"] },
  { name: "Allama Iqbal Town", lat: 31.5126, lng: 74.2877, aliases: ["iqbal town", "allama iqbal"] },
  { name: "Samanabad", lat: 31.5349, lng: 74.2981, aliases: ["samanabad"] },
  { name: "Township", lat: 31.4547, lng: 74.3005, aliases: ["township"] },
  { name: "Wapda Town", lat: 31.4342, lng: 74.2652, aliases: ["wapda town"] },
  { name: "Bahria Town", lat: 31.3667, lng: 74.1835, aliases: ["bahria town", "bahria"] },
];

export const LAHORE_AREA_NAMES = LAHORE_AREAS.map((a) => a.name);

/**
 * Resolves a Lahore neighborhood/address into real Lahore coordinates so
 * Haversine distance and NGO matching reflect actual Lahore geography.
 */
export function resolveLahoreCoords(
  area: string,
  address = "",
  fallback: GeoPoint = LAHORE_CENTER,
): GeoPoint {
  const haystack = `${area} ${address}`.trim().toLowerCase();
  const base =
    fallback.lat >= 30 && fallback.lat <= 33 && fallback.lng >= 73 && fallback.lng <= 75.5
      ? fallback
      : LAHORE_CENTER;

  if (haystack) {
    const exact = LAHORE_AREAS.find((a) => a.name.toLowerCase() === area.trim().toLowerCase());
    if (exact) return { lat: exact.lat, lng: exact.lng };

    const matched = LAHORE_AREAS.find(
      (a) =>
        haystack.includes(a.name.toLowerCase()) ||
        a.aliases?.some((alias) => haystack.includes(alias)),
    );
    if (matched) return { lat: matched.lat, lng: matched.lng };
  }

  let hash = 0;
  for (let i = 0; i < haystack.length; i++) hash = (hash * 31 + haystack.charCodeAt(i)) | 0;
  const latDelta = ((Math.abs(hash) % 7) - 3) * 0.004;
  const lngDelta = (((Math.abs(hash) >> 3) % 7) - 3) * 0.004;
  return {
    lat: Number((base.lat + latDelta).toFixed(4)),
    lng: Number((base.lng + lngDelta).toFixed(4)),
  };
}
