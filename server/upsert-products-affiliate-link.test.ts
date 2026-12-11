import { describe, expect, it } from "vitest";
import { resolveAffiliateLinkForUpsert } from "./db";

describe("resolveAffiliateLinkForUpsert", () => {
  it("keeps the stored affiliate CTA when the refresh omits the link", () => {
    const existing = "https://www.checkout-ds24.com/redir/1234/aff";
    expect(resolveAffiliateLinkForUpsert("", existing)).toBe(existing);
    expect(resolveAffiliateLinkForUpsert("   ", existing)).toBe(existing);
    expect(resolveAffiliateLinkForUpsert(null, existing)).toBe(existing);
    expect(resolveAffiliateLinkForUpsert(undefined, existing)).toBe(existing);
  });

  it("accepts a non-empty incoming affiliate link", () => {
    const next = "https://click.linksynergy.com/fs-bin/click?id=new";
    expect(
      resolveAffiliateLinkForUpsert(next, "https://example.com/old"),
    ).toBe(next);
  });

  it("trims whitespace on an incoming affiliate link", () => {
    expect(
      resolveAffiliateLinkForUpsert("  https://example.com/buy  ", ""),
    ).toBe("https://example.com/buy");
  });
});
