"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { Plus, Tags, Trash2 } from "lucide-react";
import type { Role } from "@/lib/roles/types";
import { SUGGESTED_ROLES } from "@/lib/roles/types";
import { Modal } from "./modal";
import { RoleBadge, RoleMark } from "./role-badge";
import { RoleIconPicker } from "./role-icon-picker";

export function RoleManagerButton({ roles }: { roles: Role[] }) {
  const [open, setOpen] = useState(false);
  return (
    <>
      <button
        type="button"
        onClick={() => setOpen(true)}
        className="inline-flex items-center gap-1.5 rounded-lg border border-border bg-surface px-3 py-1.5 text-sm font-medium text-fg hover:border-accent/50 hover:bg-surface-2"
      >
        <Tags className="h-4 w-4 text-accent" />
        Manage roles
      </button>
      {open && <RoleManagerModal roles={roles} onClose={() => setOpen(false)} />}
    </>
  );
}

export function RoleManagerModal({ roles, onClose }: { roles: Role[]; onClose: () => void }) {
  const router = useRouter();
  const [name, setName] = useState("");
  const [color, setColor] = useState("#c8a35a");
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  // The role whose icons are open, one at a time.
  const [picking, setPicking] = useState<string | null>(null);

  const existing = new Set(roles.map((r) => r.name.toLowerCase()));
  const suggestions = SUGGESTED_ROLES.filter((s) => !existing.has(s.name.toLowerCase()));

  async function create(nextName: string, nextColor: string, nextIcon: string | null = null) {
    if (busy) return;
    setBusy(true);
    setError(null);
    try {
      const res = await fetch("/api/roles", {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ name: nextName, color: nextColor, icon: nextIcon }),
      });
      const data = (await res.json()) as { error?: string };
      if (!res.ok) {
        setError(data.error ?? "Could not create role.");
        return;
      }
      setName("");
      router.refresh();
    } finally {
      setBusy(false);
    }
  }

  async function remove(id: string) {
    if (busy) return;
    setBusy(true);
    setError(null);
    try {
      const res = await fetch(`/api/roles/${encodeURIComponent(id)}`, { method: "DELETE" });
      const data = (await res.json()) as { error?: string };
      if (!res.ok) setError(data.error ?? "Could not delete role.");
      else router.refresh();
    } finally {
      setBusy(false);
    }
  }

  async function setIcon(id: string, icon: string | null) {
    if (busy) return;
    setBusy(true);
    setError(null);
    try {
      const res = await fetch(`/api/roles/${encodeURIComponent(id)}`, {
        method: "PATCH",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ icon }),
      });
      const data = (await res.json()) as { error?: string };
      if (!res.ok) setError(data.error ?? "Could not change the icon.");
      else router.refresh();
    } finally {
      setBusy(false);
    }
  }

  async function recolor(id: string, next: string) {
    await fetch(`/api/roles/${encodeURIComponent(id)}`, {
      method: "PATCH",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({ color: next }),
    });
    router.refresh();
  }

  return (
    <Modal title="Roles" onClose={onClose} maxWidthClass="max-w-xl">
      <p className="mb-4 text-sm text-fg-muted">
        Tank, Healer and Damage Dealer are Nirnside&apos;s own and always here; the rest are your labels. Everything is
        stored only on this machine. Give each a color and an icon, then assign one or more on any character. Snapshot
        imports do not wipe them.
      </p>
      {roles.length > 0 ? (
        <ul className="mb-4 space-y-2">
          {roles.map((r) => (
            <li key={r.id} className="rounded-lg border border-border bg-surface">
              <div className="flex items-center justify-between gap-2 px-3 py-2">
              <div className="flex min-w-0 items-center gap-2">
                <label className="relative h-5 w-5 shrink-0 overflow-hidden rounded-full border border-border" title="Change color">
                  <span className="absolute inset-0" style={{ background: r.color }} />
                  <input
                    type="color"
                    value={r.color}
                    onChange={(e) => recolor(r.id, e.target.value)}
                    className="absolute inset-0 cursor-pointer opacity-0"
                    aria-label={`Color for ${r.name}`}
                  />
                </label>
                <button aria-pressed={picking === r.id}
                  type="button"
                  onClick={() => setPicking(picking === r.id ? null : r.id)}
                  aria-expanded={picking === r.id}
                  aria-label={`Icon for ${r.name}`}
                  title={r.icon ? "Change icon" : "Choose an icon"}
                  className={`flex h-7 w-7 shrink-0 items-center justify-center rounded-md border ${
                    picking === r.id ? "border-accent/70 bg-accent-soft" : r.icon ? "border-border hover:border-border-strong" : "border-dashed border-border-strong hover:border-accent/60"
                  }`}
                >
                  {r.icon ? <RoleMark role={r} size={18} /> : <Plus className="h-3.5 w-3.5 text-fg-subtle" />}
                </button>
                <RoleBadge role={r} />
                {r.icon ? null : (
                  <button type="button" onClick={() => setPicking(r.id)} className="text-xs text-fg-subtle hover:text-fg">
                    Choose an icon
                  </button>
                )}
              </div>
              {r.official ? (
                <span className="shrink-0 text-xs text-fg-subtle" title="One of Nirnside's own roles: it cannot be deleted or renamed. Its colour and icon are yours.">
                  Nirnside&apos;s own
                </span>
              ) : (
                <button
                  type="button"
                  onClick={() => remove(r.id)}
                  className="rounded p-1 text-fg-subtle hover:text-danger"
                  aria-label={`Delete ${r.name}`}
                >
                  <Trash2 className="h-4 w-4" />
                </button>
              )}
              </div>
              {picking === r.id ? (
                <div className="border-t border-border px-3 py-3">
                  <RoleIconPicker name={r.name} color={r.color} value={r.icon} busy={busy} onPick={(icon) => setIcon(r.id, icon)} />
                </div>
              ) : null}
            </li>
          ))}
        </ul>
      ) : (
        <p className="mb-4 rounded-lg border border-dashed border-border px-3 py-4 text-sm text-fg-muted">
          No roles yet. Create one below, or pick a suggestion.
        </p>
      )}
      <form
        className="flex flex-wrap items-end gap-2"
        onSubmit={(e) => {
          e.preventDefault();
          create(name, color);
        }}
      >
        <label className="min-w-[10rem] flex-1 text-xs text-fg-subtle">
          Name
          <input
            value={name}
            onChange={(e) => setName(e.target.value)}
            placeholder="Role name"
            maxLength={32}
            className="mt-1 w-full rounded-lg border border-border bg-surface px-2.5 py-1.5 text-sm text-fg placeholder:text-fg-subtle focus:border-accent focus:outline-none"
          />
        </label>
        <label className="text-xs text-fg-subtle">
          Color
          <input
            type="color"
            value={color}
            onChange={(e) => setColor(e.target.value)}
            className="mt-1 block h-9 w-10 cursor-pointer rounded border border-border bg-surface"
          />
        </label>
        <button
          type="submit"
          disabled={busy || !name.trim()}
          className="inline-flex items-center gap-1 rounded-lg border border-accent/40 bg-accent-soft px-2.5 py-1.5 text-sm font-medium text-accent hover:bg-accent hover:text-accent-fg disabled:opacity-50"
        >
          <Plus className="h-4 w-4" /> Create
        </button>
      </form>
      {suggestions.length > 0 && (
        <div className="mt-3 flex flex-wrap gap-2">
          {suggestions.map((s) => (
            <button
              key={s.name}
              type="button"
              disabled={busy}
              onClick={() => create(s.name, s.color, s.icon)}
              className="inline-flex items-center gap-1.5 rounded-lg border border-border px-2 py-1.5 text-xs text-fg-muted hover:text-fg"
            >
              <RoleMark role={s} /> + {s.name}
            </button>
          ))}
        </div>
      )}
      {error && <p className="mt-3 text-sm text-danger">{error}</p>}
    </Modal>
  );
}
