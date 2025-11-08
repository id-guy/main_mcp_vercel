import type { VercelRequest, VercelResponse } from "@vercel/node";
import { McpServer } from "@modelcontextprotocol/sdk/server/mcp.js";
import { StreamableHTTPServerTransport } from "@modelcontextprotocol/sdk/server/streamableHttp.js";
import { registerMochiTools } from "../src/tools/mochi.js";

/**
 * Single MCP server instance. We can register more tool packs later (RAG, VS, etc.).
 * Name/version follow your requested branding.
 */
const server = new McpServer({
  name: "main-mcp",
  version: "1.0.0"
});

// Register all tool groups here
registerMochiTools(server);

/** Vercel handler: POST /api/mcp (rewritten from /mcp) */
export default async function handler(req: VercelRequest, res: VercelResponse) {
  if (req.method !== "POST") {
    res.setHeader("Allow", "POST");
    return res.status(405).json({ error: "Method Not Allowed" });
  }

  try {
    // Early check for env var (avoid confusing runtime failures)
    if (!process.env.MOCHI_API_KEY) {
      return res.status(500).json({ error: "MOCHI_API_KEY not configured on server" });
    }

    // Create a new transport PER request (Streamable HTTP), then connect & handle.
    const transport = new StreamableHTTPServerTransport({
      sessionIdGenerator: undefined,
      enableJsonResponse: true
    });

    res.on("close", () => {
      try { transport.close(); } catch {}
    });

    await server.connect(transport);
    await transport.handleRequest(req as any, res as any, (req as any).body);
  } catch (error: any) {
    if (!res.headersSent) {
      return res.status(500).json({
        jsonrpc: "2.0",
        error: { code: -32603, message: "Internal server error" },
        id: null
      });
    }
  }
}
