const endpoint = require("../lib/http");

module.exports = endpoint(
  ["GET"],
  (req, res, request, url) => {
    const target = new URL("/auth/v1/authorize", url);
    target.searchParams.set("provider", "google");
    const origin =
      process.env.APP_URL || (process.env.VERCEL_URL && "https://" + process.env.VERCEL_URL);
    if (origin) target.searchParams.set("redirect_to", new URL(origin).origin);
    // Without an explicit origin Supabase uses the configured Site URL.
    return res.redirect(302, target.toString());
  },
  { redirect: true },
);
