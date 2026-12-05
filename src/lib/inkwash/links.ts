/** Inkwash's link rule (see lib/looks.ts): other looks' addresses open the Inkwash page for the same thing. */
import { lookHref } from "@/lib/looks";

export const INKWASH_ROOT = "/inkwash";
export const toInkwashHref = lookHref(INKWASH_ROOT);
