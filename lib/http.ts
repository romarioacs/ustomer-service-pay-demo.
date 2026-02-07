import { NextResponse } from "next/server";
import { getCurrentUser, getPermissionCodes } from "@/lib/auth";

export async function requireApiUser() {
  const user = await getCurrentUser();
  if (!user) {
    return { error: NextResponse.json({ error: "Unauthorized" }, { status: 401 }) };
  }
  return { user, permissions: getPermissionCodes(user) };
}

export function denyIfNoPermission(permissions: string[], permission: string) {
  if (!permissions.includes(permission)) {
    return NextResponse.json({ error: `Forbidden: missing ${permission}` }, { status: 403 });
  }
  return null;
}
