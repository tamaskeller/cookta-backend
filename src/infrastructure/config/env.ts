import { existsSync } from "node:fs";

// Reads `.env` (if there is one) into process.env, using Node's built-in loader.
if (existsSync(".env")) process.loadEnvFile(".env");

function required(name: string): string {
  const value = process.env[name];
  if (!value) throw new Error(`The environment variable ${name} is missing. Copy .env.example to .env and fill it in.`);
  return value;
}

function optional(name: string, fallback: string): string {
  return process.env[name] || fallback;
}

/** All configuration, read once from the environment. Secrets live only here, never in the code. */
export const env = {
  port: Number(optional("PORT", "3000")),
  nodeEnv: optional("NODE_ENV", "development"),
  corsOrigin: optional("CORS_ORIGIN", "http://localhost:3000"),
  logLevel: optional("LOG_LEVEL", "info"),
  db: {
    host: required("DB_HOST"),
    port: Number(optional("DB_PORT", "5433")),
    user: required("DB_USER"),
    password: required("DB_PASSWORD"),
    name: required("DB_NAME"),
  },
  redisUrl: required("REDIS_URL"),
  jwt: {
    secret: required("JWT_SECRET"),
    expiresIn: optional("JWT_EXPIRES_IN", "1h"),
  },
  smtp: {
    host: optional("SMTP_HOST", "smtp.ethereal.email"),
    port: Number(optional("SMTP_PORT", "587")),
    user: process.env.SMTP_USER ?? "",
    pass: process.env.SMTP_PASS ?? "",
    from: optional("MAIL_FROM", "Cookta <no-reply@cookta.test>"),
  },
  mealDbBaseUrl: optional("MEALDB_BASE_URL", "https://www.themealdb.com/api/json/v1/1"),
};

export type Env = typeof env;
