import { createServerClient } from "@supabase/ssr";
import { NextResponse, type NextRequest } from "next/server";
import { isPracticeEligibleStatus } from "@/lib/eligibility/age";
import { ELIGIBILITY_COOKIE } from "@/lib/eligibility/cookie";

function isSafeNextPath(path: string | null): path is string {
  return Boolean(path && path.startsWith("/") && !path.startsWith("//"));
}

export async function updateSession(request: NextRequest) {
  let supabaseResponse = NextResponse.next({
    request,
  });

  const supabase = createServerClient(
    process.env.NEXT_PUBLIC_SUPABASE_URL!,
    process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY!,
    {
      cookies: {
        getAll() {
          return request.cookies.getAll();
        },
        setAll(cookiesToSet, headers) {
          cookiesToSet.forEach(({ name, value }) =>
            request.cookies.set(name, value),
          );
          supabaseResponse = NextResponse.next({
            request,
          });
          cookiesToSet.forEach(({ name, value, options }) =>
            supabaseResponse.cookies.set(name, value, options),
          );
          Object.entries(headers).forEach(([key, value]) =>
            supabaseResponse.headers.set(key, value),
          );
        },
      },
    },
  );

  // Refresh the auth token. Do not insert logic between createServerClient
  // and getClaims — it can cause intermittent logouts.
  const { data } = await supabase.auth.getClaims();
  const claims = data?.claims as
    | { sub?: string; is_anonymous?: boolean }
    | undefined;
  const userId = claims?.sub;
  const isAuthenticated = Boolean(userId);
  const isAnonymous = Boolean(claims?.is_anonymous);

  const path = request.nextUrl.pathname;
  // Full signature checks happen on the destination page. Proxy only
  // requires that an eligibility cookie is present before guest/signup.
  const cookieEligible = Boolean(
    request.cookies.get(ELIGIBILITY_COOKIE)?.value,
  );

  const protectedPrefixes = [
    "/home",
    "/settings",
    "/speak",
    "/session",
    "/prompt",
    "/topics",
    "/my-voice",
    "/express",
    "/stand",
    "/connect",
    "/explore",
    "/practice",
    "/journey",
    "/orbits",
    "/onboarding",
    "/store",
    "/decorate",
    "/professional/home",
    "/professional/connections",
    "/professional/recommend",
  ];
  const isProtected = protectedPrefixes.some(
    (prefix) => path === prefix || path.startsWith(`${prefix}/`),
  );

  const eligibilityExempt =
    path.startsWith("/eligibility") ||
    path.startsWith("/auth/") ||
    path === "/privacy" ||
    path === "/terms" ||
    path === "/login" ||
    path === "/signup" ||
    path === "/login/professional" ||
    path === "/signup/professional" ||
    path === "/forgot-password" ||
    path === "/settings" ||
    path.startsWith("/admin");

  // Anonymous guests only use /try (+ auth pages). Keep product surfaces closed.
  if (isAnonymous && isProtected) {
    const url = request.nextUrl.clone();
    url.pathname = "/try";
    url.search = "";
    return NextResponse.redirect(url);
  }

  if (!isAuthenticated && isProtected) {
    const url = request.nextUrl.clone();
    url.pathname = path.startsWith("/professional")
      ? "/login/professional"
      : "/login";
    url.searchParams.set("next", path);
    return NextResponse.redirect(url);
  }

  // Guest practice requires eligibility before anonymous auth or recording.
  if (path === "/try" || path.startsWith("/try/")) {
    if (isAuthenticated && !isAnonymous) {
      const url = request.nextUrl.clone();
      url.pathname = "/home";
      url.search = "";
      return NextResponse.redirect(url);
    }
    if (!isAuthenticated && !cookieEligible) {
      const url = request.nextUrl.clone();
      url.pathname = "/eligibility";
      url.searchParams.set("next", "/try");
      return NextResponse.redirect(url);
    }
  }

  if (
    !isAuthenticated &&
    (path === "/signup" || path === "/signup/professional") &&
    !cookieEligible &&
    path !== "/signup/professional"
  ) {
    const url = request.nextUrl.clone();
    url.pathname = "/eligibility";
    url.searchParams.set("next", path);
    return NextResponse.redirect(url);
  }

  if (path === "/signup/professional" && !isAuthenticated && !cookieEligible) {
    const url = request.nextUrl.clone();
    url.pathname = "/eligibility";
    url.searchParams.set("next", "/signup/professional");
    return NextResponse.redirect(url);
  }

  // Keep /forgot-password reachable while signed in (email reset / shared device).
  // Settings uses in-app change-password for the common case.
  // Anonymous guests may open signup/login to convert — do not bounce them to /home.
  const authPages = [
    "/login",
    "/signup",
    "/login/professional",
    "/signup/professional",
  ];
  if (isAuthenticated && !isAnonymous && authPages.includes(path)) {
    const next = request.nextUrl.searchParams.get("next");
    const url = request.nextUrl.clone();
    url.pathname = isSafeNextPath(next) ? next : "/home";
    url.search = "";
    return NextResponse.redirect(url);
  }

  // Old age-verification URLs now use the eligibility flow.
  if (path.startsWith("/age-verification")) {
    const url = request.nextUrl.clone();
    url.pathname = "/eligibility";
    url.search = "";
    return NextResponse.redirect(url);
  }

  if (isAuthenticated && userId && !eligibilityExempt) {
    const { data: profile } = await supabase
      .from("profiles")
      .select("username_normalized, eligibility_status, age_band")
      .eq("id", userId)
      .maybeSingle();

    const status = profile?.eligibility_status ?? "unverified";
    const practiceEligible = isPracticeEligibleStatus(status);

    if (!practiceEligible && (isProtected || path.startsWith("/try"))) {
      const url = request.nextUrl.clone();
      url.pathname = "/eligibility";
      url.search = "";
      return NextResponse.redirect(url);
    }

    if (
      path.startsWith("/professional") &&
      path !== "/professional" &&
      profile?.age_band !== "18_plus"
    ) {
      const url = request.nextUrl.clone();
      url.pathname = "/eligibility";
      url.search = "";
      return NextResponse.redirect(url);
    }

    // One-time username setup for registered users only (not anonymous guests).
    if (!isAnonymous && isProtected && profile) {
      const usernameExempt =
        path === "/onboarding/username" || path.startsWith("/auth/");
      let mustChooseUsername = !profile.username_normalized;

      if (mustChooseUsername) {
        const {
          data: { user },
        } = await supabase.auth.getUser();
        const pending =
          typeof user?.user_metadata?.halo_username === "string"
            ? user.user_metadata.halo_username
            : "";
        if (pending) {
          const { data: claimData } = await supabase.rpc("claim_username", {
            raw_username: pending,
          });
          const claim = claimData as
            | { ok?: boolean; error?: string }
            | null;
          if (claim?.ok || claim?.error === "already_set") {
            mustChooseUsername = false;
          }
        }
      }

      if (mustChooseUsername && !usernameExempt) {
        const url = request.nextUrl.clone();
        url.pathname = "/onboarding/username";
        url.search = "";
        return NextResponse.redirect(url);
      }

      if (!mustChooseUsername && path === "/onboarding/username") {
        const url = request.nextUrl.clone();
        url.pathname = "/home";
        url.search = "";
        return NextResponse.redirect(url);
      }
    }
  }

  return supabaseResponse;
}
