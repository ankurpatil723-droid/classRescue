import path from "path";
import { defineConfig } from "vite";
import react from "@vitejs/plugin-react";
import type { Plugin } from "vite";

function parseApiDevPlugin(): Plugin {
  return {
    name: "classrescue-parse-api",
    configureServer(server) {
      server.middlewares.use("/api/parse", (req, res) => {
        if (req.method !== "POST") {
          res.statusCode = 405;
          res.setHeader("Content-Type", "application/json");
          res.end(JSON.stringify({ error: "Method not allowed" }));
          return;
        }

        const apiKey = process.env.LOVABLE_API_KEY;
        if (!apiKey) {
          // Signal client to use built-in deterministic regex parser
          res.statusCode = 503;
          res.setHeader("Content-Type", "application/json");
          res.end(
            JSON.stringify({
              error: "LOVABLE_API_KEY not configured",
              fallback: true,
            })
          );
          return;
        }

        let rawBody = "";
        req.on("data", (chunk: Buffer) => {
          rawBody += chunk.toString();
          if (rawBody.length > 4096) {
            res.statusCode = 413;
            res.setHeader("Content-Type", "application/json");
            res.end(JSON.stringify({ error: "Payload too large" }));
            req.destroy();
          }
        });

        req.on("end", async () => {
          try {
            const parsed = JSON.parse(rawBody) as { message?: string };
            const { callLovableGateway } = await import("./api/parse-core.js");
            const result = await callLovableGateway(
              String(parsed.message ?? ""),
              apiKey
            );
            res.statusCode = 200;
            res.setHeader("Content-Type", "application/json");
            res.end(JSON.stringify(result));
          } catch (err) {
            res.statusCode = 502;
            res.setHeader("Content-Type", "application/json");
            res.end(
              JSON.stringify({
                error: err instanceof Error ? err.message : "AI Gateway error",
                fallback: true,
              })
            );
          }
        });
      });
    },
  };
}

export default defineConfig({
  plugins: [react(), parseApiDevPlugin()],
  resolve: {
    alias: {
      "@": path.resolve(__dirname, "./src"),
    },
  },
  server: {
    port: 5173,
  },
});

