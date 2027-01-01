import pino from "pino";
import { env } from "../config/env.js";

const resolvedLevel =
  env.NODE_ENV === "test" && process.env.LOG_LEVEL === undefined
    ? "silent"
    : env.LOG_LEVEL;

export const logger = pino({
  level: resolvedLevel,
  base: {
    env: env.NODE_ENV,
    service: "suitcase-shop-server",
  },
  redact: {
    paths: [
      "req.headers.authorization",
      "req.headers.cookie",
      'res.headers["set-cookie"]',
      "*.password",
      "*.refreshToken",
      "*.token",
      "*.tokenHash",
    ],
    censor: "[REDACTED]",
  },
  ...(env.NODE_ENV === "development"
    ? {
        transport: {
          target: "pino-pretty",
          options: {
            colorize: true,
            translateTime: "SYS:standard",
            ignore: "pid,hostname",
          },
        },
      }
    : {}),
});