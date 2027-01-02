const { OAuth2Client } = require('google-auth-library');

const client = new OAuth2Client();

/**
 * Identifies the logged-in user from "Authorization: Bearer <Google ID token>",
 * the token that api/auth/callback.js hands to the page.
 * verifyIdToken checks the signature, expiry, issuer and that the token was
 * issued to our app.
 * @param {import('http').IncomingMessage} req
 * @returns {Promise<?string>} Google user id (users.googleId), or null.
 */
async function getUserId(req) {
  const audience = process.env.GOOGLE_CLIENT_ID;
  const [scheme, idToken] = String(req.headers.authorization ?? '').split(' ');
  if (!audience || scheme !== 'Bearer' || !idToken) return null;

  try {
    const ticket = await client.verifyIdToken({ idToken, audience });
    return ticket.getPayload()?.sub ?? null;
  } catch (error) {
    console.warn('Rejected login token:', error.message.split(':')[0]); // never log the token
    return null;
  }
}

module.exports = { getUserId };