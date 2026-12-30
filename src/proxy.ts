import { NextRequest, NextResponse } from "next/server";
import { maintenanceResponse } from "@/lib/maintenance";
import {
  buildContentSecurityPolicy,
  createCspNonce,
} from "@/lib/security/csp";
import { updateSession } from "@/lib/supabase/proxy";

function withCsp(request: NextRequest): { request: NextRequest; csp: string } {
  const nonce = createCspNonce();
  const csp = buildContentSecurityPolicy(nonce);
  const requestHeaders = new Headers(request.headers);
  requestHeaders.set("x-nonce", nonce);
  requestHeaders.set("Content-Security-Policy", csp);
  return {
    request: new NextRequest(request, { headers: requestHeaders }),
    csp,
  };
}

function applyCsp(response: NextResponse, csp: string): NextResponse {
  response.headers.set("Content-Security-Policy", csp);
  return response;
}

export async function proxy(request: NextRequest) {
  const secured = withCsp(request);
  const blocked = maintenanceResponse(secured.request);
  if (blocked) return applyCsp(blocked, secured.csp);
  // The impact dashboard has its own access key and ignores Halo logins.
  const { pathname } = request.nextUrl;
  const response =
    pathname === "/impact" || pathname === "/api/impact" || pathname === "/api/visit"
      ? NextResponse.next({ request: secured.request })
      : await updateSession(secured.request);
  return applyCsp(response, secured.csp);
}

export const config = {
  matcher: [
    /*
     * Match all request paths except for the ones starting with:
     * - _next/static (static files)
     * - _next/image (image optimization files)
     * - favicon.ico (favicon file)
     * - image assets
     */
    "/((?!_next/static|_next/image|favicon.ico|.*\\.(?:svg|png|jpg|jpeg|gif|webp)$).*)",
  ],
};
