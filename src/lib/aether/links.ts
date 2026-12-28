/** Aether's link rule (see lib/looks.ts): other looks' addresses open the Aether page for the same thing. */
import { lookHref } from "@/lib/looks";

export const AETHER_ROOT = "/aether";
export const toAetherHref = lookHref(AETHER_ROOT);
