import { Card } from "./ui";

/** The disclosure ZOS's Add-on Terms of Use ask every add-on to carry, word for word. */
export const NON_AFFILIATION_NOTICE =
  "This Add-on is not created by, affiliated with or sponsored by ZeniMax Media Inc. or its affiliates. The Elder Scrolls® and related logos are registered trademarks or trademarks of ZeniMax Media Inc. in the United States and/or other countries. All rights reserved.";

const PRIVACY_URL = "https://github.com/NemerK/nirnside/blob/main/PRIVACY.md";
/** The AGPL asks that anyone using Nirnside, also over a network, can get its source. */
const SOURCE_URL = "https://github.com/NemerK/nirnside";

/**
 * Setup → About: what Nirnside is in three lines (local, free, not ZeniMax's),
 * with the full privacy note one click away.
 */
export function AboutPanel() {
  return (
    <Card as="section" className="p-5">
      <h2 className="text-[15px] font-semibold text-fg">About Nirnside</h2>
      <ul className="mt-3 space-y-1.5 text-[13px] leading-relaxed text-fg-muted">
        <li>Your account data stays on this computer. Nothing is uploaded.</li>
        <li>
          Free: no price, no ads, no paid features. Free software too, under the GNU Affero General Public License:{" "}
          <a href={SOURCE_URL} target="_blank" rel="noreferrer" className="text-fg underline underline-offset-2">
            the source code
          </a>
        </li>
        <li>
          It fetches updates from GitHub and icon pictures from public icon hosts.{" "}
          <a href={PRIVACY_URL} target="_blank" rel="noreferrer" className="text-fg underline underline-offset-2">
            What Nirnside connects to
          </a>
        </li>
      </ul>
      <p className="mt-4 border-t border-border pt-3 text-[12px] leading-relaxed text-fg-subtle">{NON_AFFILIATION_NOTICE}</p>
    </Card>
  );
}
