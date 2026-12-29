/** Metro's link rule (see lib/looks.ts): other looks' addresses open the Metro page for the same thing. */
import { lookHref } from "@/lib/looks";

export const METRO_ROOT = "/metro";
export const toMetroHref = lookHref(METRO_ROOT);
