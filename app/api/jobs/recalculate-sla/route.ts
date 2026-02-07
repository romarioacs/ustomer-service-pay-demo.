import { NextResponse } from "next/server";
import { denyIfNoPermission, requireApiUser } from "@/lib/http";
import { runSlaJob } from "@/lib/service";

export async function POST() {
  const auth = await requireApiUser();
  if ("error" in auth) return auth.error;

  const denied = denyIfNoPermission(auth.permissions, "case.view");
  if (denied) return denied;

  const result = await runSlaJob(auth.user.id);
  return NextResponse.json({ ok: true, ...result });
}
