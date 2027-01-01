const endpoint = require("../lib/http");

module.exports = endpoint(
  ["GET"],
  (req, res, { user }) => res.status(200).json({ name: user.name }),
  {
    private: true,
  },
);
