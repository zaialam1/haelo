import { NextResponse, type NextRequest } from "next/server";

const ALLOWED_PATHS = new Set(["/maintenance", "/privacy", "/terms"]);

export function isMaintenanceMode(): boolean {
  const value = process.env.HALO_MAINTENANCE_MODE?.trim().toLowerCase() ?? "";
  return value === "1" || value === "true" || value === "yes";
}

function isAllowedDuringMaintenance(path: string): boolean {
  return ALLOWED_PATHS.has(path);
}

export function maintenanceResponse(
  request: NextRequest,
): NextResponse | null {
  const path = request.nextUrl.pathname;
  const method = request.method.toUpperCase();
  const maintenanceOn = isMaintenanceMode();

  if (!maintenanceOn) {
    if (path === "/maintenance") {
      const url = request.nextUrl.clone();
      url.pathname = "/";
      url.search = "";
      return NextResponse.redirect(url);
    }
    return null;
  }

  if (path.startsWith("/api/")) {
    return NextResponse.json(
      { ok: false, error: "maintenance" },
      { status: 503, headers: { "Retry-After": "600" } },
    );
  }

  if (method !== "GET" && method !== "HEAD") {
    return NextResponse.json(
      { ok: false, error: "maintenance" },
      { status: 503, headers: { "Retry-After": "600" } },
    );
  }

  if (isAllowedDuringMaintenance(path)) {
    return NextResponse.next();
  }

  const url = request.nextUrl.clone();
  url.pathname = "/maintenance";
  url.search = "";
  return NextResponse.redirect(url);
}
