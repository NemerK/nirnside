import { useId } from "react";

/**
 * The Nirnside mark: a standing stone with a constellation alight on its
 * face, under a night sky (owner's pick, December 2026). Drawn for
 * Nirnside; the same shapes are in `src/app/icon.svg` (which every icon
 * file is made from) and in the launcher's window.
 *
 * `small` is the drawing for about 40 pixels and under, the same as
 * `scripts/icon-small.svg`: the stone and its light, with what is too fine
 * for that size left out and the rest drawn heavier.
 *
 * It uses gradients, so each one drawn takes ids of its own and several
 * can stand on one page.
 */
export function NirnsideMark({ className = "", small = false }: { className?: string; small?: boolean }) {
  const id = `nirn${useId().replace(/[^a-zA-Z0-9]/g, "")}`;
  if (small) {
    return (
      <svg viewBox="0 0 64 64" className={className} aria-hidden="true">
        <defs>
          <radialGradient id={`${id}night`} cx="32" cy="26" r="44" gradientUnits="userSpaceOnUse">
            <stop offset="0" stopColor="#1B2A5C" />
            <stop offset="1" stopColor="#0A0F22" />
          </radialGradient>
          <linearGradient id={`${id}stone`} x1="32" y1="7" x2="32" y2="57" gradientUnits="userSpaceOnUse">
            <stop offset="0" stopColor="#5670C4" />
            <stop offset="1" stopColor="#24336C" />
          </linearGradient>
        </defs>
        <rect width="64" height="64" rx="14" fill={`url(#${id}night)`} />
        <path d="M15 57 18 22 26 7 41 9.5 47 23 48.5 57Z" fill={`url(#${id}stone)`} stroke="#A9D6FF" strokeOpacity="0.75" strokeWidth="3" strokeLinejoin="round" />
        <path d="M34 49 37 37" fill="none" stroke="#74E0B4" strokeWidth="4" strokeLinecap="round" />
        <circle cx="34" cy="49" r="4.6" fill="#74E0B4" />
        <path d="M37.5 11.5C40 21.5 40 21.5 50 24 40 26.5 40 26.5 37.5 36.5 35 26.5 35 26.5 25 24 35 21.5 35 21.5 37.5 11.5Z" fill="#F2F8FF" />
      </svg>
    );
  }
  return (
    <svg viewBox="0 0 64 64" className={className} aria-hidden="true">
      <defs>
        <radialGradient id={`${id}night`} cx="32" cy="26" r="44" gradientUnits="userSpaceOnUse">
          <stop offset="0" stopColor="#1B2A5C" />
          <stop offset="1" stopColor="#0A0F22" />
        </radialGradient>
        <radialGradient id={`${id}aura`} cx="33" cy="21" r="28" gradientUnits="userSpaceOnUse">
          <stop offset="0" stopColor="#74E0B4" stopOpacity="0.46" />
          <stop offset="1" stopColor="#74E0B4" stopOpacity="0" />
        </radialGradient>
        <linearGradient id={`${id}stone`} x1="32" y1="9" x2="32" y2="55" gradientUnits="userSpaceOnUse">
          <stop offset="0" stopColor="#3F56A0" />
          <stop offset="1" stopColor="#172149" />
        </linearGradient>
      </defs>
      <rect width="64" height="64" rx="15" fill={`url(#${id}night)`} />
      <rect x="0.75" y="0.75" width="62.5" height="62.5" rx="14.25" fill="none" stroke="#A9D6FF" strokeOpacity="0.16" strokeWidth="1.5" />
      <circle cx="33" cy="21" r="28" fill={`url(#${id}aura)`} />
      <g fill="#A9D6FF">
        <circle cx="11" cy="15" r="1.6" />
        <circle cx="53" cy="19" r="1.9" />
        <circle cx="51.5" cy="38" r="1.3" opacity="0.7" />
        <circle cx="10.5" cy="37" r="1.1" opacity="0.6" />
      </g>
      <path d="M19 55 21.5 23 28 9.5 39.5 11.5 44 24 45 55Z" fill={`url(#${id}stone)`} />
      <path d="M19 55 21.5 23 28 9.5 31 24 29.5 55Z" fill="#D9ECFF" fillOpacity="0.13" />
      <path d="M28 9.5 39.5 11.5 44 24H31Z" fill="#0A0F22" fillOpacity="0.16" />
      <path d="M19 55 21.5 23 28 9.5 39.5 11.5 44 24 45 55" fill="none" stroke="#A9D6FF" strokeOpacity="0.62" strokeWidth="1.6" strokeLinejoin="round" strokeLinecap="round" />
      <path d="M36 48 40 39 35.5 32 38.5 21" fill="none" stroke="#74E0B4" strokeOpacity="0.85" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" />
      <circle cx="36" cy="48" r="2.3" fill="#74E0B4" />
      <circle cx="40" cy="39" r="2.3" fill="#F2F8FF" />
      <circle cx="35.5" cy="32" r="2.3" fill="#74E0B4" />
      <path d="M38.5 14.8C39.74 19.76 39.74 19.76 44.7 21 39.74 22.24 39.74 22.24 38.5 27.2 37.26 22.24 37.26 22.24 32.3 21 37.26 19.76 37.26 19.76 38.5 14.8Z" fill="#F2F8FF" />
      <path d="M11 55H53" fill="none" stroke="#A9D6FF" strokeOpacity="0.42" strokeWidth="1.6" strokeLinecap="round" />
    </svg>
  );
}
