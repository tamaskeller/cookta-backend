import { createContainer } from "./container";
import { env } from "./infrastructure/config/env";
import { createLogger } from "./infrastructure/logging/logger";

async function main() {
  const { app, logger, dataSource, cache } = createContainer(env);

  await dataSource.initialize();
  logger.info("Connected to PostgreSQL");
  await cache.connect();

  const server = app.listen(env.port, () => {
    logger.info(`Cookta backend listening on http://localhost:${env.port}`);
  });

  const shutdown = async () => {
    server.close();
    await cache.disconnect();
    await dataSource.destroy();
    process.exit(0);
  };
  process.on("SIGINT", shutdown);
  process.on("SIGTERM", shutdown);
}

main().catch((error) => {
  // The container's logger may not exist yet, so this one is created here.
  const logger = createLogger({ level: "info", pretty: env.nodeEnv === "development" });
  logger.fatal(`The server couldn't start: ${describe(error)}`);
  if ((error as { code?: string }).code === "ECONNREFUSED") {
    logger.info("Is the database running? Start it with: docker compose up -d");
  }
  process.exitCode = 1;
});

/** A refused connection is an AggregateError with an empty message; its causes say what failed. */
function describe(error: unknown): string {
  if (error instanceof AggregateError) return error.errors.map(describe).join("; ") || "connection failed";
  if (error instanceof Error) return error.message || error.name;
  return String(error);
}
