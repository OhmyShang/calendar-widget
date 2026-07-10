/**
 * OAuth2 PKCE desktop flow for Google.
 *
 * The client id comes from the user's own Google Cloud project (see
 * GOOGLE_SETUP.md). Desktop-app PKCE flows keep no client secret; the refresh
 * token is stored in the OS keychain via the Rust `secrets` commands.
 */
import { httpFetch, logLine, oauthAuthorize, secretDelete, secretGet, secretSet } from "../lib/tauri";

const SCOPES = [
  "https://www.googleapis.com/auth/calendar.events",
  // read-only calendar list + events of subscribed calendars (holidays, …)
  "https://www.googleapis.com/auth/calendar.readonly",
  "https://www.googleapis.com/auth/tasks",
  "https://www.googleapis.com/auth/userinfo.email",
].join(" ");

const TOKEN_URL = "https://oauth2.googleapis.com/token";
const REFRESH_KEY = "google-refresh-token";

let accessToken: string | null = null;
let accessExpiry = 0;
let cachedClientId = "";
let cachedClientSecret = "";

function b64url(bytes: Uint8Array): string {
  return btoa(String.fromCharCode(...bytes))
    .replace(/\+/g, "-")
    .replace(/\//g, "_")
    .replace(/=+$/, "");
}

async function sha256(input: string): Promise<Uint8Array> {
  const data = new TextEncoder().encode(input);
  return new Uint8Array(await crypto.subtle.digest("SHA-256", data));
}

export async function isConnected(): Promise<boolean> {
  return (await secretGet(REFRESH_KEY)) != null;
}

export async function disconnect(): Promise<void> {
  accessToken = null;
  accessExpiry = 0;
  await secretDelete(REFRESH_KEY);
}

/** Runs the interactive consent flow. Resolves to the account email. */
export async function connect(clientId: string, clientSecret: string): Promise<string> {
  if (!clientSecret) {
    throw new Error(
      "Missing Google client secret — open ⚙ settings and paste it " +
        "(Google requires it for Desktop-app OAuth even with PKCE)"
    );
  }
  cachedClientId = clientId;
  cachedClientSecret = clientSecret;
  const verifier = b64url(crypto.getRandomValues(new Uint8Array(48)));
  const challenge = b64url(await sha256(verifier));
  const state = b64url(crypto.getRandomValues(new Uint8Array(16)));

  const authUrl =
    "https://accounts.google.com/o/oauth2/v2/auth" +
    `?client_id=${encodeURIComponent(clientId)}` +
    "&response_type=code" +
    `&scope=${encodeURIComponent(SCOPES)}` +
    `&code_challenge=${challenge}` +
    "&code_challenge_method=S256" +
    `&state=${state}` +
    "&access_type=offline" +
    "&prompt=consent";

  logLine("oauth: waiting for browser consent…");
  const res = await oauthAuthorize(authUrl);
  if (res.state !== state) throw new Error("OAuth state mismatch");
  logLine("oauth: got code, exchanging for tokens");

  const body = new URLSearchParams({
    client_id: clientId,
    client_secret: clientSecret,
    code: res.code,
    code_verifier: verifier,
    grant_type: "authorization_code",
    redirect_uri: res.redirect_uri,
  });
  const r = await httpFetch(TOKEN_URL, {
    method: "POST",
    headers: { "Content-Type": "application/x-www-form-urlencoded" },
    body: body.toString(),
  });
  if (!r.ok) {
    const detail = await r.text();
    logLine(`oauth: token exchange failed ${r.status}: ${detail}`);
    throw new Error(`token exchange failed: ${r.status} ${detail}`);
  }
  const tok = await r.json();
  if (!tok.refresh_token) throw new Error("Google returned no refresh token");
  await secretSet(REFRESH_KEY, tok.refresh_token);
  accessToken = tok.access_token;
  accessExpiry = Date.now() + (tok.expires_in - 60) * 1000;
  logLine("oauth: tokens stored, connected");

  // Fetch the account email for the settings UI — cosmetic, never fatal.
  try {
    const ui = await httpFetch("https://www.googleapis.com/oauth2/v2/userinfo", {
      headers: { Authorization: `Bearer ${accessToken}` },
    });
    const info = ui.ok ? await ui.json() : {};
    return info.email ?? "connected";
  } catch (e) {
    logLine(`oauth: userinfo fetch failed (non-fatal): ${e}`);
    return "connected";
  }
}

/** Returns a valid access token, refreshing if needed. Throws if signed out. */
export async function getAccessToken(
  clientId?: string,
  clientSecret?: string
): Promise<string> {
  if (clientId) cachedClientId = clientId;
  if (clientSecret) cachedClientSecret = clientSecret;
  if (accessToken && Date.now() < accessExpiry) return accessToken;
  const refresh = await secretGet(REFRESH_KEY);
  if (!refresh) throw new Error("not connected");
  if (!cachedClientId) throw new Error("missing client id");
  const body = new URLSearchParams({
    client_id: cachedClientId,
    client_secret: cachedClientSecret,
    refresh_token: refresh,
    grant_type: "refresh_token",
  });
  const r = await httpFetch(TOKEN_URL, {
    method: "POST",
    headers: { "Content-Type": "application/x-www-form-urlencoded" },
    body: body.toString(),
  });
  if (!r.ok) {
    if (r.status === 400 || r.status === 401) {
      // refresh token revoked — force re-connect
      await disconnect();
    }
    throw new Error(`token refresh failed: ${r.status}`);
  }
  const tok = await r.json();
  accessToken = tok.access_token;
  accessExpiry = Date.now() + (tok.expires_in - 60) * 1000;
  return accessToken!;
}
