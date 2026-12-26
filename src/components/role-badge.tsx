import type { Role } from "@/lib/roles/types";
import { roleIcon } from "@/lib/roles/icons";
import { RoleIcon } from "./role-icon";

/** A role's own mark: the icon the player gave it, in the role's color, or its color dot. */
export function RoleMark({ role, size = 14, title }: { role: Pick<Role, "color" | "icon" | "name">; size?: number; title?: boolean }) {
  if (roleIcon(role.icon)) {
    return (
      <span className="inline-flex shrink-0" style={{ color: role.color }}>
        <RoleIcon id={role.icon} size={size} title={title ? role.name : undefined} />
      </span>
    );
  }
  const dot = Math.max(8, Math.round(size * 0.57));
  return (
    <span
      className="inline-block shrink-0 rounded-full"
      style={{ background: role.color, width: dot, height: dot }}
      role={title ? "img" : undefined}
      aria-label={title ? role.name : undefined}
      title={title ? role.name : undefined}
      aria-hidden={title ? undefined : true}
    />
  );
}

export function RoleBadge({ role, className = "" }: { role: Role; className?: string }) {
  return (
    <span
      className={`inline-flex items-center gap-1.5 rounded-md border px-1.5 py-0.5 text-xs font-medium ${className}`}
      style={{
        color: role.color,
        borderColor: `${role.color}66`,
        background: `${role.color}22`,
      }}
    >
      <RoleMark role={role} />
      {role.name}
    </span>
  );
}

/**
 * A character's roles as marks alone, for a roster where there is no room
 * for names: each icon (or dot) in its role's color, named on hover and to
 * a screen reader. Nothing for a character with no role.
 */
export function RoleMarks({ roles, size = 14, className = "" }: { roles: Pick<Role, "id" | "color" | "icon" | "name">[]; size?: number; className?: string }) {
  if (roles.length === 0) return null;
  return (
    <span className={`inline-flex items-center gap-1 ${className}`}>
      {roles.map((r) => (
        <RoleMark key={r.id} role={r} size={size} title />
      ))}
    </span>
  );
}
