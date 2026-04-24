const ALLOWED_PREFIXES = ["competitioninfo/", "competitionhistory2/"];
const SPORTREC_BASE = "https://sportrec.eu/gps/";

export async function onRequest({ request, params }) {
  if (request.method === "OPTIONS") {
    return new Response(null, {
      headers: {
        "Access-Control-Allow-Origin": "*",
        "Access-Control-Allow-Methods": "GET",
      },
    });
  }

  const path = (params.path || []).join("/");
  const url = new URL(request.url);
  const pathWithQuery = path + (url.search || "");

  if (!ALLOWED_PREFIXES.some((p) => path.startsWith(p))) {
    return new Response("Not found", { status: 404 });
  }

  const upstream = await fetch(SPORTREC_BASE + pathWithQuery, {
    headers: { "User-Agent": "sportrec-custom-map/1.0" },
  });

  const isLive = url.search.includes("live=1");
  const cacheControl = isLive ? "no-store" : "public, max-age=300";

  return new Response(upstream.body, {
    status: upstream.status,
    headers: {
      "Content-Type": "application/json",
      "Access-Control-Allow-Origin": "*",
      "Cache-Control": cacheControl,
    },
  });
}
