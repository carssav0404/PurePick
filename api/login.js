const { randomBytes } = require("node:crypto");
const { loginReady, appOrigin, authorizeUrl } = require("../lib/google");

module.exports = (req, res) => {
  res.setHeader("Cache-Control", "no-store");
  if (req.method !== "GET") {
    res.setHeader("Allow", "GET");
    return res.status(405).json({ error: "Method not allowed" });
  }
  if (!loginReady()) return res.status(503).json({ error: "Login is not set up" });
  // The callback checks this cookie, so nobody can finish a login they did not start.
  const state = randomBytes(24).toString("base64url");
  const secure = appOrigin().startsWith("https:") ? "; Secure" : "";
  res.setHeader(
    "Set-Cookie",
    `pp_login=${state}; Path=/api/callback; Max-Age=600; HttpOnly; SameSite=Lax${secure}`,
  );
  return res.redirect(302, authorizeUrl(state));
};
