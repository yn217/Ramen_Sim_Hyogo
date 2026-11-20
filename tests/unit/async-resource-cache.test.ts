import { describe, expect, it, vi } from "vitest";
import { createAsyncResourceCache } from "../../src/ui/cooking/async-resource-cache.js";

describe("async resource cache", () => {
  it("shares an in-flight load and reuses the successful resource", async () => {
    let resolve!: (value: string) => void;
    const load = vi.fn(() => new Promise<string>((done) => { resolve = done; }));
    const get = createAsyncResourceCache(load);

    const first = get("bowl.png");
    const second = get("bowl.png");
    expect(second).toBe(first);
    expect(load).toHaveBeenCalledTimes(1);

    resolve("texture");
    await expect(first).resolves.toBe("texture");
    await expect(get("bowl.png")).resolves.toBe("texture");
    expect(load).toHaveBeenCalledTimes(1);
  });

  it("retries a failed load rather than retaining a poisoned cache entry", async () => {
    const load = vi.fn<() => Promise<string>>()
      .mockRejectedValueOnce(new Error("temporary failure"))
      .mockResolvedValueOnce("recovered");
    const get = createAsyncResourceCache(load);

    await expect(get("noodle.png")).rejects.toThrow("temporary failure");
    await expect(get("noodle.png")).resolves.toBe("recovered");
    expect(load).toHaveBeenCalledTimes(2);
  });
});
