import type { RequestHandler } from "express";
import type { Logger } from "../../infrastructure/logging/logger";

/** Logs each request when its response is finished: method, path, status, duration. Never bodies or headers. */
export function requestLogger(logger: Logger): RequestHandler {
  return (req, res, next) => {
    const started = process.hrtime.bigint();
    res.on("finish", () => {
      const durationMs = Number(process.hrtime.bigint() - started) / 1e6;
      logger.info(
        { method: req.method, path: req.originalUrl.split("?")[0], status: res.statusCode, durationMs: Math.round(durationMs) },
        "request",
      );
    });
    next();
  };
}
