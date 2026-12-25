import { createServerClient } from "@supabase/ssr";
import { NextResponse, type NextRequest } from "next/server";

// Pages that need a signed-in user. Anyone else is sent to /eisodos?next=…
const PRIVATE = ["/garage", "/rantevou", "/eidopoiiseis", "/logariasmos", "/epixeirisi", "/diaxeirisi", "/neos-kodikos", "/ti-neo"];

const AUTH_PAGES = ["/eisodos", "/eggrafi", "/ksexasa-kodiko"];

export async function updateSession(request: NextRequest) {
  let response = NextResponse.next({ request });
  const supabase = createServerClient(
    process.env.NEXT_PUBLIC_SUPABASE_URL!,
    process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY!,
    {
      cookies: {
        getAll: () => request.cookies.getAll(),
        setAll: (list) => {
          list.forEach(({ name, value }) => request.cookies.set(name, value));
          response = NextResponse.next({ request });
          list.forEach(({ name, value, options }) => response.cookies.set(name, value, options));
        },
      },
    },
  );
  const { data: { user } } = await supabase.auth.getUser();
  const path = request.nextUrl.pathname;
  if (!user && PRIVATE.some((p) => path === p || path.startsWith(p + "/"))) {
    const url = request.nextUrl.clone();
    url.pathname = "/eisodos";
    url.search = "?next=" + encodeURIComponent(path);
    return NextResponse.redirect(url);
  }
  // Signed-in users have no use for the landing page or the sign-in and sign-up pages: send them to
  // their home page (/garage forwards businesses and admins to theirs).
  if (user && (path === "/" || AUTH_PAGES.some((p) => path === p || path.startsWith(p + "/")))) {
    const url = request.nextUrl.clone();
    url.pathname = "/garage";
    url.search = "";
    return NextResponse.redirect(url);
  }
  return response;
}
