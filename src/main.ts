import { env } from "./config/env.ts";
import { logger } from "./infrastructure/logging/logger.ts";
import { app } from "./index.ts";

const server = app.listen(env.PORT, () => {
  logger.info(
    { event: "server.started", port: env.PORT, url: `http://localhost:${env.PORT}` },
    "CodePrep API is listening",
  );
});

server.on("error", (error) => {
  logger.fatal({ event: "server.error", err: error }, "CodePrep API failed to start");
});
