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
export type Place = {
  id: string;
  codes: string[];
  name: string;
  aliases: string[];
  rooms: Record<string, string>;
  source: string;
  category: string;
  entries: number[];
  osm?: number;
  xy?: [number, number];
  address?: string;
};
export type Walk = { points: [number, number][]; meters: number };
