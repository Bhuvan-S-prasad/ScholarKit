import { Context, Next } from "hono";

/**
 * Authentication middleware for remote MCP clients.
 * Validates incoming requests against MCP_API_KEY, CLERK_SECRET_KEY, or AUTH_SECRET.
 */
export async function mcpAuthMiddleware(c: Context, next: Next) {
  const expectedApiKey =
    process.env.MCP_API_KEY ||
    process.env.AUTH_SECRET ||
    process.env.CLERK_SECRET_KEY;

  // In development mode with no configured API key, allow access with a warning
  if (!expectedApiKey) {
    if (process.env.NODE_ENV === "production") {
      return c.json(
        {
          error: "Unauthorized",
          message: "MCP server requires MCP_API_KEY in production mode.",
        },
        401
      );
    }
    return next();
  }

  // Check Authorization header (Bearer <token>) or query parameter (?apiKey=<token>)
  const authHeader = c.req.header("Authorization");
  const queryApiKey = c.req.query("apiKey");

  let providedToken = "";
  if (authHeader && authHeader.startsWith("Bearer ")) {
    providedToken = authHeader.slice(7).trim();
  } else if (authHeader) {
    providedToken = authHeader.trim();
  } else if (queryApiKey) {
    providedToken = queryApiKey.trim();
  }

  if (!providedToken || providedToken !== expectedApiKey) {
    return c.json(
      {
        error: "Unauthorized",
        message: "Invalid or missing MCP authorization token.",
      },
      401
    );
  }

  return next();
}
