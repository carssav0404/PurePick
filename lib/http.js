function endpoint(methods, handler, options = {}) {
  return async (req, res) => {
    res.setHeader("Cache-Control", "no-store");
    if (!methods.includes(req.method)) {
      res.setHeader("Allow", methods.join(", "));
      return res.status(405).json({ error: "Method not allowed" });
    }
    const url = process.env.SUPABASE_URL?.replace(/\/+$/, "");
    const key = process.env.SUPABASE_KEY;
    if (!url || (!options.redirect && !key)) {
      return res.status(503).json({ error: "Database not connected" });
    }
    const headers = { apikey: key };
    if (options.private) {
      const auth = req.headers.authorization;
      if (!/^Bearer \S+$/i.test(auth || "")) {
        return res.status(401).json({ error: "Please log in" });
      }
      headers.Authorization = auth;
    }
    const signal = AbortSignal.timeout(8000);
    async function request(path, init = {}) {
      const response = await fetch(url + path, {
        ...init,
        signal,
        headers: { ...headers, ...init.headers },
      });
      if (!response.ok) {
        const status = [401, 403, 429].includes(response.status) ? response.status : 502;
        res
          .status(status)
          .json({ error: status === 401 ? "Please log in" : "Service unavailable" });
        return null;
      }
      return response;
    }
    try {
      return await handler(req, res, request, url);
    } catch (error) {
      if (res.headersSent) return;
      const timeout = signal.aborted || error.name === "TimeoutError";
      return res.status(timeout ? 504 : 502).json({
        error: timeout ? "Request timed out" : "Service unavailable",
      });
    }
  };
}

module.exports = endpoint;
