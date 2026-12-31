import { createServer } from "node:http";
import { readFile, stat } from "node:fs/promises";
import { extname, resolve, sep } from "node:path";
import { fileURLToPath } from "node:url";
import publicConfig from "./netlify/functions/public-config.mjs";
import cohortStatus from "./netlify/functions/cohort-status.mjs";
import reservations from "./netlify/functions/reservations.mjs";
import assessments from "./netlify/functions/assessments.mjs";
import adminReservations from "./netlify/functions/admin-reservations.mjs";

const root = resolve(fileURLToPath(new URL(".", import.meta.url)));
const handlers = new Map([
  ["/api/public-config", publicConfig],
  ["/api/cohort-status", cohortStatus],
  ["/api/reservations", reservations],
  ["/api/assessments", assessments],
  ["/api/admin-reservations", adminReservations]
]);
const mimeTypes = {
  ".css": "text/css; charset=utf-8", ".html": "text/html; charset=utf-8",
  ".js": "text/javascript; charset=utf-8", ".json": "application/json; charset=utf-8",
  ".svg": "image/svg+xml", ".webp": "image/webp", ".png": "image/png",
  ".jpg": "image/jpeg", ".jpeg": "image/jpeg", ".ico": "image/x-icon",
  ".webmanifest": "application/manifest+json"
};
const securityHeaders = {
  "X-Frame-Options": "DENY",
  "X-Content-Type-Options": "nosniff",
  "Referrer-Policy": "strict-origin-when-cross-origin",
  "Permissions-Policy": "camera=(), microphone=(), geolocation=(), payment=()",
  "Content-Security-Policy": "default-src 'self'; script-src 'self'; style-src 'self' 'unsafe-inline' https://fonts.googleapis.com; font-src 'self' https://fonts.gstatic.com; img-src 'self' data: blob:; connect-src 'self' https://*.supabase.co; frame-ancestors 'none'; base-uri 'self'; form-action 'self'"
};

const server = createServer(async (req, res) => {
  try {
    const url = new URL(req.url || "/", `http://${req.headers.host || "localhost"}`);
    if (url.pathname === "/health") {
      res.writeHead(200, { "content-type": "text/plain; charset=utf-8" }).end("ok");
      return;
    }

    const handler = handlers.get(url.pathname);
    if (handler) {
      const chunks = [];
      let size = 0;
      for await (const chunk of req) {
        size += chunk.length;
        if (size > 1024 * 1024) {
          res.writeHead(413, { ...securityHeaders, "content-type": "text/plain; charset=utf-8" }).end("Request body too large");
          return;
        }
        chunks.push(chunk);
      }
      const body = chunks.length ? Buffer.concat(chunks) : undefined;
      const request = new Request(url, {
        method: req.method,
        headers: req.headers,
        ...(body && req.method !== "GET" && req.method !== "HEAD" ? { body, duplex: "half" } : {})
      });
      const response = await handler(request);
      res.writeHead(response.status, {
        ...securityHeaders,
        ...Object.fromEntries(response.headers.entries()),
        "Cache-Control": "no-store, max-age=0"
      });
      res.end(Buffer.from(await response.arrayBuffer()));
      return;
    }

    let pathname = decodeURIComponent(url.pathname);
    if (pathname === "/") pathname = "/index.html";
    const file = resolve(root, `.${pathname}`);
    if (file !== root && !file.startsWith(root + sep)) {
      res.writeHead(403, securityHeaders).end("Forbidden");
      return;
    }
    const info = await stat(file).catch(() => null);
    if (!info?.isFile()) {
      res.writeHead(404, { ...securityHeaders, "content-type": "text/plain; charset=utf-8" }).end("Not found");
      return;
    }
    const content = await readFile(file);
    res.writeHead(200, { ...securityHeaders, "content-type": mimeTypes[extname(file).toLowerCase()] || "application/octet-stream" });
    res.end(content);
  } catch (error) {
    console.error("Request failed:", error);
    if (!res.headersSent) res.writeHead(500, { "content-type": "text/plain; charset=utf-8" });
    res.end("Internal server error");
  }
});

const port = Number(process.env.PORT) || 3000;
server.listen(port, "0.0.0.0", () => console.log(`cadence server listening on ${port}`));
