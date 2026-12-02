import { NextResponse, type NextRequest } from "next/server";


export function proxy(request: NextRequest) {
  const session = request.cookies.get("nabco_session");
  if (session) {
    return NextResponse.next();
  }

  const loginUrl = new URL("/login", request.url);
  loginUrl.searchParams.set(
    "next",
    `${request.nextUrl.pathname}${request.nextUrl.search}`,
  );
  return NextResponse.redirect(loginUrl);
}


export const config = {
  matcher: [
    "/dashboard/:path*",
    "/search/:path*",
    "/upload/:path*",
    "/inventory/:path*",
    "/admin/:path*",
    "/change-password",
  ],
};
