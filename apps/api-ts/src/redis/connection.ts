import { Redis } from "ioredis";
import type { Config } from "../config";

export const namespace = (config: Config) => {
  return config.REDIS_NAMESPACE ?? "freshphones-local";
};

export const streamKey = (config: Config) => {
  return `${namespace(config)}:changes`;
};

export const heartbeatKey = (config: Config) => {
  return `${namespace(config)}:worker-heartbeat`;
};

/** Producers fail quickly; consumers reconnect indefinitely. Never log connection URLs/errors. */
export function redisConnection(
  config: Config,
  consumer = false,
  commandTimeout?: number,
) {
  if (!config.REDIS_URL) {
    throw new Error("Configure REDIS_URL to run Redis services.");
  }

  const redis = new Redis(config.REDIS_URL, {
    maxRetriesPerRequest: consumer ? null : 1,
    enableOfflineQueue: consumer,
    connectTimeout: 3000,
    ...(commandTimeout && {
      commandTimeout,
      socketTimeout: commandTimeout * 2,
      autoResendUnfulfilledCommands: false,
    }),
    retryStrategy: (times) => {
      return Math.min(times * 250, 3000);
    },
  });

  redis.on("error", () => {});

  return redis;
}
