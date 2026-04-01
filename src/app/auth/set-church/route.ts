import { NextRequest, NextResponse } from "next/server";

/**
 * Sets the praiseist-church-id cookie and redirects to the dashboard.
 * Used when a user has a church membership but no cookie set yet.
 */
export async function GET(request: NextRequest) {
  const churchId = request.nextUrl.searchParams.get("churchId");

  if (!churchId) {
    return NextResponse.redirect(new URL("/onboarding", request.url));
  }

  const response = NextResponse.redirect(new URL("/dashboard", request.url));
  response.cookies.set("praiseist-church-id", churchId, {
    path: "/",
    maxAge: 60 * 60 * 24 * 365, // 1 year
    httpOnly: false,
    sameSite: "lax",
  });

  return response;
}
