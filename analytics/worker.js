import report from "./report.html";

const centralDay = new Intl.DateTimeFormat("en-CA", {
  timeZone: "America/Chicago", year: "numeric", month: "2-digit", day: "2-digit"
});
const uuid = /^[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/;

export default {
  async fetch(request, env) {
    const origin = "https://rhythmnrails.com";
    const path = new URL(request.url).pathname;
    if (path.startsWith("/r/") && request.method === "GET" && env.REPORT_ACCESS) {
      const access = JSON.parse(env.REPORT_ACCESS);
      const headers = {
        "Cache-Control": "private, no-store", "Referrer-Policy": "no-referrer",
        "X-Robots-Tag": "noindex, nofollow", "X-Frame-Options": "DENY"
      };
      if (path !== access.path && path !== access.path + "totals") {
        return new Response(null, {status: 404, headers});
      }
      const expected = "Basic " + btoa(access.user + ":" + access.password);
      const digest = value => crypto.subtle.digest("SHA-256", new TextEncoder().encode(value));
      const [actualHash, expectedHash] = await Promise.all([
        digest(request.headers.get("Authorization") || ""), digest(expected)
      ]);
      if (!crypto.subtle.timingSafeEqual(actualHash, expectedHash)) {
        return new Response(null, {status: 401, headers: {
          ...headers, "WWW-Authenticate": 'Basic realm="Rhythm and Rails visitor report"'
        }});
      }
      if (path === access.path) {
        return new Response(report, {headers: {...headers, "Content-Type": "text/html; charset=utf-8"}});
      }
      const { results } = await env.DB.prepare(
        "SELECT day, visitors FROM daily_visitors ORDER BY day DESC"
      ).all();
      return Response.json(results, {headers});
    }
    if (path !== "/visit" || request.method !== "POST" ||
        request.headers.get("Origin") !== origin) {
      return new Response(null, { status: 404 });
    }
    const headers = { "Access-Control-Allow-Origin": origin, "Cache-Control": "no-store" };
    if (request.headers.get("Content-Length") !== "36") {
      return new Response(null, { status: 400, headers });
    }
    const browser = await request.text();
    if (!uuid.test(browser)) return new Response(null, { status: 400, headers });
    const day = centralDay.format(new Date());
    await env.DB.batch([
      env.DB.prepare("INSERT OR IGNORE INTO seen_today(day, browser) VALUES (?, ?)").bind(day, browser),
      env.DB.prepare("DELETE FROM seen_today WHERE day < ?").bind(day)
    ]);
    return new Response(null, { status: 204, headers });
  }
};
