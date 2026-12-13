import { createContainer } from "./container";
import { env } from "./infrastructure/config/env";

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
  // The logger may not exist yet (for example, a missing environment variable).
  console.error("The server couldn't start:", error instanceof Error ? error.message : error);
  process.exit(1);
});
