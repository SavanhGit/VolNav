import type { Place } from "../app/places";
export const all: Place[];
export function search(
  query: string,
  category?: string | string[],
): { b: Place; room: string; score: number }[];
export function suggest(
  query: string,
  category?: string | string[],
): { b: Place; room: "" }[];
