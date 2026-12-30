"use client";

import { useCallback, type ReactNode } from "react";
import { useRouter } from "next/navigation";
import { aether } from "@/components/aether/engine";
import { AspectStage } from "@/components/aspect/character-bar";
import { PRISM_ROOT } from "@/lib/prism/links";

/**
 * A character's card in Prism: Aspect's stage (who this is, under what
 * their class does in the role the player gave them), standing on one of
 * Aether's cards. Nothing of either is copied: the stage is Aspect's own
 * component at Prism's addresses, and a step by key takes the same flight
 * a click on the arrow gets (Aether's engine).
 */
export function PrismStage({ id, children }: { id: string; children: ReactNode }) {
  const router = useRouter();
  const go = useCallback(
    (href: string) => {
      aether.begin(href, null);
      router.push(href);
    },
    [router],
  );
  return (
    <AspectStage id={id} root={PRISM_ROOT} go={go}>
      {children}
    </AspectStage>
  );
}
