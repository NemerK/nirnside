"use client";

import type { ReactNode } from "react";
import { AppUpdate } from "./app-update";
import { AtlasShell, type ShellAccount } from "./atlas/shell";

export function ShellSwitcher({
  account,
  hiddenModules,
  children,
}: {
  account: ShellAccount | null;
  hiddenModules?: string[];
  children: ReactNode;
}) {
  return (
    <div className="flex h-full min-h-0 flex-col">
      <AppUpdate />
      <div className="min-h-0 flex-1">
        <AtlasShell account={account} hiddenModules={hiddenModules}>
          {children}
        </AtlasShell>
      </div>
    </div>
  );
}
