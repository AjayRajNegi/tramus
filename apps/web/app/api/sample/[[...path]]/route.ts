/**
 * A tiny built-in API for onboarding ("Try a sample request"). Same origin as
 * the editor, so it works with or without the extension.
 *
 *   GET  /api/sample            index of routes
 *   GET  /api/sample/users      list of users
 *   GET  /api/sample/users/:id  one user, or 404
 *   *    anything else          echoes the method, query and body back
 */

const USERS = [
  { email: "ada@example.com", id: 1, name: "Ada Lovelace", role: "admin" },
  { email: "alan@example.com", id: 2, name: "Alan Turing", role: "editor" },
  { email: "grace@example.com", id: 3, name: "Grace Hopper", role: "viewer" },
];

type Context = { params: Promise<{ path?: string[] }> };

const json = (data: unknown, status = 200) =>
  Response.json(data, {
    headers: { "Cache-Control": "no-store" },
    status,
  });

async function echo(request: Request, path: string[]) {
  const url = new URL(request.url);
  const body = request.body ? await request.text() : "";
  let parsed: unknown = body;
  try {
    parsed = body ? JSON.parse(body) : null;
  } catch {
    // not JSON: echo the text as-is
  }
  return json({
    body: parsed,
    method: request.method,
    path: `/${path.join("/")}`,
    query: Object.fromEntries(url.searchParams),
  });
}

export async function GET(request: Request, { params }: Context) {
  const path = (await params).path ?? [];
  const [resource, id, ...rest] = path;

  if (!resource) {
    return json({
      message: "Tramus sample API",
      routes: ["GET /users", "GET /users/:id", "* /echo"],
    });
  }
  if (resource === "users" && rest.length === 0) {
    if (id === undefined) return json(USERS);
    const user = USERS.find((u) => String(u.id) === id);
    return user ? json(user) : json({ error: "User not found" }, 404);
  }
  return echo(request, path);
}

const echoHandler = async (request: Request, { params }: Context) =>
  echo(request, (await params).path ?? []);

export const POST = echoHandler;
export const PUT = echoHandler;
export const PATCH = echoHandler;
export const DELETE = echoHandler;
