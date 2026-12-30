/** Prism's link rule (see lib/looks.ts): other looks' addresses open the Prism page for the same thing. */
import { lookHref } from "@/lib/looks";

export const PRISM_ROOT = "/prism";
export const toPrismHref = lookHref(PRISM_ROOT);
