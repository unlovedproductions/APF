import { describe, expect, it } from "vitest";
import {
  classifySourceHost,
  competitorEvidenceQueries,
  digistoreEvidenceQueries,
  directReviewSiteCandidates,
  evidenceCoverageFromSources,
  extractCompetitorCandidatesFromHits,
  reviewSiteUrlsFromHits,
  extractCompetitorNamesFromText,
  filterGroundedSignals,
  filterReviewSourcesForAccuracy,
  isAffiliateVideoPitch,
  isMarketplacePlatformReview,
  isProbeTitleSignal,
  isVendorSalesCopy,
  normalizeSuggestedCompetitors,
  looksPhysicalRetailCategory,
  productNameTokenMatch,
  reviewSourcePassesEntityLock,
  shortSearchProductName,
  signalGroundedInText,
  slugifyForReviewUrl,
  sourceHasUsableReviewText,
  substantiveReviewSources,
} from "../scripts/enrichment-source-trust.mjs";

describe("enrichment source trust", () => {
  it("classifies digistore24-app as affiliate noise", () => {
    expect(classifySourceHost("www.digistore24-app.com").tier).toBe("affiliate_noise");
    expect(classifySourceHost("digistore24-app.com").trust_boost).toBeLessThanOrEqual(-30);
  });

  it("classifies expanded affiliate network hosts as noise", () => {
    expect(classifySourceHost("hop.clickbank.net").tier).toBe("affiliate_noise");
    expect(classifySourceHost("jvzoo.com").tier).toBe("affiliate_noise");
    expect(classifySourceHost("warriorplus.com").tier).toBe("affiliate_noise");
    expect(classifySourceHost("buygoods.com").tier).toBe("affiliate_noise");
  });

  it("keeps Sitejabber as review tier with demoted trust after FTC order", () => {
    expect(classifySourceHost("www.sitejabber.com").tier).toBe("review");
    expect(classifySourceHost("sitejabber.com").trust_boost).toBe(0);
    expect(classifySourceHost("trustpilot.com").trust_boost).toBe(20);
    expect(classifySourceHost("reddit.com").trust_boost).toBe(20);
  });

  it("detects vendor sales copy for narrative scrubbing", () => {
    expect(
      isVendorSalesCopy(
        "They've had decades to perfect the methods they will share with you inside their new book.",
      ),
    ).toBe(true);
    expect(
      isVendorSalesCopy("Buyers report mixed results and want clearer refund terms."),
    ).toBe(false);
  });

  it("shortens marketing titles for search queries", () => {
    expect(
      shortSearchProductName(
        "Joseph's Well – Blockbuster Offer From Top Diamond Vendor Book (printed)",
      ),
    ).toBe("Joseph's Well");
    expect(
      shortSearchProductName("Primal Grow Pro - Top Male Enhancement Solution Supplements"),
    ).toBe("Primal Grow Pro");
    expect(shortSearchProductName("CircO2 Nitric Oxide Booster Supplements")).toBe(
      "CircO2 Nitric Oxide Booster Supplements",
    );
  });

  it("builds digistore queries from resolved product name, not marketplace brand", () => {
    const queries = digistoreEvidenceQueries({
      name: "Joseph's Well",
      category: "Health",
      vendor: "Acme",
    });
    expect(queries.some((q) => q.includes('"Joseph\'s Well" review'))).toBe(true);
    expect(queries.every((q) => !/"Digistore24"/.test(q))).toBe(true);
    expect(queries.some((q) => q.includes("site:amazon.com"))).toBe(false);
    expect(queries.length).toBeLessThanOrEqual(12);
    // Open-web queries first — site: filters burn Brave scrape budget faster.
    expect(queries[0]).toContain("review");
    expect(queries[0].startsWith("site:")).toBe(false);
  });

  it("builds direct review-site URL probes from product/vendor slugs", () => {
    const probes = directReviewSiteCandidates({
      name: "Joseph's Well",
      vendor: "Acme Labs",
    });
    expect(probes.length).toBeGreaterThan(0);
    expect(probes.length).toBeLessThanOrEqual(12);
    expect(probes.some((p) => /trustpilot\.com\/search/.test(p.url))).toBe(true);
    expect(probes.findIndex((p) => /trustpilot\.com\/search/.test(p.url)))
      .toBeLessThan(probes.findIndex((p) => /trustpilot\.com\/review\//.test(p.url)));
    expect(probes.some((p) => /sitejabber\.com/.test(p.url))).toBe(true);
    expect(probes.some((p) => /reddit\.com/.test(p.url))).toBe(true);
    expect(slugifyForReviewUrl("Joseph's Well")).toBe("josephs-well");

    const withPrefer = directReviewSiteCandidates(
      { name: "Joseph's Well", vendor: "Acme Labs" },
      {
        max: 12,
        preferUrls: [{ url: "https://www.trustpilot.com/review/josephs-well.com", title: "BU" }],
      },
    );
    expect(withPrefer[0].url).toContain("trustpilot.com/review/josephs-well.com");
    expect(withPrefer[0].raw_json?.direct_probe).toBe(false);
  });

  it("extracts review-host URLs from SERP hits", () => {
    const rows = reviewSiteUrlsFromHits([
      { url: "https://www.trustpilot.com/review/acme.com", title: "Acme reviews", snippet: "3.2" },
      { url: "https://www.example.com/blog", title: "Ignore", snippet: "" },
      { url: "https://www.sitejabber.com/reviews/acme", title: "Sitejabber", snippet: "ok" },
    ]);
    expect(rows.map((r) => r.url)).toEqual([
      "https://www.trustpilot.com/review/acme.com",
      "https://www.sitejabber.com/reviews/acme",
    ]);
  });

  it("caps digistore and competitor query counts", () => {
    const evidence = digistoreEvidenceQueries(
      { name: "CircO2", category: "Nitric Oxide Supplements", vendor: "vendor.example" },
      { maxProduct: 8, maxVendor: 4 },
    );
    expect(evidence.length).toBeLessThanOrEqual(12);
    expect(evidence.filter((q) => q.includes("vendor.example")).length).toBeLessThanOrEqual(4);

    const competitors = competitorEvidenceQueries({ name: "CircO2", category: "Health" }, { max: 2 });
    expect(competitors).toEqual(['"CircO2" vs', '"CircO2" alternative']);
  });

  it("includes retail site queries only for physical/retail categories", () => {
    expect(looksPhysicalRetailCategory("Nitric Oxide Supplements")).toBe(true);
    const queries = digistoreEvidenceQueries(
      {
        name: "CircO2",
        category: "Nitric Oxide Supplements",
      },
      { maxProduct: 16, maxVendor: 0 },
    );
    expect(queries.some((q) => q.includes("site:amazon.com"))).toBe(true);
  });

  it("builds competitor evidence queries", () => {
    const queries = competitorEvidenceQueries({ name: "CircO2", category: "Health" });
    expect(queries[0]).toContain('"CircO2" vs');
    expect(queries.some((q) => q.includes("alternative"))).toBe(true);
  });

  it("normalizeSuggestedCompetitors returns empty instead of synthetic placeholders", () => {
    expect(normalizeSuggestedCompetitors({ name: "CircO2", vendor: "Acme" }, [])).toEqual([]);
    expect(
      normalizeSuggestedCompetitors(
        { name: "CircO2", category: "Health" },
        ["Top Health alternative", "Popular Health competitor", "Budget Health option"],
      ),
    ).toEqual([]);
  });

  it("keeps only allowed competitor candidates when provided", () => {
    expect(
      normalizeSuggestedCompetitors(
        { name: "CircO2", vendor: "Acme" },
        ["NitroMax", "InventedBrand"],
        [{ name: "NitroMax" }],
      ),
    ).toEqual(["NitroMax"]);
  });

  it("does not wipe brief rivals when the allowlist is empty", () => {
    expect(
      normalizeSuggestedCompetitors(
        { name: "CircO2", vendor: "Acme" },
        ["NitroMax Boost", "PureWell Filter"],
        [],
      ),
    ).toEqual(["NitroMax Boost", "PureWell Filter"]);
    expect(
      normalizeSuggestedCompetitors(
        { name: "CircO2", vendor: "Acme" },
        ["NitroMax Boost"],
        null,
      ),
    ).toEqual(["NitroMax Boost"]);
  });

  it("extracts competitor names from vs titles", () => {
    expect(
      extractCompetitorNamesFromText("CircO2 vs NitroMax: which nitric oxide booster?", { name: "CircO2" }),
    ).toContain("NitroMax");
  });

  it("extracts candidates from search hits", () => {
    const candidates = extractCompetitorCandidatesFromHits(
      [
        {
          title: "Joseph's Well vs PureWell Review",
          snippet: "Comparing Joseph's Well or PureWell for buyers",
          url: "https://example.com/vs",
        },
      ],
      { name: "Joseph's Well", vendor: "Book Vendor" },
    );
    expect(candidates.some((c) => /PureWell/i.test(c.name))).toBe(true);
  });

  it("prefers catalog rivals and drops cross-niche catalog names from SERP", () => {
    const fromCatalog = extractCompetitorCandidatesFromHits(
      [],
      { name: "Joseph's Well – Blockbuster Offer From Top Diamond Vendor Book (printed)" },
      { catalogMatches: [{ name: "NEW: The Self-Sufficient Backyard Book (printed)" }] },
    );
    expect(fromCatalog.map((c) => c.name)).toEqual([
      "NEW: The Self-Sufficient Backyard Book (printed)",
    ]);

    const fromSerp = extractCompetitorCandidatesFromHits(
      [{ title: "Serger course vs Advanced Amino Formula Supplements", url: "https://example.com/vs" }],
      { name: "The Number 1 Serger and Overlocker Online Sewing Course" },
      { excludeNames: ["Advanced Amino Formula Supplements"] },
    );
    expect(fromSerp.some((c) => /Amino/i.test(c.name))).toBe(false);

    expect(normalizeSuggestedCompetitors(
      { name: "Joseph's Well – Blockbuster Offer From Top Diamond Vendor Book (printed)" },
      ["Advanced Amino Formula Supplements"],
      [{ name: "NEW: The Self-Sufficient Backyard Book (printed)" }],
    )).toEqual(["NEW: The Self-Sufficient Backyard Book (printed)"]);
  });

  it("extends evidence coverage with independent review flags", () => {
    const emptyProbe = evidenceCoverageFromSources(
      [
        {
          url: "https://www.trustpilot.com/review/example",
          source_type: "review",
          raw_json: { direct_probe: true },
        },
      ],
      { resolved_product_name: "Joseph's Well", has_vendor_material: true },
    );
    expect(emptyProbe.has_independent_review).toBe(false);
    expect(emptyProbe.independent_review_host_hits).toBe(1);

    const coverage = evidenceCoverageFromSources(
      [
        {
          url: "https://www.trustpilot.com/review/josephs-well.com",
          source_type: "review",
          title: "Joseph's Well reviews",
          snippet: "Customers report slow shipping and unclear refund timing after purchase of Joseph's Well.",
          raw_json: {
            content_text: "Joseph's Well buyers report slow shipping and unclear refund timing after purchase. Support took days to reply.",
          },
        },
      ],
      { resolved_product_name: "Joseph's Well", has_vendor_material: true },
    );
    expect(coverage.has_independent_review).toBe(true);
    expect(coverage.has_vendor_material).toBe(true);
    expect(coverage.resolved_product_name).toBe("Joseph's Well");
  });

  it("merges catalog and SERP competitor candidates", () => {
    const candidates = extractCompetitorCandidatesFromHits(
      [
        {
          title: "CircO2 vs NitroMax: which nitric oxide booster?",
          snippet: "CircO2 or NitroMax for gym buyers",
          url: "https://example.com/vs",
        },
      ],
      { name: "CircO2", vendor: "Acme" },
      { catalogMatches: [{ name: "Advanced Amino Formula" }] },
    );
    expect(candidates.some((c) => /Advanced Amino Formula/i.test(c.name))).toBe(true);
    expect(candidates.some((c) => /NitroMax/i.test(c.name))).toBe(true);
  });

  it("sourceHasUsableReviewText rejects empty direct probes", () => {
    expect(isProbeTitleSignal("CircO2 on ScamAdviser")).toBe(true);
    expect(sourceHasUsableReviewText({
      title: "CircO2 on ScamAdviser",
      snippet: "",
      raw_json: { direct_probe: true },
    })).toBe(false);
    expect(sourceHasUsableReviewText({
      title: "Buyer thread",
      snippet: "Customers report refund friction after two weeks of use.",
      raw_json: {},
    })).toBe(true);
    expect(substantiveReviewSources([
      { title: "X on Trustpilot", raw_json: { direct_probe: true } },
      { snippet: "Customers report refund friction after two weeks of use.", raw_json: {} },
    ])).toHaveLength(1);
  });

  it("grounds signals only when text appears in corpus", () => {
    const corpus = "Customers report refund friction after two weeks of use and slow shipping.";
    expect(signalGroundedInText("refund friction after two weeks", corpus)).toBe(true);
    expect(signalGroundedInText("atmospheric water generator miracle", corpus)).toBe(false);
    expect(filterGroundedSignals(
      ["refund friction after two weeks", "invented miracle cure"],
      corpus,
    )).toEqual(["refund friction after two weeks"]);
  });

  it("keeps paraphrased signals that reuse corpus content words", () => {
    const corpus = "Several buyers said shipping was slow and the refund process took weeks to resolve.";
    expect(signalGroundedInText("Slow shipping and a lengthy refund process", corpus)).toBe(true);
    expect(signalGroundedInText("Doctors confirmed reversal of diabetes", corpus)).toBe(false);
  });

  it("rejects sentence-fragment competitor names", () => {
    expect(normalizeSuggestedCompetitors(
      { name: "Self-Sufficient Backyard" },
      ["Maine. The", "PureWell Filter", "AquaTru and"],
    )).toEqual(["PureWell Filter"]);
  });

  it("detects Digistore platform/company reviews as not product evidence", () => {
    expect(isMarketplacePlatformReview({
      url: "https://www.bbb.org/us/profile/digistore24",
      title: "Digistore24 | BBB Business Profile | Better Business Bureau",
    }, "CircO2 Nitric Oxide Booster Supplements")).toBe(true);
    expect(isMarketplacePlatformReview({
      url: "https://www.trustpilot.com/review/www.digistore24.com",
      title: "digistore24 on Trustpilot",
    }, "The Genius Wave Downloads")).toBe(true);
    expect(isMarketplacePlatformReview({
      url: "https://www.trustpilot.com/review/circo2",
      title: "CircO2 Nitric Oxide Booster buyer reviews",
      snippet: "CircO2 Nitric Oxide Booster refund complaints",
    }, "CircO2 Nitric Oxide Booster Supplements")).toBe(false);
  });

  it("detects affiliate YouTube pitches without buyer framing", () => {
    expect(isAffiliateVideoPitch("My affiliate link for CircO2 — earn commission today #ad")).toBe(true);
    expect(
      isAffiliateVideoPitch("Honest review: CircO2 worth it or scam? Refund complaints discussed"),
    ).toBe(false);
  });

  it("entity-locks review sources to resolved product tokens", () => {
    expect(reviewSourcePassesEntityLock(
      {
        title: "Joseph's Well book review",
        snippet: "Printed book buyers discuss shipping",
        raw_json: { content_text: "Joseph's Well is a printed book offer." },
      },
      "Joseph's Well",
    )).toBe(true);
    expect(reviewSourcePassesEntityLock(
      {
        title: "Atmospheric water generator review",
        snippet: "Device pulls water from air",
        raw_json: { content_text: "This water generator unit failed outdoors." },
      },
      "Joseph's Well",
    )).toBe(false);
    // Generic marketplace fluff tokens must not match Advance Auto Parts / dictionaries.
    expect(productNameTokenMatch(
      "Advance Auto Parts: Car Engine Batteries",
      "Advanced Mitochondrial Formula Supplements",
    )).toBe(false);
    expect(productNameTokenMatch(
      "Advanced Mitochondrial Formula Trustpilot search mitochondrial",
      "Advanced Mitochondrial Formula Supplements",
    )).toBe(true);
    expect(productNameTokenMatch("CircO2 nitric oxide booster review", "CircO2")).toBe(true);
  });

  it("filters affiliate video and wrong-entity review sources", () => {
    const filtered = filterReviewSourcesForAccuracy(
      [
        {
          url: "https://www.youtube.com/watch?v=1",
          title: "Promote CircO2 affiliate link #ad earn commission",
          snippet: "",
          raw_json: { content_text: "click my affiliate link" },
        },
        {
          url: "https://www.trustpilot.com/review/wrong",
          title: "Water generator",
          snippet: "pulls moisture from air",
          raw_json: { content_text: "Atmospheric water generator unit review body text goes here with enough characters." },
        },
        {
          url: "https://www.trustpilot.com/review/circ",
          title: "CircO2 review",
          snippet: "Buyers mention CircO2 nitric oxide results",
          raw_json: { content_text: "CircO2 buyers mention mixed nitric oxide results after four weeks of use in this long review body." },
        },
      ],
      "CircO2",
    );
    expect(filtered).toHaveLength(1);
    expect(filtered[0].url).toContain("trustpilot.com/review/circ");
  });
});
