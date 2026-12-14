import { describe, expect, it } from "vitest";
import { getVisitorIp, isAllowed, MESSAGES_PER_HOUR, type CounterStore } from "./rate-limit";

/** A fake database that keeps counters in memory, like Upstash would. */
function fakeStore() {
  const counts = new Map<string, number>();
  const timeouts = new Map<string, number>();
  const store: CounterStore = {
    incr: async (key) => {
      const next = (counts.get(key) ?? 0) + 1;
      counts.set(key, next);
      return next;
    },
    expire: async (key, seconds, option) => {
      if (option === "NX" && timeouts.has(key)) return 0;
      timeouts.set(key, seconds);
      return 1;
    },
  };
  return { store, timeouts };
}

function requestFrom(headers: Record<string, string> = {}) {
  return new Request("http://localhost/api/chat", { method: "POST", headers });
}

describe("isAllowed", () => {
  it("allows 10 messages and blocks the 11th from the same visitor", async () => {
    const { store } = fakeStore();
    const results: boolean[] = [];

    for (let i = 0; i < MESSAGES_PER_HOUR + 1; i++) {
      results.push(await isAllowed("1.2.3.4", store));
    }

    expect(results.slice(0, 10)).toEqual(Array(10).fill(true));
    expect(results[10]).toBe(false);
  });

  it("counts different visitors separately", async () => {
    const { store } = fakeStore();
    for (let i = 0; i < MESSAGES_PER_HOUR; i++) await isAllowed("1.2.3.4", store);

    expect(await isAllowed("5.6.7.8", store)).toBe(true);
  });

  it("makes the count expire after one hour", async () => {
    const { store, timeouts } = fakeStore();

    await isAllowed("1.2.3.4", store);

    expect(timeouts.get("chat:1.2.3.4")).toBe(60 * 60);
  });

  it("does not push the hour back with every new message", async () => {
    const { store, timeouts } = fakeStore();
    await isAllowed("1.2.3.4", store);
    timeouts.set("chat:1.2.3.4", 123); // pretend time has passed

    await isAllowed("1.2.3.4", store);

    expect(timeouts.get("chat:1.2.3.4")).toBe(123);
  });
});

describe("getVisitorIp", () => {
  it("reads the visitor's address from the x-forwarded-for header", () => {
    expect(getVisitorIp(requestFrom({ "x-forwarded-for": "1.2.3.4" }))).toBe("1.2.3.4");
  });

  it("takes the first address when there are several", () => {
    expect(getVisitorIp(requestFrom({ "x-forwarded-for": "1.2.3.4, 10.0.0.1" }))).toBe(
      "1.2.3.4",
    );
  });

  it("uses 'local' when there is no header, like on your own computer", () => {
    expect(getVisitorIp(requestFrom())).toBe("local");
  });
});
