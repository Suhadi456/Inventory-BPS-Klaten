import { NextResponse } from "next/server";
import { requireAdminSession } from "@/lib/auth";

export async function GET() {
  const session = await requireAdminSession();
  if (!session.ok || !session.profile) {
    return NextResponse.json(
      { authenticated: false, mode: session.mode, profile: null },
      { status: 200 }
    );
  }

  return NextResponse.json({
    authenticated: true,
    mode: session.mode,
    profile: session.profile,
  });
}
