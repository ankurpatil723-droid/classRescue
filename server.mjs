import http from "node:http";
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { callLovableGateway } from "./api/parse-core.js";

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const distDir = path.resolve(__dirname, "dist");
const port = Number(process.env.PORT) || 3000;

const MIME_TYPES = {
  ".html": "text/html; charset=utf-8",
  ".js": "application/javascript; charset=utf-8",
  ".mjs": "application/javascript; charset=utf-8",
  ".css": "text/css; charset=utf-8",
  ".json": "application/json; charset=utf-8",
  ".svg": "image/svg+xml",
  ".png": "image/png",
  ".jpg": "image/jpeg",
  ".jpeg": "image/jpeg",
  ".webp": "image/webp",
  ".ico": "image/x-icon",
  ".txt": "text/plain; charset=utf-8",
  ".woff2": "font/woff2",
};

function sendJson(res, statusCode, body) {
  res.statusCode = statusCode;
  res.setHeader("Content-Type", "application/json; charset=utf-8");
  res.end(JSON.stringify(body));
}

function serveFile(res, filePath, method) {
  const ext = path.extname(filePath).toLowerCase();
  res.statusCode = 200;
  res.setHeader(
    "Content-Type",
    MIME_TYPES[ext] || "application/octet-stream"
  );
  if (method === "HEAD") {
    res.end();
    return;
  }
  fs.createReadStream(filePath).pipe(res);
}

const server = http.createServer((req, res) => {
  const urlPath = (req.url || "/").split("?")[0];

  // Server-side AI parser endpoint
  if (urlPath === "/api/parse") {
    if (req.method !== "POST") {
      sendJson(res, 405, { error: "Method not allowed" });
      return;
    }

    const apiKey = process.env.LOVABLE_API_KEY;
    if (!apiKey) {
      sendJson(res, 503, {
        error: "LOVABLE_API_KEY not configured",
        fallback: true,
      });
      return;
    }

    let rawBody = "";
    req.on("data", (chunk) => {
      rawBody += chunk.toString();
      if (rawBody.length > 4096) {
        sendJson(res, 413, { error: "Payload too large" });
        req.destroy();
      }
    });

    req.on("end", async () => {
      try {
        const parsed = JSON.parse(rawBody || "{}");
        const result = await callLovableGateway(
          String(parsed.message ?? ""),
          apiKey
        );
        sendJson(res, 200, result);
      } catch (err) {
        sendJson(res, 502, {
          error: err instanceof Error ? err.message : "AI Gateway error",
          fallback: true,
        });
      }
    });
    return;
  }

  // Static files + SPA fallback
  if (req.method !== "GET" && req.method !== "HEAD") {
    res.statusCode = 405;
    res.end("Method Not Allowed");
    return;
  }

  const safePath = urlPath === "/" ? "/index.html" : urlPath;
  const candidate = path.resolve(distDir, "." + safePath);

  if (!candidate.startsWith(distDir)) {
    res.statusCode = 403;
    res.end("Forbidden");
    return;
  }

  fs.stat(candidate, (err, stats) => {
    if (!err && stats.isFile()) {
      serveFile(res, candidate, req.method);
      return;
    }

    const indexPath = path.join(distDir, "index.html");
    fs.stat(indexPath, (idxErr, idxStats) => {
      if (idxErr || !idxStats.isFile()) {
        res.statusCode = 404;
        res.end("Build output not found. Run `npm run build` first.");
        return;
      }
      serveFile(res, indexPath, req.method);
    });
  });
});

server.listen(port, "0.0.0.0", () => {
  console.log(`ClassRescue server listening on http://0.0.0.0:${port}`);
});
