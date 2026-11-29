/** Orrery's link rule (see lib/looks.ts): other looks' addresses open the Orrery page for the same thing. */
import { lookHref } from "@/lib/looks";

export const ORRERY_ROOT = "/orrery";
export const toOrreryHref = lookHref(ORRERY_ROOT);
