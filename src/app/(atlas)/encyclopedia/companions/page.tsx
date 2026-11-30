import Link from "next/link";
import { HaveMark } from "@/components/have";
import { ArrowLeft } from "lucide-react";
import { PageFrame, PageHeader, PageScroll } from "@/components/ui";
import { GameIcon } from "@/components/game-icon";
import { COMPANION_FILTERS, companionTags } from "@/lib/game/companions";
import { companionPageData } from "@/lib/party/companions";

export const dynamic = "force-dynamic";

function Fact({ label, children }: { label: string; children: React.ReactNode }) {
  return (
    <div className="grid grid-cols-[7.5rem_1fr] gap-2 text-[13px]">
      <dt className="text-fg-subtle">{label}</dt>
      <dd className="min-w-0 text-fg-muted">{children}</dd>
    </div>
  );
}

export default async function LibraryCompanionsPage({ searchParams }: { searchParams: Promise<Record<string, string | string[] | undefined>> }) {
  const sp = await searchParams;
  const data = companionPageData();
  const all = data.guide.companions;
  const chips = COMPANION_FILTERS.map((f) => ({ ...f, count: all.filter((c) => companionTags(c).includes(f.id)).length })).filter((f) => f.count > 0);
  const show = chips.find((f) => f.id === sp.show)?.id ?? null;
  const companions = show ? all.filter((c) => companionTags(c).includes(show)) : all;
  return (
    <PageFrame>
      <Link href="/encyclopedia" className="mb-4 inline-flex shrink-0 items-center gap-1.5 text-sm text-fg-muted hover:text-fg">
        <ArrowLeft className="h-4 w-4" /> Encyclopedia
      </Link>
      <PageHeader
        title="Companions"
        subtitle="Every companion in the game: who they are, where the game says they come from, their perk and keepsake."
      />
      <PageScroll>
        {chips.length > 0 ? (
          <nav aria-label="Show" className="mb-4 flex flex-wrap gap-1.5 text-[13px]">
            {[{ id: null as string | null, label: "All", count: all.length, title: undefined as string | undefined }, ...chips].map((f) => (
              <Link
                key={f.id ?? "all"}
                href={f.id ? `?show=${f.id}` : "?"}
                scroll={false}
                title={f.title}
                aria-current={show === f.id ? "page" : undefined}
                className={`inline-flex items-baseline gap-1.5 rounded-md border px-2.5 py-1 ${show === f.id ? "border-accent/50 bg-accent-soft text-fg" : "border-border text-fg-muted hover:text-fg"}`}
              >
                {f.label} <span className="text-[12px] tabular-nums text-fg-subtle">{f.count}</span>
              </Link>
            ))}
          </nav>
        ) : null}
        {!data.catalogued ? (
          <p className="mb-4 rounded-xl border border-border bg-surface/70 px-4 py-3 text-[13px] text-fg-muted">
            {companions.length > 0 ? "Only the companions your save lists are shown. " : ""}
            Run <code className="rounded bg-surface-2 px-1 text-fg">/nirncatalog</code> with Catalog 0.2.14 or newer, then{" "}
            <code className="rounded bg-surface-2 px-1 text-fg">/reloadui</code>, to list every companion with its source, quest and perk.
          </p>
        ) : null}
        <ul className="grid grid-cols-1 gap-4 lg:grid-cols-2">
          {companions.map((c) => (
            <li key={c.collectibleId} id={`c-${c.collectibleId}`} className="scroll-mt-4 rounded-xl border border-border bg-surface/70 p-4">
              <div className="flex items-start gap-3">
                <GameIcon name={c.name} icon={c.icon} size={48} />
                <div className="min-w-0 flex-1">
                  <div className="flex flex-wrap items-baseline justify-between gap-2">
                    <h2 className="text-[17px] font-semibold text-fg">
                      <Link href={`/companions/${c.collectibleId}`} className="hover:text-accent">
                        {c.name}
                      </Link>
                    </h2>
                    {c.owned ? (
                      <Link href={`/companions/${c.collectibleId}`} className="inline-flex items-center gap-1.5 text-[13px] text-fg hover:text-accent">
                        <HaveMark state="all" size={16} title="Recruited" /> Recruited{c.level != null ? `, level ${c.level}` : ""}
                      </Link>
                    ) : (
                      <span className="inline-flex items-center gap-1.5 text-[13px] text-fg-subtle">
                        <HaveMark state="none" size={16} title="Not recruited" /> Not recruited
                      </span>
                    )}
                  </div>
                  <p className="text-[13px] text-fg-muted">{[c.race, c.gender, c.theme ? `${c.theme} themed` : null].filter(Boolean).join(" · ")}</p>
                </div>
              </div>
              {c.description ? <p className="mt-3 text-[13px] leading-relaxed text-fg-muted">{c.description}</p> : null}
              <dl className="mt-3 space-y-1.5">
                {c.source ? <Fact label="Source">{c.source}</Fact> : null}
                {c.introQuest?.name ? (
                  <Fact label="Recruiting quest">
                    <span className="text-fg">{c.introQuest.name}</span>
                    {c.introQuest.zone ? `, ${c.introQuest.zone}` : ""}
                  </Fact>
                ) : null}
                {c.perk?.name ? (
                  <Fact label="Perk">
                    <span className="text-fg">{c.perk.name}.</span> {c.perk.description}
                  </Fact>
                ) : null}
                {c.keepsake ? (
                  <Fact label="Keepsake">
                    <span className="text-fg">{c.keepsake.name}</span>
                    {c.keepsake.unlocked ? " (unlocked)" : ""}
                    {c.keepsake.description ? <span className="block">{c.keepsake.description}</span> : null}
                    {c.keepsake.hint ? <span className="block text-fg-subtle">{c.keepsake.hint}</span> : null}
                  </Fact>
                ) : null}
              </dl>
              <Link href={`/companions/${c.collectibleId}`} className="mt-3 inline-block text-[13px] text-accent hover:underline">
                Skills, bonuses and your progress
              </Link>
            </li>
          ))}
        </ul>
        {data.guide.looseKeepsakes.length > 0 ? (
          <section className="mt-6">
            <h2 className="text-[15px] font-semibold text-fg">Other keepsakes</h2>
            <ul className="mt-2 grid grid-cols-1 gap-2 lg:grid-cols-2">
              {data.guide.looseKeepsakes.map((k) => (
                <li key={k.collectibleId} className="rounded-xl border border-border bg-surface/70 px-4 py-3 text-[13px] text-fg-muted">
                  <span className="text-fg">{k.name}</span>
                  {k.unlocked ? " (unlocked)" : ""}
                  {k.description ? <span className="block">{k.description}</span> : null}
                  {k.hint ? <span className="block text-fg-subtle">{k.hint}</span> : null}
                </li>
              ))}
            </ul>
          </section>
        ) : null}
      </PageScroll>
    </PageFrame>
  );
}
