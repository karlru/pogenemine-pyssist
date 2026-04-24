const ALLOWED_PREFIXES = ["competitioninfo/", "competitionhistory2/"];
const SPORTREC_BASE = "https://sportrec.eu/gps/";

export default {
  async fetch(request, env) {
    const url = new URL(request.url);

    if (request.method === "OPTIONS") {
      return new Response(null, {
        headers: {
          "Access-Control-Allow-Origin": "*",
          "Access-Control-Allow-Methods": "GET",
        },
      });
    }

    if (url.pathname.startsWith("/api/")) {
      const path = url.pathname.slice("/api/".length);

      if (!ALLOWED_PREFIXES.some((p) => path.startsWith(p))) {
        return new Response("Not found", { status: 404 });
      }

      const pathWithQuery = path + (url.search || "");
      const isLive = url.search.includes("live=1");
      const cacheControl = isLive ? "no-store" : "public, max-age=300";

      const upstream = await fetch(SPORTREC_BASE + pathWithQuery, {
        headers: { "User-Agent": "sportrec-custom-map/1.0" },
      });

      return new Response(upstream.body, {
        status: upstream.status,
        headers: {
          "Content-Type": "application/json",
          "Access-Control-Allow-Origin": "*",
          "Cache-Control": cacheControl,
        },
      });
    }

    return env.ASSETS.fetch(request);
  },
};
