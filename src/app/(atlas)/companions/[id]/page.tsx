import Link from "next/link";
import { notFound } from "next/navigation";
import { ArrowLeft } from "lucide-react";
import { PageFrame, PageScroll } from "@/components/ui";
import { CompanionProfileView } from "@/components/companions/profile";
import { companionPageData } from "@/lib/party/companions";

export const dynamic = "force-dynamic";

export default async function CompanionPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const data = companionPageData();
  const companion = data.guide.companions.find((c) => String(c.collectibleId) === id);
  if (!companion) notFound();
  return (
    <PageFrame>
      <Link href="/companions" className="mb-4 inline-flex shrink-0 items-center gap-1.5 text-sm text-fg-muted hover:text-fg">
        <ArrowLeft className="h-4 w-4" /> Companions
      </Link>
      <PageScroll>
        <CompanionProfileView c={companion} data={data} />
      </PageScroll>
    </PageFrame>
  );
}
