import { NextResponse } from "next/server";

export const dynamic = "force-dynamic";

/**
 * GET /api/health
 * Liveness check for Coolify: answers 200 once the Next.js server is up and serving requests.
 * Deliberately touches no database, so a database hiccup never makes Coolify restart the app.
 */
export function GET() {
  return NextResponse.json(
    { status: "ok", uptime: Math.round(process.uptime()) },
    { headers: { "Cache-Control": "no-store" } }
  );
}
