import { createServerClient } from "@supabase/ssr";
import { NextResponse, type NextRequest } from "next/server";

export async function proxy(request: NextRequest) {
  // ── Permanent Ban on vercel.app Indexing ──
  const rawHost = request.headers.get("host") || "";
  const host = rawHost.split(":")[0].toLowerCase();
  if (host === "vercel.app" || host.endsWith(".vercel.app")) {
    // If search crawler checks robots.txt on vercel.app, forbid all crawling
    if (request.nextUrl.pathname === "/robots.txt") {
      return new NextResponse("User-agent: *\nDisallow: /\n", {
        status: 200,
        headers: {
          "Content-Type": "text/plain",
          "X-Robots-Tag": "noindex, nofollow, noarchive",
        },
      });
    }

    const canonicalUrl = new URL(
      request.nextUrl.pathname + request.nextUrl.search,
      "https://www.untiles.com"
    );
    return NextResponse.redirect(canonicalUrl, {
      status: 308,
      headers: {
        "X-Robots-Tag": "noindex, nofollow, noarchive",
      },
    });
  }

  let supabaseResponse = NextResponse.next({
    request,
  });

  const pathname = request.nextUrl.pathname;
  const needsAuthGuard = pathname.startsWith("/admin") || pathname.startsWith("/profile");
  const hasSupabaseCookie = request.cookies
    .getAll()
    .some((cookie) => cookie.name.startsWith("sb-"));

  // Skip Supabase client creation & auth round-trip on public pages for anonymous visitors and crawlers
  if (!needsAuthGuard && !hasSupabaseCookie) {
    return supabaseResponse;
  }

  const supabaseUrl = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const supabaseAnonKey = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY;

  // If Supabase env vars are not set (e.g., during build), pass through
  if (!supabaseUrl || !supabaseAnonKey) {
    return supabaseResponse;
  }

  const supabase = createServerClient(supabaseUrl, supabaseAnonKey, {
    cookies: {
      getAll() {
        return request.cookies.getAll();
      },
      setAll(cookiesToSet) {
        cookiesToSet.forEach(({ name, value }) =>
          request.cookies.set(name, value)
        );
        supabaseResponse = NextResponse.next({ request });
        cookiesToSet.forEach(({ name, value, options }) =>
          supabaseResponse.cookies.set(name, value, options)
        );
      },
    },
  });

  // Refresh the session (this keeps the JWT alive and prevents stale sessions)
  const {
    data: { user },
  } = await supabase.auth.getUser();

  // ── Admin Route Protection ────────────────────────────
  // Block unauthenticated users from /admin at the edge
  const isAdminRoute = request.nextUrl.pathname.startsWith("/admin");

  if (isAdminRoute) {
    if (!user) {
      const url = request.nextUrl.clone();
      const target = `${request.nextUrl.pathname}${request.nextUrl.search}`;
      url.pathname = "/login";
      url.search = "";
      url.searchParams.set("next", target);
      return NextResponse.redirect(url);
    }

    // Check admin role
    const { data: profile } = await supabase
      .from("profiles")
      .select("role")
      .eq("id", user.id)
      .single();

    if (!profile || profile.role !== "admin") {
      const url = request.nextUrl.clone();
      url.pathname = "/";
      url.search = "";
      return NextResponse.redirect(url);
    }
  }

  // ── Protected Route Redirect ──────────────────────────
  // Redirect unauthenticated users trying to access /profile
  const isProtectedRoute = request.nextUrl.pathname.startsWith("/profile");

  if (isProtectedRoute && !user) {
    const url = request.nextUrl.clone();
    const target = `${request.nextUrl.pathname}${request.nextUrl.search}`;
    url.pathname = "/login";
    url.search = "";
    if (target !== "/profile") {
      url.searchParams.set("next", target);
    }
    return NextResponse.redirect(url);
  }

  return supabaseResponse;
}

export const config = {
  matcher: [
    /*
     * Match all request paths except:
     * - _next/static (static files)
     * - _next/image (image optimization files)
     * - favicon.ico, SEO metadata endpoints, PWA files
     * - images, svg, png, jpg, webp, avif, ico (static assets)
     * - api routes that handle their own auth
     */
    "/((?!_next/static|_next/image|favicon.ico|robots.txt|sitemap.xml|llms.txt|llms-full.txt|manifest.webmanifest|sw.js|offline.html|BingSiteAuth.xml|api/|.*\\.(?:svg|png|jpg|jpeg|gif|webp|ico|avif)$).*)",
  ],
};
