import { NextResponse, type NextRequest } from "next/server";
import { updateSession } from "@/lib/supabase/middleware";

export async function middleware(request: NextRequest) {
  try {
    return await updateSession(request);
  } catch (e) {
    // Never take the whole site down because the session check failed: let the page load,
    // and private pages still check the user themselves (requireRole).
    console.error("middleware: session check failed", e);
    return NextResponse.next({ request });
  }
}

export const config = {
  matcher: ["/((?!_next/static|_next/image|prototype|icon.png|logo-mark.png|robots.txt|sitemap.xml|llms.txt).*)"],
};
