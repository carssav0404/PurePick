const endpoint = require("../lib/http");
const { loginReady, appOrigin, fetchProfile } = require("../lib/google");
const { createToken } = require("../lib/session");

/** Google sends the browser here after sign-in. */
module.exports = endpoint(["GET"], async (req, res, { db }) => {
  if (!loginReady()) return res.status(503).json({ error: "Login is not set up" });
  res.setHeader("Set-Cookie", "pp_login=; Path=/api/callback; Max-Age=0; HttpOnly; SameSite=Lax");
  // The page reads the token from the address. An invalid one makes it show "Login failed".
  const finish = (token) => res.redirect(302, appOrigin() + "/#access_token=" + token);

  const params = new URL(req.url, "http://localhost").searchParams;
  const state = params.get("state");
  const cookie = /(?:^|;\s*)pp_login=([^;]+)/.exec(req.headers.cookie || "")?.[1];
  if (!params.get("code") || !state || state !== cookie) return finish("failed");

  try {
    const { googleId, email, name } = await fetchProfile(params.get("code"), state);
    const now = new Date();
    const user = await db.collection("users").findOneAndUpdate(
      { googleId },
      {
        $set: { email, name, lastLoginAt: now },
        $setOnInsert: { role: "user", createdAt: now },
      },
      { upsert: true, returnDocument: "after" },
    );
    return finish(createToken(user._id.toString()));
  } catch (error) {
    console.error("login", error.name, error.message);
    return finish("failed");
  }
});
