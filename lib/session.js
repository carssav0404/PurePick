// Signed login tokens. The page keeps the token and sends it as "Authorization: Bearer ...".
const { createHmac, timingSafeEqual } = require("node:crypto");

const LIFETIME = 7 * 24 * 60 * 60 * 1000;

function secret() {
  const value = process.env.SESSION_SECRET || "";
  if (value.length < 32) throw new Error("SESSION_SECRET must have at least 32 characters");
  return value;
}

const sign = (payload) => createHmac("sha256", secret()).update(payload).digest();

function createToken(userId, now = Date.now()) {
  const payload = Buffer.from(JSON.stringify({ userId, expires: now + LIFETIME })).toString(
    "base64url",
  );
  return payload + "." + sign(payload).toString("base64url");
}

/** Returns the user id, or null when the token is missing, changed or expired. */
function readToken(token, now = Date.now()) {
  const [payload, signature, extra] = String(token || "").split(".");
  if (!payload || !signature || extra !== undefined) return null;
  const expected = sign(payload);
  const given = Buffer.from(signature, "base64url");
  if (given.length !== expected.length || !timingSafeEqual(given, expected)) return null;
  const { userId, expires } = JSON.parse(Buffer.from(payload, "base64url").toString());
  return expires > now ? userId : null;
}

module.exports = { createToken, readToken };
