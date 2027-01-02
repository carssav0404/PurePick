const { OAuth2Client } = require("google-auth-library");
const { getDb } = require("../../lib/db");
require("dotenv").config({ path: ".env.local" });

module.exports = async function handler(req, res) {
  const { code } = req.query;
  if (!code) {
    return res.status(400).send("Missing authorization code.");
  }

  const host = req.headers.host;
  const protocol = host.includes("localhost") ? "http" : "https";
  const redirectUri = `${protocol}://${host}/api/auth/callback`;

  try {
    const client = new OAuth2Client(
      process.env.GOOGLE_CLIENT_ID,
      process.env.GOOGLE_CLIENT_SECRET,
      redirectUri
    );

    // Exchange the one-time code for tokens
    const { tokens } = await client.getToken(code);
    const ticket = await client.verifyIdToken({
      idToken: tokens.id_token,
      audience: process.env.GOOGLE_CLIENT_ID,
    });

    const payload = ticket.getPayload();
    const db = await getDb();
    const users = db.collection("users");

    const now = new Date();
    const name = payload.name || payload.email.split("@")[0];

    await users.findOneAndUpdate(
      { googleId: payload.sub },
      {
        $set: {
          email: payload.email,
          name,
          updatedAt: now,
          lastLoginAt: now,
        },
        $setOnInsert: {
          googleId: payload.sub,
          role: "user",
          createdAt: now,
        },
      },
      { upsert: true, returnDocument: "after" }
    );

    // Redirect back to the app (matches your existing hash parser in app.js)
    res.redirect(302, `/#access_token=${encodeURIComponent(tokens.id_token)}&user_name=${encodeURIComponent(name)}`);
  } catch (err) {
    console.error("[Google Callback Error]", JSON.stringify(err.errInfo, null, 2));
    console.error("[Google Callback Error]", err);
    res.status(500).send("Authentication failed. Check server logs.");
  }
};