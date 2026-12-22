import { callLovableGateway } from "./parse-core.js";

/**
 * Serverless API handler (Vercel / standard Web-like Node req/res)
 * Keeps LOVABLE_API_KEY strictly on the server.
 */
export default async function handler(req: {
  method?: string;
  body?: { message?: unknown };
}, res: {
  status: (code: number) => { json: (body: unknown) => void };
}) {
  if (req.method !== "POST") {
    return res.status(405).json({ error: "Method not allowed" });
  }

  const apiKey = process.env.LOVABLE_API_KEY;
  if (!apiKey) {
    return res
      .status(503)
      .json({ error: "LOVABLE_API_KEY not configured", fallback: true });
  }

  try {
    const message =
      typeof req.body?.message === "string" ? req.body.message : "";
    const parsed = await callLovableGateway(message, apiKey);
    return res.status(200).json(parsed);
  } catch (err) {
    return res.status(502).json({
      error: err instanceof Error ? err.message : "AI Gateway error",
      fallback: true,
    });
  }
}

