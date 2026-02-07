import { NextResponse } from "next/server";
import { getBootstrapData } from "@/lib/bootstrap";
import { requireApiUser } from "@/lib/http";

export async function GET() {
  const auth = await requireApiUser();
  if ("error" in auth) return auth.error;

  const data = await getBootstrapData(auth.user.id, auth.user.role.code);

  return NextResponse.json({
    user: {
      id: auth.user.id,
      name: auth.user.name,
      email: auth.user.email,
      role: auth.user.role.code,
      roleLabel: auth.user.role.label,
    },
    permissions: auth.permissions,
    ...data,
  });
}
