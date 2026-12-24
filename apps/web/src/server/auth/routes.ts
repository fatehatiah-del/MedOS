/**
 * Which paths exist outside the private workspace. Everything else requires a
 * session: the list is an allow-list, so a route added later is private unless
 * it is deliberately named here.
 */

/** The public welcome page, shown to visitors who are not signed in. */
export const WELCOME_PATH = "/";
/** Its screenshots, served from public/welcome. */
export const WELCOME_ASSETS_PREFIX = "/welcome/";
/** The logo and icons (public/brand): shown before sign-in, and used as the favicon. */
export const BRAND_ASSETS_PREFIX = "/brand/";

export const LOGIN_PATH = "/login";
export const SIGNUP_PATH = "/signup";
export const AFTER_SIGN_IN_PATH = "/today";

/** Better Auth serves its endpoints, including the OAuth callback, under this prefix. */
export const AUTH_API_PREFIX = "/api/auth";

/** Session cookies are named `<prefix>.session_token` (with `__Secure-` in front over HTTPS). */
export const AUTH_COOKIE_PREFIX = "medos";

const PUBLIC_PAGES: readonly string[] = [WELCOME_PATH, LOGIN_PATH, SIGNUP_PATH];

/**
 * The offline-app files: the web app manifest, the service worker and the page
 * it shows offline. None holds study content; the browser fetches the manifest
 * without cookies, and the service worker must install before sign-in.
 */
export const OFFLINE_APP_FILES: readonly string[] = [
  "/manifest.webmanifest",
  "/sw.js",
  "/offline.html",
];

/** The calendar feed for Apple/Google Calendar subscriptions: /api/calendar/<32 hex token>[.ics]. The token is the credential. */
export const CALENDAR_FEED_TOKEN = /^[0-9a-f]{32}$/;
const CALENDAR_FEED_PATH = /^\/api\/calendar\/[0-9a-f]{32}(?:\.ics)?$/;

export function isPublicPath(pathname: string): boolean {
  if (PUBLIC_PAGES.includes(pathname)) return true;
  if (OFFLINE_APP_FILES.includes(pathname)) return true;
  if (pathname.startsWith(WELCOME_ASSETS_PREFIX)) return true;
  if (pathname.startsWith(BRAND_ASSETS_PREFIX)) return true;
  if (CALENDAR_FEED_PATH.test(pathname)) return true;
  return pathname === AUTH_API_PREFIX || pathname.startsWith(`${AUTH_API_PREFIX}/`);
}

export function isApiPath(pathname: string): boolean {
  return pathname === "/api" || pathname.startsWith("/api/");
}

/**
 * Where to send someone after signing in. Only same-site paths are accepted;
 * anything else (absolute URLs, protocol-relative URLs, backslash tricks, the
 * auth pages themselves) falls back to the default, so the `next` parameter
 * can never be used to redirect a user to another site.
 */
export function safeRedirectPath(next: string | null | undefined): string {
  if (!next || !next.startsWith("/") || next.startsWith("//") || next.includes("\\")) {
    return AFTER_SIGN_IN_PATH;
  }

  let parsed: URL;
  try {
    parsed = new URL(next, "http://medos.invalid");
  } catch {
    return AFTER_SIGN_IN_PATH;
  }
  if (parsed.origin !== "http://medos.invalid") return AFTER_SIGN_IN_PATH;
  if (isPublicPath(parsed.pathname) || isApiPath(parsed.pathname)) return AFTER_SIGN_IN_PATH;

  // Dot segments are resolved by the parser and can leave a protocol-relative path behind.
  const target = `${parsed.pathname}${parsed.search}`;
  return target.startsWith("//") ? AFTER_SIGN_IN_PATH : target;
}

/** The login URL that returns to `pathname` afterwards. */
export function loginPathFor(pathname: string, search = ""): string {
  const target = safeRedirectPath(`${pathname}${search}`);
  if (target === AFTER_SIGN_IN_PATH || pathname === "/") return LOGIN_PATH;
  return `${LOGIN_PATH}?next=${encodeURIComponent(target)}`;
}
