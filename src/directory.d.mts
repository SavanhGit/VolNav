import type { Place } from "../app/places";
export const all: Place[];
export function search(
  query: string,
  category?: string,
): { b: Place; room: string; score: number }[];
