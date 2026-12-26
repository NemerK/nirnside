import { NextResponse } from "next/server";
import { createRole, listAssignments, listRoles } from "@/lib/db/roles";

export const dynamic = "force-dynamic";
export const runtime = "nodejs";

export async function GET() {
  try {
    return NextResponse.json({ roles: listRoles(), assignments: listAssignments() });
  } catch (err) {
    return NextResponse.json({ error: err instanceof Error ? err.message : "Failed to load roles." }, { status: 500 });
  }
}

export async function POST(req: Request) {
  let body: { name?: string; color?: string; icon?: string | null } = {};
  try {
    body = (await req.json()) as { name?: string; color?: string; icon?: string | null };
  } catch {
    return NextResponse.json({ error: "Invalid JSON." }, { status: 400 });
  }
  try {
    const role = createRole(body.name ?? "", body.color ?? "", body.icon);
    return NextResponse.json({ role, roles: listRoles(), assignments: listAssignments() });
  } catch (err) {
    return NextResponse.json({ error: err instanceof Error ? err.message : "Could not create role." }, { status: 400 });
  }
}
