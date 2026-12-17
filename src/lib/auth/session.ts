export const SESSION_COOKIE_NAME = "monogram_session";
export const SESSION_TTL_SECONDS = 60 * 60 * 24 * 30;

function toHex(bytes: Uint8Array): string {
  return Array.from(bytes, (byte) => byte.toString(16).padStart(2, "0")).join("");
}

export function createSessionToken(): string {
  const bytes = crypto.getRandomValues(new Uint8Array(32));
  let binary = "";
  for (let i = 0; i < bytes.length; i += 1) binary += String.fromCharCode(bytes[i] ?? 0);
  return btoa(binary).replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/g, "");
}

export async function hashSessionToken(token: string): Promise<string> {
  const digest = await crypto.subtle.digest("SHA-256", new TextEncoder().encode(token));
  return toHex(new Uint8Array(digest));
}

export function readSessionToken(request: Request): string | null {
  const header = request.headers.get("cookie");
  if (!header) return null;
  for (const part of header.split(";")) {
    const trimmed = part.trim();
    const separator = trimmed.indexOf("=");
    if (separator < 0) continue;
    if (trimmed.slice(0, separator) !== SESSION_COOKIE_NAME) continue;
    const value = trimmed.slice(separator + 1).trim();
    return value || null;
  }
  return null;
}

function cookieAttributes(secure: boolean): string {
  return `Path=/; HttpOnly; SameSite=Lax${secure ? "; Secure" : ""}`;
}

export function buildSessionCookie(
  token: string,
  options: { secure: boolean; maxAge?: number },
): string {
  const maxAge = options.maxAge ?? SESSION_TTL_SECONDS;
  return `${SESSION_COOKIE_NAME}=${token}; ${cookieAttributes(options.secure)}; Max-Age=${maxAge}`;
}

export function buildClearSessionCookie(options: { secure: boolean }): string {
  return `${SESSION_COOKIE_NAME}=; ${cookieAttributes(options.secure)}; Max-Age=0; Expires=Thu, 01 Jan 1970 00:00:00 GMT`;
}

export function requestIsSecure(request: Request): boolean {
  try {
    return new URL(request.url).protocol === "https:";
  } catch {
    return false;
  }
}
