require("dotenv").config({ path: ".env.local" });
module.exports = function handler(req, res) {
  const keys = Object.keys(process.env)
    .filter((k) => /GOOGLE|MONGO/i.test(k))
    .reduce((acc, key) => {
      const val = process.env[key];
      acc[key] = val ? `LOADED (length: ${val.length})` : "EMPTY";
      return acc;
    }, {});

  return res.status(200).json({
    matchedKeys: keys,
    nodeEnv: process.env.NODE_ENV || "unset",
  });
};