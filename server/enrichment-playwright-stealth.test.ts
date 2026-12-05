import { afterEach, describe, expect, it, vi } from "vitest";
import {
  attachPlaywrightSsrfGuard,
  canPlaywrightStealthFetch,
  getPlaywrightStealthBudget,
  isPlaywrightStealthEnabled,
  playwrightStealthFetch,
  resetPlaywrightStealthBudget,
} from "../scripts/enrichment-playwright-stealth.mjs";

describe("enrichment playwright stealth", () => {
  afterEach(() => {
    delete process.env.REVIEW_ENRICHMENT_PLAYWRIGHT_STEALTH;
    delete process.env.REVIEW_ENRICHMENT_PLAYWRIGHT_STEALTH_MAX_PER_JOB;
    resetPlaywrightStealthBudget({ max: 3 });
  });

  it("respects REVIEW_ENRICHMENT_PLAYWRIGHT_STEALTH=0", () => {
    process.env.REVIEW_ENRICHMENT_PLAYWRIGHT_STEALTH = "0";
    expect(isPlaywrightStealthEnabled()).toBe(false);
    expect(canPlaywrightStealthFetch()).toBe(false);
  });

  it("enforces per-job budget when enabled", () => {
    process.env.REVIEW_ENRICHMENT_PLAYWRIGHT_STEALTH = "1";
    resetPlaywrightStealthBudget({ max: 2 });
    expect(getPlaywrightStealthBudget().max).toBe(2);
    // Deps are installed in this workspace — enabled should load.
    expect(isPlaywrightStealthEnabled()).toBe(true);
    expect(canPlaywrightStealthFetch()).toBe(true);

    resetPlaywrightStealthBudget({ max: 0 });
    expect(canPlaywrightStealthFetch()).toBe(false);
  });

  it("refuses playwrightStealthFetch without assertSafeUrl", async () => {
    process.env.REVIEW_ENRICHMENT_PLAYWRIGHT_STEALTH = "1";
    resetPlaywrightStealthBudget({ max: 3 });
    await expect(
      playwrightStealthFetch("https://example.com/review"),
    ).rejects.toThrow(/assertSafeUrl/i);
  });

  it("aborts requests whose URL fails assertSafeUrl (redirect hop SSRF)", async () => {
    const decisions: Array<{ url: string; action: "continue" | "abort" }> = [];
    let handler: ((route: {
      request: () => { url: () => string };
      continue: () => Promise<void>;
      abort: (reason?: string) => Promise<void>;
    }) => Promise<void>) | null = null;

    const context = {
      route: vi.fn(async (_pattern: string, fn: typeof handler) => {
        handler = fn;
      }),
    };

    const assertSafeUrl = vi.fn(async (url: string) => {
      if (url.includes("169.254.169.254") || url.includes("127.0.0.1")) {
        throw new Error(`blocked host: ${url}`);
      }
    });

    await attachPlaywrightSsrfGuard(context as never, assertSafeUrl);
    expect(handler).toBeTypeOf("function");

    const continueSafe = {
      request: () => ({ url: () => "https://reviews.example/product" }),
      continue: vi.fn(async () => {
        decisions.push({ url: "https://reviews.example/product", action: "continue" });
      }),
      abort: vi.fn(async () => {
        decisions.push({ url: "https://reviews.example/product", action: "abort" });
      }),
    };
    await handler!(continueSafe);
    expect(continueSafe.continue).toHaveBeenCalledOnce();
    expect(continueSafe.abort).not.toHaveBeenCalled();

    const abortMeta = {
      request: () => ({ url: () => "http://169.254.169.254/latest/meta-data/" }),
      continue: vi.fn(async () => {
        decisions.push({ url: "http://169.254.169.254/latest/meta-data/", action: "continue" });
      }),
      abort: vi.fn(async () => {
        decisions.push({ url: "http://169.254.169.254/latest/meta-data/", action: "abort" });
      }),
    };
    await handler!(abortMeta);
    expect(abortMeta.abort).toHaveBeenCalledWith("blockedbyclient");
    expect(abortMeta.continue).not.toHaveBeenCalled();

    expect(decisions).toEqual([
      { url: "https://reviews.example/product", action: "continue" },
      { url: "http://169.254.169.254/latest/meta-data/", action: "abort" },
    ]);
  });
});
