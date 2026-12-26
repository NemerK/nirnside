"use client";

import { ROLE_ICON_GROUPS, roleIconsIn, suggestedRoleIcon, type RoleIconId } from "@/lib/roles/icons";
import { RoleIcon } from "./role-icon";

/**
 * Every icon a role can carry, grouped by what it suits, drawn in the
 * role's own color. The one a role's name suggests is offered first.
 * Picking the one already worn takes nothing off: "No icon" does that.
 */
export function RoleIconPicker({
  name,
  color,
  value,
  onPick,
  busy = false,
}: {
  name: string;
  color: string;
  value: string | null;
  onPick: (icon: RoleIconId | null) => void;
  busy?: boolean;
}) {
  const suggested = suggestedRoleIcon(name);
  const tile = (id: RoleIconId, label: string, key = id as string) => {
    const on = value === id;
    return (
      <button
        key={key}
        type="button"
        disabled={busy}
        onClick={() => onPick(id)}
        aria-pressed={on}
        aria-label={label}
        title={label}
        className={`flex h-10 w-10 items-center justify-center rounded-lg border transition-colors disabled:opacity-60 ${
          on ? "border-accent/70 bg-accent-soft" : "border-border bg-surface hover:border-border-strong hover:bg-surface-2"
        }`}
        style={{ color }}
      >
        <RoleIcon id={id} size={24} />
      </button>
    );
  };
  return (
    <div className="space-y-2.5">
      <div className="flex flex-wrap items-center gap-2">
        {suggested ? (
          <>
            <span className="text-[11px] text-fg-subtle">Suggested for “{name}”</span>
            {tile(suggested, "Suggested", `suggested-${suggested}`)}
          </>
        ) : null}
        <button
          type="button"
          disabled={busy || value == null}
          onClick={() => onPick(null)}
          className="ml-auto rounded-lg border border-border px-2 py-1 text-xs text-fg-muted hover:border-border-strong hover:text-fg disabled:opacity-50"
        >
          No icon
        </button>
      </div>
      {ROLE_ICON_GROUPS.map((group) => (
        <div key={group}>
          <p className="mb-1 text-[11px] font-medium uppercase tracking-wider text-fg-subtle">{group}</p>
          <div className="flex flex-wrap gap-1.5">{roleIconsIn(group).map((i) => tile(i.id, i.label))}</div>
        </div>
      ))}
    </div>
  );
}
