import type { Settings } from "../types";

/**
 * Built-in OAuth Client ID (Desktop-app PKCE — a public identifier, safe to
 * ship in source). Users can still override it via settings.googleClientId.
 */
export const DEFAULT_GOOGLE_CLIENT_ID =
  "916967455300-g0beegfod3m36ck871eqk7632n8mr8qk.apps.googleusercontent.com";

/** Google requires the Desktop-app "client secret" at the token endpoint
 *  even with PKCE. For installed apps Google documents this value as not
 *  actually confidential. Paste via settings (⚙) or bake it here. */
export const DEFAULT_GOOGLE_CLIENT_SECRET = "";

export const effectiveClientId = (settings: Settings): string =>
  settings.googleClientId.trim() || DEFAULT_GOOGLE_CLIENT_ID;

export const effectiveClientSecret = (settings: Settings): string =>
  settings.googleClientSecret.trim() || DEFAULT_GOOGLE_CLIENT_SECRET;
