import { useId } from "react";

/**
 * The Nirnside mark: a nirnroot sprig in the plant's own glow, pale mint at
 * the tips and teal at the root, on a dark tile. Drawn for Nirnside; the
 * same shapes are in `src/app/icon.svg` (which every icon file is made
 * from) and in the launcher's page.
 *
 * It uses gradients, so each one drawn takes ids of its own and several
 * can stand on one page.
 */
export function NirnsideMark({ className = "" }: { className?: string }) {
  const id = `nirn${useId().replace(/[^a-zA-Z0-9]/g, "")}`;
  return (
    <svg viewBox="0 0 64 64" className={className} aria-hidden="true">
      <defs>
        <linearGradient id={`${id}leaf`} x1="32" y1="56" x2="32" y2="8" gradientUnits="userSpaceOnUse">
          <stop offset="0" stopColor="#12B8A6" />
          <stop offset="1" stopColor="#D6FFEF" />
        </linearGradient>
        <radialGradient id={`${id}glow`} cx="32" cy="50" r="30" gradientUnits="userSpaceOnUse">
          <stop offset="0" stopColor="#2DE0C2" stopOpacity="0.34" />
          <stop offset="1" stopColor="#2DE0C2" stopOpacity="0" />
        </radialGradient>
      </defs>
      <rect width="64" height="64" rx="15" fill="#06181B" />
      <rect width="64" height="64" rx="15" fill={`url(#${id}glow)`} />
      <g fill={`url(#${id}leaf)`}>
        <path d="M32 17c6 11 6 24 0 38-6-14-6-27 0-38Z" transform="rotate(40 32 55)" opacity="0.62" />
        <path d="M32 17c6 11 6 24 0 38-6-14-6-27 0-38Z" transform="rotate(-40 32 55)" opacity="0.62" />
        <path d="M32 8c8.2 15.5 8.2 31.5 0 47-8.2-15.5-8.2-31.5 0-47Z" />
      </g>
    </svg>
  );
}
