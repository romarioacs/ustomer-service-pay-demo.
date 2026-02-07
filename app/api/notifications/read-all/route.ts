import { NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { requireApiUser } from "@/lib/http";

export async function POST() {
  const auth = await requireApiUser();
  if ("error" in auth) return auth.error;

  await prisma.notification.updateMany({
    where: {
      userId: auth.user.id,
      readAt: null,
    },
    data: {
      readAt: new Date(),
    },
  });

  return NextResponse.json({ ok: true });
}
