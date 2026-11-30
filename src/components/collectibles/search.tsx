"use client";

import { Search } from "lucide-react";
import { usePathname, useRouter, useSearchParams } from "next/navigation";
import { useState } from "react";

/** Search within the collectibles shown; keeps the page, the look and every other choice. */
export function CollectibleSearch({ initial }: { initial: string }) {
  const router = useRouter();
  const pathname = usePathname();
  const params = useSearchParams();
  const [value, setValue] = useState(initial);
  return (
    <form
      role="search"
      className="relative min-w-0 flex-1"
      onSubmit={(e) => {
        e.preventDefault();
        const next = new URLSearchParams(params?.toString() ?? "");
        if (value.trim()) next.set("q", value.trim());
        else next.delete("q");
        router.push(`${pathname}?${next.toString()}`, { scroll: false });
      }}
    >
      <Search className="pointer-events-none absolute left-2.5 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-fg-subtle" aria-hidden />
      <input
        type="search"
        value={value}
        onChange={(e) => setValue(e.target.value)}
        placeholder="Search by name or source, then Enter"
        aria-label="Search collectibles"
        className="w-full rounded-lg border border-border bg-surface/70 py-1.5 pl-8 pr-2.5 text-[13px] text-fg placeholder:text-fg-subtle focus:border-accent/60 focus:outline-none"
      />
    </form>
  );
}
