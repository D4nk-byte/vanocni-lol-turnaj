import { NextResponse } from "next/server";
import { isCloudSyncConfigured } from "@/lib/cloud-sync";

export const dynamic = "force-dynamic";

export async function GET() {
  return NextResponse.json(
    {
      ok: true,
      cloudSync: isCloudSyncConfigured(),
      timestamp: new Date().toISOString(),
    },
    { status: 200 }
  );
}
