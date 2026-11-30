"use client";

import { usePathname } from "next/navigation";
import "@/app/art.css";
import { sceneFor } from "./area";
import { Scene } from "./scenes";

/**
 * The scene behind a page's heading, picked from the address. It takes
 * no room and no clicks: it sits in the top corner of the content, behind
 * it, fading out toward the text. Its container needs `area-art-host`.
 */
export function AreaScene() {
  const pathname = usePathname();
  return (
    <div className="area-art" aria-hidden>
      <Scene kind={sceneFor(pathname ?? "/")} />
    </div>
  );
}

/** The same scene, standing in the empty foot of a sidebar. */
export function SideScene() {
  const pathname = usePathname();
  return (
    <div className="side-art" aria-hidden>
      <Scene kind={sceneFor(pathname ?? "/")} fit="tall" />
    </div>
  );
}
