const endpoint = require("../lib/http");

module.exports = endpoint(
  ["GET"],
  async (req, res, request) => {
    const response = await request("/auth/v1/user");
    if (!response) return;
    const user = await response.json();
    if (!user?.id) return res.status(502).json({ error: "Invalid profile" });
    const name = [user.user_metadata?.name, user.email?.split("@")[0]].find(
      (value) => typeof value === "string" && value.trim(),
    );
    return res.status(200).json({ name: name?.trim() || "Shopper" });
  },
  { private: true },
);
