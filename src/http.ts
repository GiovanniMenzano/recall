// Recall on a local address, for the apps that connect to a URL instead of starting a program.
// It listens on this computer only, and refuses requests whose Host or Origin is not this
// computer: otherwise a web page open in the browser could reach the memory (DNS rebinding)
import http from "node:http";
import { AddressInfo } from "node:net";
import { StreamableHTTPServerTransport } from "@modelcontextprotocol/sdk/server/streamableHttp.js";
import { createServer } from "./server.js";
import { Options } from "./memory.js";
import { Storage } from "./storage.js";
import { Dashboard, handleDashboard } from "./dashboard.js";

export const HOST = "127.0.0.1";

function local(port: number): Set<string> {
  return new Set([`${HOST}:${port}`, `localhost:${port}`, `[::1]:${port}`]);
}

// Exported for tests: is this request allowed to talk to the memory?
export function allowed(headers: http.IncomingHttpHeaders, port: number): boolean {
  const hosts = local(port);
  if (!headers.host || !hosts.has(headers.host.toLowerCase())) return false;
  const origin = headers.origin;
  if (origin === undefined) return true;
  try {
    const u = new URL(origin);
    return u.protocol === "http:" && hosts.has(u.host.toLowerCase());
  } catch {
    return false;
  }
}

function reply(res: http.ServerResponse, status: number, message: string) {
  res.writeHead(status, { "content-type": "application/json" }).end(JSON.stringify({ jsonrpc: "2.0", error: { code: -32000, message }, id: null }));
}

// A fixed memory, or a function that reads the settings at every request, so the server follows a
// folder changed from the dashboard without restarting
export type Target = Storage | string | (() => Promise<{ kb: string; opts: Options }>);

export function startHttp(target: Target, opts: Options, port: number, dashboard?: Omit<Dashboard, "mcpUrl">): Promise<http.Server> {
  const server = http.createServer(async (req, res) => {
    const url = new URL(req.url ?? "/", `http://${HOST}`);
    // The real port, also when the caller asked for any free one (0)
    const bound = (server.address() as AddressInfo).port;
    if (!allowed(req.headers, bound)) return reply(res, 403, "Recall only answers requests from this computer.");
    try {
      if (dashboard && (await handleDashboard(req, res, url, { ...dashboard, mcpUrl: `http://${HOST}:${bound}/mcp` }))) return;
    } catch (e) {
      if (!res.headersSent) reply(res, 500, (e as Error).message);
      return;
    }
    if (url.pathname !== "/mcp") return reply(res, 404, "Recall listens on /mcp.");
    // Stateless: every request gets its own MCP server, and the files are the only shared state.
    // All inside the try: a memory folder that cannot be opened must answer 500, not stop the program
    try {
      const now = typeof target === "function" ? await target() : { kb: target, opts };
      const mcp = createServer(now.kb, now.opts);
      const transport = new StreamableHTTPServerTransport({ sessionIdGenerator: undefined, enableJsonResponse: true });
      res.on("close", () => {
        void transport.close();
        void mcp.close();
      });
      await mcp.connect(transport);
      await transport.handleRequest(req, res);
    } catch (e) {
      if (!res.headersSent) reply(res, 500, (e as Error).message);
    }
  });
  return new Promise((resolve, reject) => {
    server.once("error", reject);
    server.listen(port, HOST, () => resolve(server));
  });
}
