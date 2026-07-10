# Connecting Google Calendar

**Normal use:** just click **Sign in** in the widget header (or ⚙ → Sign in
with Google), log into your Google account in the browser, approve, done.
A working OAuth Client ID is built into the app (`src/sync/config.ts`).

The rest of this document is only needed if you want to run the widget under
**your own** Google Cloud project (~10 minutes, free). The widget uses the
OAuth2 **PKCE desktop flow** — no client secret, no server.

## 1. Create a Google Cloud project

1. Open <https://console.cloud.google.com/projectcreate>
2. Name it e.g. `calendar-widget` → **Create** (and select it).

## 2. Enable the two APIs

1. Go to <https://console.cloud.google.com/apis/library>
2. Search **Google Calendar API** → **Enable**
3. Search **Google Tasks API** → **Enable**

## 3. Configure the OAuth consent screen

1. Go to <https://console.cloud.google.com/auth/branding>
   (APIs & Services → OAuth consent screen)
2. If asked, choose **External**, fill in only the required fields
   (app name `Calendar Widget`, your email twice) → save through the steps.
3. Under **Audience** → **Test users** → **Add users** → add your own
   Gmail address (`supakornSharingCenter@gmail.com`).
   > While the app is in "Testing" mode only test users can sign in —
   > that's exactly what we want for personal use. Refresh tokens for test
   > apps expire after 7 days **only if** the scopes are "sensitive";
   > Calendar/Tasks scopes are sensitive, so if sync stops after a week,
   > either reconnect, or push the app to "In production" (no verification
   > is needed for personal use — you'll just see an "unverified app"
   > warning screen once).

## 4. Create the OAuth Client ID

1. Go to <https://console.cloud.google.com/apis/credentials>
2. **+ Create credentials** → **OAuth client ID**
3. Application type: **Desktop app**, name `Calendar Widget` → **Create**
4. Copy the **Client ID** — it looks like
   `1234567890-abc123def456.apps.googleusercontent.com`

## 5. Use your Client ID in the widget

Either replace `DEFAULT_GOOGLE_CLIENT_ID` in `src/sync/config.ts` and
rebuild, or set `settings.googleClientId` in
`%APPDATA%\com.supakorn.calendar-widget\data.json` (it overrides the
built-in one). Then click **Sign in** in the widget — your browser opens
Google's consent screen; approve the Calendar + Tasks permissions and the
browser shows "Calendar Widget is connected ✓".

The header now shows a sync dot: 🟢 synced · 🟡 syncing · 🔴 offline.

## What syncs how

| Widget | Google |
|--------|--------|
| Event (timed) | Calendar event with local-timezone `dateTime`; missing end time → start + 1 h |
| Event (all-day) | Calendar all-day event (`date`) |
| Task | Google Tasks task in the default list (due date only — Tasks has no times) |
| 6 palette colors | nearest Google event `colorId` (and back) |
| Repeat daily/weekly/monthly | `RRULE:FREQ=…` (and back) |
| Delete / edit | pushed within ~3 s; remote changes pulled every 60 s |

Conflicts resolve **last-write-wins**. Offline edits queue up and push when
you're back online. The refresh token is stored in **Windows Credential
Manager** (never in a file); "Disconnect" removes it.
