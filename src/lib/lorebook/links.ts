/** Lorebook's link rule (see lib/looks.ts): other looks' addresses open the Lorebook page for the same thing. */
import { lookHref } from "@/lib/looks";

export const LOREBOOK_ROOT = "/lorebook";
export const toLorebookHref = lookHref(LOREBOOK_ROOT);
