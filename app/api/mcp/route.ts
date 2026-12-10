import { WebStandardStreamableHTTPServerTransport } from "@modelcontextprotocol/sdk/server/webStandardStreamableHttp.js";
import { limited, readBody } from "@/lib/http";
import { createMcpServer } from "@/lib/mcp";

export const dynamic = "force-dynamic";
export const maxDuration = 30;

const problem = (status: number, message: string, headers?: HeadersInit) => Response.json({ jsonrpc: "2.0", error: { code: -32000, message }, id: null }, { status, headers });

/** Where people open the app. Behind a host such as Vercel, the request itself only knows an inner address. */
function siteOf(req: Request): string {
  const host = req.headers.get("x-forwarded-host") ?? req.headers.get("host") ?? "";
  return /^[\w.-]+(:\d+)?$/.test(host) ? `${/^(localhost|127\.)/.test(host) ? "http" : "https"}://${host}` : new URL(req.url).origin;
}

/** Our tools for AI chats. Each request stands alone, so it works on any host. All users of one AI service share an address, hence the high limit. */
export async function POST(req: Request) {
  if (limited(req, 3000)) return problem(429, "Too many requests. Please wait a few minutes.");
  const raw = await readBody(req);
  if (raw === null || raw.length > 100_000) return problem(413, "That is too much text.");
  let parsedBody: unknown;
  try { parsedBody = JSON.parse(raw); } catch { return problem(400, "The request was not valid JSON."); }
  const server = createMcpServer(siteOf(req));
  const transport = new WebStandardStreamableHTTPServerTransport({ sessionIdGenerator: undefined, enableJsonResponse: true });
  try {
    await server.connect(transport);
    return await transport.handleRequest(new Request(req.url, { method: "POST", headers: req.headers }), { parsedBody });
  } catch (e) {
    console.error(e);
    return problem(500, "Something went wrong. Please try again.");
  } finally {
    void server.close();
  }
}

/** No open streams and no sessions. The protocol asks for 405 here. */
const onlyPost = () => problem(405, "Please use POST. This address is for AI apps: add it as a connector.", { Allow: "POST" });
export const GET = onlyPost;
export const DELETE = onlyPost;
