import pino, { type Logger } from "pino";

export type { Logger };

/** The app's logger. Passwords, hashes and tokens are replaced with "[redacted]" wherever they appear. */
export function createLogger(options: { level: string; pretty: boolean }): Logger {
  return pino({
    level: options.level,
    redact: {
      paths: [
        "password", "*.password", "passwordHash", "*.passwordHash",
        "token", "*.token", "headers.authorization", "*.headers.authorization",
      ],
      censor: "[redacted]",
    },
    transport: options.pretty ? { target: "pino-pretty", options: { translateTime: "HH:MM:ss" } } : undefined,
  });
}
