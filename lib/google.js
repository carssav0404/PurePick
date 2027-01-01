// Google sign-in (OAuth 2.0 authorization code flow).
const loginReady = () =>
  !!process.env.GOOGLE_CLIENT_ID &&
  !!process.env.GOOGLE_CLIENT_SECRET &&
  (process.env.SESSION_SECRET || "").length >= 32;

/** The public address of the app. It must match the redirect URI registered with Google. */
function appOrigin() {
  const { APP_URL, VERCEL_PROJECT_PRODUCTION_URL } = process.env;
  const address =
    APP_URL || (VERCEL_PROJECT_PRODUCTION_URL && "https://" + VERCEL_PROJECT_PRODUCTION_URL);
  if (!address) throw new Error("APP_URL is not set");
  return new URL(address).origin;
}

const redirectUri = () => appOrigin() + "/api/callback";

function authorizeUrl(state) {
  const url = new URL("https://accounts.google.com/o/oauth2/v2/auth");
  url.search = new URLSearchParams({
    client_id: process.env.GOOGLE_CLIENT_ID,
    redirect_uri: redirectUri(),
    response_type: "code",
    scope: "openid email profile",
    state,
    nonce: state,
    prompt: "select_account",
  }).toString();
  return url.toString();
}

/** Exchange the one-time code for the person's Google profile. Throws if anything is wrong. */
async function fetchProfile(code, state) {
  const response = await fetch("https://oauth2.googleapis.com/token", {
    method: "POST",
    signal: AbortSignal.timeout(8000),
    body: new URLSearchParams({
      code,
      client_id: process.env.GOOGLE_CLIENT_ID,
      client_secret: process.env.GOOGLE_CLIENT_SECRET,
      redirect_uri: redirectUri(),
      grant_type: "authorization_code",
    }),
  });
  if (!response.ok) throw new Error("Google refused the login code, HTTP " + response.status);
  // The ID token comes straight from Google over HTTPS, so its signature needs no extra check.
  const { id_token: idToken } = await response.json();
  const claims = JSON.parse(Buffer.from(idToken.split(".")[1], "base64url").toString());
  const valid =
    ["https://accounts.google.com", "accounts.google.com"].includes(claims.iss) &&
    claims.aud === process.env.GOOGLE_CLIENT_ID &&
    claims.exp * 1000 > Date.now() &&
    claims.nonce === state &&
    claims.sub &&
    claims.email &&
    claims.email_verified === true;
  if (!valid) throw new Error("Google returned an invalid profile");
  const email = claims.email.toLowerCase();
  return { googleId: claims.sub, email, name: (claims.name || "").trim() || email.split("@")[0] };
}

module.exports = { loginReady, appOrigin, authorizeUrl, fetchProfile };
