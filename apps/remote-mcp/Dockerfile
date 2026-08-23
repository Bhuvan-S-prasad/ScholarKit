# ==============================================================================
# ScholarKit Remote MCP Server (apps/remote-mcp) Multi-Stage Dockerfile
# ==============================================================================

# Stage 1: Dependencies & Prisma Generation
FROM oven/bun:1 AS builder

WORKDIR /app

# Copy monorepo manifests
COPY package.json tsconfig.json ./
COPY pnpm-workspace.yaml* bun.lock* ./

# Copy packages and apps source trees
COPY packages ./packages
COPY apps/remote-mcp ./apps/remote-mcp

# Install workspace dependencies
RUN bun install

# Generate Prisma database client
RUN cd packages/db && bun run generate

# Stage 2: Lean Production Runtime Image
FROM oven/bun:1-slim AS runner

WORKDIR /app

ENV NODE_ENV=production
ENV PORT=3000

# Copy entire prepared workspace with generated clients
COPY --from=builder /app /app

# Expose HTTP / SSE Service Port
EXPOSE 3000

# Health check
HEALTHCHECK --interval=30s --timeout=5s --start-period=10s --retries=3 \
  CMD curl -f http://localhost:3000/health || exit 1

# Start Hono Remote MCP Server
CMD ["bun", "run", "apps/remote-mcp/src/index.ts"]
