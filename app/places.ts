import {
  BookOpen,
  GraduationCap,
  BedDouble,
  Utensils,
  Trophy,
  Landmark,
  CircleParking,
  type LucideIcon,
} from "lucide-react";
export const icons: Record<string, LucideIcon> = {
  Academic: GraduationCap,
  Libraries: BookOpen,
  Housing: BedDouble,
  Dining: Utensils,
  Athletics: Trophy,
  Campus: Landmark,
  Parking: CircleParking,
};
export type Entrance = {
  label: string;
  side: string;
  stairs: boolean | null;
  stairsOnArrival?: "up" | "down";
};
export function stairNote(door: Entrance, leaving = false) {
  if (!door.stairs) return "";
  const direction = door.stairsOnArrival;
  if (!direction) return "Stairs";
  const reverse = direction === "down" ? "up" : "down";
  return `Stairs ${leaving ? reverse : direction}`;
}
export type Place = {
  id: string;
  codes: string[];
  name: string;
  aliases: string[];
  rooms: Record<string, string>;
  source: string;
  category: string;
  entries: number[];
  entrances?: (Entrance & { node: number; xy: [number, number] })[];
  osm?: number;
  bounds?: [[number, number], [number, number]];
  xy?: [number, number];
  address?: string;
};
export type Walk = {
  points: [number, number][];
  meters: number;
  startEntrance?: Entrance;
  endEntrance?: Entrance;
};

export const palette: Record<string, string> = {
  Academic: "#537493",
  Athletics: "#37816b",
  Dining: "#bf672e",
  Housing: "#866eaa",
  Libraries: "#b86235",
  Parking: "#5277a4",
  Campus: "#427875",
};
