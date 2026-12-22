import { NextResponse, type NextRequest } from "next/server";
import { handleBff } from "@/lib/server/bff";
import { clearedCookie, currentSession } from "@/lib/server/session";

export const dynamic = "force-dynamic";
type Ctx = { params: Promise<{ path: string[] }> };

async function run(req: NextRequest, ctx: Ctx) {
  const { path } = await ctx.params;
  const result = await handleBff(req, path, await currentSession());
  const res = result.status === 204 || result.body === null
    ? new NextResponse(null, { status: result.status })
    : NextResponse.json(result.body, { status: result.status });
  res.headers.set("Cache-Control", "no-store");
  if (result.clearSession) res.cookies.set(...clearedCookie());
  return res;
}
export const GET = run;
export const POST = run;
export const PUT = run;
export const DELETE = run;
