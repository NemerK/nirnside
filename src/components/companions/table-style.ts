/**
 * Table classes that need no look's stylesheet, so the shared Companions
 * and Houses pages read the same in every look, Atlas included.
 */
export const TABLE = {
  className: "w-full text-[13px]",
  headClassName: "text-left text-[12px] text-fg-subtle",
  headRowClassName: "border-b border-border [&>th]:px-3 [&>th]:py-2 [&>th]:font-normal [&>th]:whitespace-nowrap [&>th:first-child]:pl-4 [&>th:last-child]:pr-4",
  bodyRowClassName: "border-b border-border/50 last:border-0 hover:bg-surface-2/40 [&>td]:px-3 [&>td]:py-2 [&>td:first-child]:pl-4 [&>td:last-child]:pr-4",
} as const;
