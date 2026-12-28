import { NextResponse, type NextRequest } from "next/server";

const ALLOWED_PATHS = new Set(["/maintenance", "/privacy", "/terms"]);

export function isMaintenanceMode(): boolean {
  const value = process.env.HALO_MAINTENANCE_MODE?.trim().toLowerCase() ?? "";
  return value === "1" || value === "true" || value === "yes";
}

export function maintenanceResponse(
  request: NextRequest,
): NextResponse | null {
  const path = request.nextUrl.pathname;
  const method = request.method.toUpperCase();

  if (!isMaintenanceMode()) {
    if (path === "/maintenance") {
      const url = request.nextUrl.clone();
      url.pathname = "/";
      url.search = "";
      return NextResponse.redirect(url);
    }
    return null;
  }

  if (path.startsWith("/api/") || (method !== "GET" && method !== "HEAD")) {
    return NextResponse.json(
      { ok: false, error: "maintenance" },
      { status: 503, headers: { "Retry-After": "600" } },
    );
  }

  if (ALLOWED_PATHS.has(path)) return NextResponse.next();

  const url = request.nextUrl.clone();
  url.pathname = "/maintenance";
  url.search = "";
  return NextResponse.redirect(url);
}
