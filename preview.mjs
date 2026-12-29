// Local preview only. Embedded browsers may block cookies. Keep the signed
// Better Auth cookie server-side and give each tab a temporary opaque handle.
import http from "node:http";
import { randomUUID } from "node:crypto";
const origin = new URL(process.env.PREVIEW_ORIGIN).origin;
const sessions = new Map();
setInterval(() => {
  for (const [key, s] of sessions)
    if (s.expires < Date.now()) sessions.delete(key);
}, 60000).unref();
http
  .createServer((req, res) => {
    const url = new URL(req.url, origin);
    const path = url.pathname;
    if (
      url.origin !== origin ||
      !/^\/(?:api\/|assets\/|patient\/|caregiver\/|login|register|forgot-password|reset-password|privacy|terms|demo|ocr\/|family.png|sw.js|icon|manifest|$)/.test(
        path,
      ) ||
      !["GET", "HEAD", "POST"].includes(req.method) ||
      (req.method === "POST" && req.headers.origin !== origin)
    ) {
      res.writeHead(403);
      res.end();
      return;
    }
    const key = req.headers["x-medi-preview"];
    const session = sessions.get(key);
    const headers = {
      ...req.headers,
      host: "localhost:8787",
      origin: "http://localhost:8787",
    };
    for (const k of [
      "cookie",
      "authorization",
      "x-medi-preview",
      "x-forwarded-host",
      "x-forwarded-proto",
    ])
      delete headers[k];
    if (session && session.expires > Date.now() && path.startsWith("/api/"))
      headers.cookie = session.cookie;
    const r = http.request(
      {
        hostname: "127.0.0.1",
        port: 8787,
        path: path + url.search,
        method: req.method,
        headers,
      },
      (s) => {
        const cookies = s.headers["set-cookie"] || [];
        delete s.headers["set-cookie"];
        if (req.method === "POST" && s.statusCode === 200) {
          if (/^\/api\/auth\/sign-(up|in)\/email$/.test(path)) {
            const cookie = cookies.find((v) =>
              v.startsWith("better-auth.session_token="),
            );
            if (cookie) {
              const handle = randomUUID();
              sessions.delete(key);
              sessions.set(handle, {
                cookie: cookie.split(";")[0],
                expires: Date.now() + 86400000,
              });
              s.headers["x-medi-preview"] = handle;
            }
          }
          if (path === "/api/auth/sign-out" || path.endsWith("/delete"))
            sessions.delete(key);
        }
        res.writeHead(s.statusCode, s.headers);
        s.pipe(res);
      },
    );
    r.on("error", () => {
      res.writeHead(502);
      res.end();
    });
    req.pipe(r);
  })
  .listen(3000, "0.0.0.0");
