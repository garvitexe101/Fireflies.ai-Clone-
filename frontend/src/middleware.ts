import { NextRequest, NextResponse } from "next/server";

const SESSION_COOKIE_NAME = "ff_session";
const AUTH_SECRET =
  process.env.AUTH_SECRET || "fireflies-clone-dev-secret-change-in-prod";

const PROTECTED_PREFIXES = [
  "/home",
  "/onboarding",
  "/meetings",
  "/analytics",
  "/ai-apps",
  "/askfred",
  "/tasks",
  "/status",
  "/integrations",
  "/settings",
  "/team",
  "/topics",
  "/soundbites",
];

interface SessionPayload {
  sub: string;
  email: string;
  name: string;
  role?: string;
  onboarded?: boolean;
  exp: number;
}

function base64UrlToBuffer(b64url: string): ArrayBuffer {
  const base64 = b64url.replace(/-/g, "+").replace(/_/g, "/");
  const padLen = (4 - (base64.length % 4)) % 4;
  const padded = base64 + "=".repeat(padLen);
  const binary = atob(padded);
  const buffer = new ArrayBuffer(binary.length);
  const bytes = new Uint8Array(buffer);
  for (let i = 0; i < binary.length; i++) {
    bytes[i] = binary.charCodeAt(i);
  }
  return buffer;
}

async function verifySessionToken(token: string): Promise<SessionPayload | null> {
  try {
    const parts = token.split(".");
    if (parts.length !== 3) return null;
    const [headerB64, payloadB64, sigB64] = parts;

    const encoder = new TextEncoder();
    const key = await crypto.subtle.importKey(
      "raw",
      encoder.encode(AUTH_SECRET),
      { name: "HMAC", hash: "SHA-256" },
      false,
      ["verify"]
    );

    const valid = await crypto.subtle.verify(
      "HMAC",
      key,
      base64UrlToBuffer(sigB64),
      encoder.encode(`${headerB64}.${payloadB64}`)
    );
    if (!valid) return null;

    const payloadJson = new TextDecoder().decode(base64UrlToBuffer(payloadB64));
    const payload = JSON.parse(payloadJson) as SessionPayload;
    if (!payload.sub || !payload.exp) return null;
    if (payload.exp <= Math.floor(Date.now() / 1000)) return null;
    return payload;
  } catch {
    return null;
  }
}

function buildRedirectUrl(
  request: NextRequest,
  pathname: string,
  searchParamsPatch?: Record<string, string>
): URL {
  const host =
    request.headers.get("x-forwarded-host") ||
    request.headers.get("host") ||
    request.nextUrl.host;
  const proto =
    request.headers.get("x-forwarded-proto") ||
    request.nextUrl.protocol.replace(":", "") ||
    "http";
  const url = new URL(pathname, `${proto}://${host}`);
  if (searchParamsPatch) {
    for (const [k, v] of Object.entries(searchParamsPatch)) {
      url.searchParams.set(k, v);
    }
  }
  return url;
}

export async function middleware(request: NextRequest) {
  const { pathname, search } = request.nextUrl;
  const token = request.cookies.get(SESSION_COOKIE_NAME)?.value;
  const session = token ? await verifySessionToken(token) : null;
  const isAuthenticated = Boolean(session);

  const isProtected = PROTECTED_PREFIXES.some(
    (prefix) => pathname === prefix || pathname.startsWith(`${prefix}/`)
  );

  // 1. Block unauthenticated visitors from protected routes
  if (isProtected && !isAuthenticated) {
    const nextPath = `${pathname}${search}`;
    const loginUrl = buildRedirectUrl(
      request,
      "/login",
      nextPath && nextPath !== "/home" ? { next: nextPath } : undefined
    );
    const response = NextResponse.redirect(loginUrl);
    if (token) response.cookies.delete(SESSION_COOKIE_NAME);
    return response;
  }

  // 2. Enforce post-login onboarding until user finishes role setup
  if (
    isAuthenticated &&
    session &&
    !session.onboarded &&
    isProtected &&
    pathname !== "/onboarding"
  ) {
    const targetPath = `${pathname}${search}`;
    const onbUrl = buildRedirectUrl(
      request,
      "/onboarding",
      targetPath && targetPath !== "/home" ? { next: targetPath } : undefined
    );
    return NextResponse.redirect(onbUrl);
  }

  // 3. Redirect authenticated users away from /login and /signup
  if ((pathname === "/login" || pathname === "/signup") && isAuthenticated && session) {
    const nextParam = request.nextUrl.searchParams.get("next");
    if (!session.onboarded) {
      return NextResponse.redirect(
        buildRedirectUrl(
          request,
          "/onboarding",
          nextParam ? { next: nextParam } : undefined
        )
      );
    }
    if (nextParam && nextParam.startsWith("/") && !nextParam.startsWith("//")) {
      return NextResponse.redirect(buildRedirectUrl(request, nextParam));
    }
    return NextResponse.redirect(buildRedirectUrl(request, "/home"));
  }

  // 4. Logged-in root "/" redirects to /home (or /onboarding) unless previewing landing
  if (pathname === "/" && isAuthenticated && session) {
    const preview = request.nextUrl.searchParams.get("preview");
    if (preview !== "landing") {
      return NextResponse.redirect(
        buildRedirectUrl(request, session.onboarded ? "/home" : "/onboarding")
      );
    }
  }

  return NextResponse.next();
}

export const config = {
  matcher: [
    "/",
    "/login",
    "/signup",
    "/onboarding/:path*",
    "/home/:path*",
    "/meetings/:path*",
    "/analytics/:path*",
    "/ai-apps/:path*",
    "/askfred/:path*",
    "/tasks/:path*",
    "/status/:path*",
    "/integrations/:path*",
    "/settings/:path*",
    "/team/:path*",
    "/topics/:path*",
    "/soundbites/:path*",
  ],
};
