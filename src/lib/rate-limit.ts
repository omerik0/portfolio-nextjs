import { Redis } from "@upstash/redis";

export const MESSAGES_PER_HOUR = 10;
const ONE_HOUR_IN_SECONDS = 60 * 60;

/** The two database commands the counter needs. Tests pass a fake in-memory one. */
export type CounterStore = {
  incr: (key: string) => Promise<number>;
  expire: (key: string, seconds: number, option: "NX") => Promise<0 | 1>;
};

/**
 * Adds one to the visitor's message count and says whether they are still under the limit.
 * The count is deleted one hour after the visitor's first message.
 */
export async function isAllowed(ip: string, store: CounterStore): Promise<boolean> {
  const key = `chat:${ip}`;
  const count = await store.incr(key);
  // "NX" sets the one-hour timer only if there isn't one yet,
  // so new messages don't push the hour back.
  await store.expire(key, ONE_HOUR_IN_SECONDS, "NX");
  return count <= MESSAGES_PER_HOUR;
}

/** The visitor's address. On Vercel it is in x-forwarded-for; on your own computer there is none. */
export function getVisitorIp(request: Request): string {
  const forwarded = request.headers.get("x-forwarded-for");
  const first = forwarded?.split(",")[0]?.trim();
  return first || "local";
}

let redis: Redis | undefined;

/** Reads UPSTASH_REDIS_REST_URL and UPSTASH_REDIS_REST_TOKEN from the environment. */
function getStore(): CounterStore {
  redis ??= Redis.fromEnv();
  return redis;
}

export async function checkRateLimit(request: Request): Promise<boolean> {
  return isAllowed(getVisitorIp(request), getStore());
}
