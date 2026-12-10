export const SERIES_NAMES = {
  worth_it_or_waste: "Worth It or Waste?",
  elimination: "Elimination Round",
  vs_battle: "VS Battle",
  budget_challenge: "Budget Challenge",
  honest_review: "Honest Review",
  standard: "Product Review",
};

const RETAILERS = new Set(["amazon.com", "walmart.com", "target.com", "bestbuy.com", "costco.com", "homedepot.com"]);
const REVIEW_SITES = new Set(["trustpilot.com", "reddit.com"]);
const LOW_TRUST_REVIEW_SITES = new Set(["sitejabber.com"]);
const SCAM_ADVISORS = new Set(["scamadvisor.com", "scam-detector.com", "bbb.org"]);
const AFFILIATE_NOISE_HOSTS = new Set([
  "digistore24-app.com",
  "digistore24-static.com",
  "clickbank.com",
  "hop.clickbank.net",
  "jvzoo.com",
  "warriorplus.com",
  "paykickstart.com",
  "buygoods.com",
  "gurullc.com",
]);

const AFFILIATE_META_RE = /commission rate|earn commission|\d+%\s*commission|affiliates? are seeing|\bepc\b|average epcs?|promoting this|promote now|promote advanced|keyword.?bidding|keywords cannot include|compliance guidelines|dashboard\s+marketplace\s+analytics|skip to (?:main )?content|digistore24 promote|marketplace analytics sales|you will not get paid any commissions?|review legal (?:terms|notice)|privacy policy terms & conditions|jv\b|upsells? with \d+%\s*commission/i;
const SYNTHETIC_COMPETITOR_RE = /^(top|popular|budget)\s+.+\s+(alternative|competitor|option)$/i;

function matchesDomain(host, domains) {
  return [...domains].some(domain => host === domain || host.endsWith(`.${domain}`));
}

function quoted(value) {
  return `"${String(value || "").replace(/"/g, "").trim()}"`;
}

/** Shorten marketing titles for search queries only (keep full name for briefs). */
export function shortSearchProductName(name, maxLen = 40) {
  const text = String(name || "").replace(/\s+/g, " ").trim();
  if (!text) return "";
  if (text.length <= maxLen) return text;

  const beforeDelimiter = text.split(/\s+[–—|:]\s+|\s+-\s+/)[0].trim();
  if (beforeDelimiter.length >= 3 && beforeDelimiter.length <= maxLen) {
    return beforeDelimiter;
  }
  if (beforeDelimiter.length > maxLen) {
    const tokens = beforeDelimiter.split(/\s+/).filter(Boolean);
    let out = "";
    for (let i = 0; i < Math.min(5, tokens.length); i++) {
      const next = out ? `${out} ${tokens[i]}` : tokens[i];
      if (i >= 2 && next.length > maxLen) break;
      out = next;
    }
    return out.slice(0, maxLen).trim() || beforeDelimiter.slice(0, maxLen).trim();
  }

  const tokens = text.split(/\s+/).filter(Boolean);
  let out = "";
  for (let i = 0; i < Math.min(5, tokens.length); i++) {
    const next = out ? `${out} ${tokens[i]}` : tokens[i];
    if (i >= 2 && next.length > maxLen) break;
    out = next;
  }
  return out.slice(0, maxLen).trim() || text.slice(0, maxLen).trim();
}

export function looksPhysicalRetailCategory(category) {
  return /\b(supplements?|vitamins?|capsules?|pills?|powder|cream|oil|device|gadget|apparel|clothing|shoes?|books?|print(?:ed)?|physical|retail|grocery|food|beauty|skincare|fitness.?gear)\b/i
    .test(String(category || ""));
}

export function classifySourceHost(host) {
  const normalized = String(host || "").toLowerCase().replace(/^www\./, "");
  if (matchesDomain(normalized, AFFILIATE_NOISE_HOSTS)) {
    return { source_type: "web", trust_boost: -30, tier: "affiliate_noise" };
  }
  if (matchesDomain(normalized, RETAILERS)) return { source_type: "retailer", trust_boost: 25, tier: "retailer" };
  if (matchesDomain(normalized, LOW_TRUST_REVIEW_SITES)) {
    return { source_type: "review", trust_boost: 0, tier: "review" };
  }
  if (matchesDomain(normalized, REVIEW_SITES)) return { source_type: "review", trust_boost: 20, tier: "review" };
  if (matchesDomain(normalized, SCAM_ADVISORS)) return { source_type: "scam_advisor", trust_boost: 30, tier: "scam_advisor" };
  if (matchesDomain(normalized, new Set(["youtube.com", "youtu.be"]))) {
    return { source_type: "web", trust_boost: 10, tier: "video" };
  }
  if (/clickbank|jvzoo|warriorplus|promolink|\bhop\.|affiliate|paykickstart|buygoods|cbengine|maxweb|everflow/.test(normalized)) {
    return { source_type: "web", trust_boost: -25, tier: "affiliate_noise" };
  }
  return { source_type: "web", trust_boost: 0, tier: "web" };
}

export function evidenceCoverageFromSources(sources = [], options = {}) {
  const by_type = {};
  const by_tier = {};
  let has_independent_review = false;
  let has_vendor_material = Boolean(options.has_vendor_material);
  let independent_review_host_hits = 0;

  for (const source of sources) {
    const host = (() => {
      try { return new URL(source.url || "").hostname.replace(/^www\./, ""); } catch { return source.source_name || ""; }
    })();
    const classified = classifySourceHost(host);
    const sourceType = source.source_type || classified.source_type;
    by_type[sourceType] = (by_type[sourceType] || 0) + 1;
    by_tier[classified.tier] = (by_tier[classified.tier] || 0) + 1;

    if (sourceType === "vendor" || classified.tier === "vendor") has_vendor_material = true;
    if (
      sourceType !== "vendor"
      && ["review", "scam_advisor", "video"].includes(classified.tier)
    ) {
      independent_review_host_hits += 1;
      const resolvedName = options.resolved_product_name || options.productName || "";
      // Empty probes, Digistore marketplace reviews, and wrong-entity pages do not count.
      if (
        sourceHasUsableReviewText(source, options)
        && !isMarketplacePlatformReview(source, resolvedName)
        && (!resolvedName || reviewSourcePassesEntityLock(source, resolvedName, options))
      ) {
        has_independent_review = true;
      }
    }
  }

  return {
    source_count: sources.length,
    by_type,
    by_tier,
    has_retailer: Boolean(by_type.retailer),
    has_scam_advisor: Boolean(by_type.scam_advisor),
    has_independent_review,
    independent_review_host_hits,
    has_vendor_material,
    resolved_product_name: options.resolved_product_name || "",
  };
}

export function seriesNameForStyle(style) {
  return SERIES_NAMES[String(style || "").toLowerCase()] || SERIES_NAMES.honest_review;
}

export function digistoreEvidenceQueries(product = {}, options = {}) {
  const maxProduct = Math.max(1, Number(options.maxProduct ?? 4));
  const maxVendor = Math.max(0, Number(options.maxVendor ?? 2));
  const name = quoted(product.name);
  const vendor = product.vendor ? quoted(product.vendor) : "";
  const includeRetail = looksPhysicalRetailCategory(product.category);
  // Prefer high-signal review hosts first; retail sites only when category looks physical.
  const productQueries = [
    `${name} review`,
    `${name} complaints`,
    `${name} scam`,
    `${name} refund`,
    `site:trustpilot.com ${name}`,
    `site:reddit.com ${name}`,
    `site:youtube.com ${name} review`,
    `${name} price`,
    `site:sitejabber.com ${name}`,
    `site:bbb.org ${name}`,
    `site:scamadvisor.com ${name}`,
    `site:scam-detector.com ${name}`,
    `${name} worth it`,
    product.category && !/digistore24?\s*marketplace/i.test(String(product.category))
      ? `${name} ${quoted(product.category)} review`
      : "",
    ...(includeRetail
      ? [
        `site:amazon.com ${name}`,
        `site:walmart.com ${name}`,
        `site:target.com ${name}`,
        `site:bestbuy.com ${name}`,
      ]
      : []),
  ].filter(Boolean);
  const vendorQueries = vendor && vendor !== '""' ? [
    `site:bbb.org ${vendor}`,
    `site:trustpilot.com ${vendor}`,
    `${vendor} scam`,
    `${vendor} complaints`,
  ] : [];
  return [
    ...productQueries.slice(0, maxProduct),
    ...vendorQueries.slice(0, maxVendor),
  ];
}

export function digistoreVendorQueries(vendor, options = {}) {
  const max = Math.max(0, Number(options.max ?? 4));
  const raw = String(vendor || "").trim();
  if (!raw || /digistore24?/i.test(raw)) return [];
  const name = quoted(raw);
  if (name === '""') return [];
  return [
    `site:bbb.org ${name}`,
    `site:trustpilot.com ${name}`,
    `site:scamadvisor.com ${name}`,
    `site:scam-detector.com ${name}`,
    `site:sitejabber.com ${name}`,
    `${name} complaints`,
    `${name} scam`,
    `${name} reviews`,
  ].slice(0, max);
}

export function competitorEvidenceQueries(product = {}, options = {}) {
  const max = Math.max(1, Number(options.max ?? 5));
  const name = quoted(product.name);
  if (name === '""') return [];
  const category = String(product.category || "").trim();
  const queries = [
    `${name} vs`,
    `${name} alternative`,
    `best alternative to ${name}`,
    `${name} or`,
  ];
  if (category && !/digistore24?\s*marketplace/i.test(category)) {
    queries.push(`${quoted(category)} alternatives`);
  }
  return queries.slice(0, max);
}

function cleanCompetitorName(value) {
  return String(value || "")
    .replace(/[|•·].*$/, "")
    .replace(/\s+/g, " ")
    .trim()
    .replace(/^[-:–—]+|[-:–—]+$/g, "")
    .slice(0, 80);
}

function isMarketplaceOrSyntheticCompetitor(name) {
  const text = cleanCompetitorName(name);
  if (!text) return true;
  if (/^(digistore24?|marketplace)$/i.test(text)) return true;
  if (SYNTHETIC_COMPETITOR_RE.test(text)) return true;
  if (/^(top|popular|budget)\b/i.test(text) && /\b(alternative|competitor|option)\b/i.test(text)) return true;
  return false;
}

function stripSubjectProduct(candidate, productName) {
  const subject = cleanCompetitorName(productName).toLowerCase();
  let text = cleanCompetitorName(candidate);
  if (!subject || !text) return text;
  const re = new RegExp(subject.replace(/[.*+?^${}()|[\]\\]/g, "\\$&"), "ig");
  text = text.replace(re, "").replace(/\s+/g, " ").trim();
  return text.replace(/^(vs|or|and|to|for|with)\s+/i, "").replace(/\s+(vs|or|and)$/i, "").trim();
}

const COMPETITOR_STOPWORD_TAIL_RE = /\b(the|a|an|and|or|for|with|from|of|to|in|on|is|its|this|that|these|those|my|our|your)$/i;

function looksLikeProductPhrase(name) {
  const cleaned = cleanCompetitorName(name);
  const words = cleaned.split(/\s+/).filter(Boolean);
  if (words.length < 1 || words.length > 6) return false;
  if (words.every(w => w.length <= 2)) return false;
  if (/^(best|top|alternatives?|review|reviews|scam|complaints?|texas|california|amazon|google|facebook|youtube)$/i.test(cleaned)) {
    return false;
  }
  // Sentence fragments ("Maine. The", "works. Users") are not product names.
  if (/[.!?]\s/.test(cleaned)) return false;
  if (COMPETITOR_STOPWORD_TAIL_RE.test(cleaned)) return false;
  // Single common nouns / place-like tokens are almost never buyer-facing rivals.
  if (words.length === 1) {
    if (cleaned.length < 5) return false;
    if (/^[A-Z][a-z]+$/.test(cleaned) && cleaned.length <= 8) return false;
    // Allow branded tokens like CircO2 / NitroMax.
    if (!/[0-9]|[A-Z]{2}|[a-z][A-Z]/.test(cleaned)) return false;
  }
  return /[A-Za-z]/.test(cleaned);
}

/** Extract competitor name phrases from a single title/snippet. */
export function extractCompetitorNamesFromText(text, product = {}) {
  const hay = String(text || "");
  const productName = String(product.name || "").trim();
  const found = [];

  const patterns = [
    /([A-Z][\w'&.-]*(?:\s+[A-Z][\w'&.-]*){0,5})\s+vs\.?\s+([A-Z][\w'&.-]*(?:\s+[A-Z][\w'&.-]*){0,5})/g,
    /([A-Z][\w'&.-]*(?:\s+[A-Z][\w'&.-]*){0,5})\s+or\s+([A-Z][\w'&.-]*(?:\s+[A-Z][\w'&.-]*){0,5})/g,
    /alternatives?\s+to\s+[^=:\-–—]+[=:\-–—]\s*([^.!?\n]+)/gi,
    /best\s+[^.!?\n]{0,40}?alternatives?\s*[:\-–—]?\s*([^.!?\n]+)/gi,
  ];

  for (const re of patterns) {
    re.lastIndex = 0;
    let match;
    while ((match = re.exec(hay)) !== null) {
      const chunks = match.slice(1).flatMap((part) => String(part || "").split(/,|\/|&|;|\band\b/i));
      for (const chunk of chunks) {
        const stripped = stripSubjectProduct(chunk, productName);
        if (looksLikeProductPhrase(stripped) && !isMarketplaceOrSyntheticCompetitor(stripped)) {
          found.push(cleanCompetitorName(stripped));
        }
      }
    }
  }

  return found;
}

export function extractCompetitorCandidatesFromHits(hits = [], product = {}, options = {}) {
  const vendor = String(product.vendor || options.vendor || "").trim().toLowerCase();
  const productName = String(product.name || "").trim().toLowerCase();
  const exclude = new Set(
    (options.excludeNames || [])
      .map((n) => cleanCompetitorName(n).toLowerCase())
      .filter(Boolean),
  );
  const seen = new Set();
  const out = [];

  const push = (name, source_url = "", { fromCatalog = false } = {}) => {
    const cleaned = cleanCompetitorName(name);
    const key = cleaned.toLowerCase();
    if (!cleaned || seen.has(key)) return;
    if (vendor && key === vendor) return;
    if (productName && key === productName) return;
    if (isMarketplaceOrSyntheticCompetitor(cleaned)) return;
    if (!fromCatalog && exclude.has(key)) return;
    if (!fromCatalog && !looksLikeProductPhrase(cleaned)) return;
    seen.add(key);
    out.push(source_url ? { name: cleaned, source_url } : { name: cleaned });
  };

  for (const row of options.catalogMatches || []) {
    push(row.name || row, "", { fromCatalog: true });
  }

  for (const hit of hits) {
    const hay = `${hit.title || ""} ${hit.snippet || ""}`;
    for (const name of extractCompetitorNamesFromText(hay, product)) {
      push(name, hit.url || "");
    }
  }

  for (const material of options.vendorMaterials || []) {
    const blocks = material?.structured_blocks || {};
    const compareText = [
      material?.title,
      material?.content_text,
      ...(blocks.objections || []),
      ...(blocks.benefits || []),
    ].filter(Boolean).join(" ");
    if (!/\b(vs\.?|versus|compare|alternative)/i.test(compareText)) continue;
    for (const name of extractCompetitorNamesFromText(compareText, product)) {
      push(name, material.source_url || "");
    }
  }

  return out.slice(0, 8);
}

export function normalizeSuggestedCompetitors(product, competitors, allowedCandidates = null) {
  const vendor = String(product.vendor || "").trim().toLowerCase();
  const productName = String(product.name || "").trim().toLowerCase();
  // Empty array must NOT act as a hard allowlist — finalizeBrief / workers often
  // pass [] when no catalog rivals were found; treating that as "allow nothing"
  // wipes stored / LLM suggested competitors on every re-enrich.
  const allowedList = Array.isArray(allowedCandidates)
    ? allowedCandidates
      .map((c) => cleanCompetitorName(typeof c === "string" ? c : c?.name))
      .filter(Boolean)
    : [];
  const allowed = allowedList.length
    ? new Set(allowedList.map((c) => c.toLowerCase()))
    : null;

  const fromBrief = (Array.isArray(competitors) ? competitors : [])
    .map((c) => cleanCompetitorName(typeof c === "string" ? c : c?.name))
    .filter(Boolean);
  const merged = allowed ? [...allowedList, ...fromBrief] : fromBrief;

  const cleaned = merged
    .filter((c) => !vendor || c.toLowerCase() !== vendor)
    .filter((c) => !productName || c.toLowerCase() !== productName)
    .filter((c) => !isMarketplaceOrSyntheticCompetitor(c))
    .filter((c) => allowed || looksLikeProductPhrase(c))
    .filter((c) => !allowed || allowed.has(c.toLowerCase()));

  const deduped = [];
  const seen = new Set();
  for (const name of cleaned) {
    const key = name.toLowerCase();
    if (seen.has(key)) continue;
    seen.add(key);
    deduped.push(name);
  }

  return deduped.slice(0, 4);
}

export function isAffiliateMetaSignal(value) {
  return AFFILIATE_META_RE.test(String(value || ""));
}

/** Vendor/offer-page sales prose that must not land in buyer review_summary. */
const VENDOR_SALES_COPY_RE = /inside (their|our|his|her) new book|money-?back guarantee|order now|add to cart|what you.?ll (learn|get|discover)|decades to perfect|during the troubleshooting section|click (here|below) to|limited.?time offer|act now|bonuses? included|risk-?free|completely risk-free|secure order|core promise|watch the video|scroll down to|as seen on|special (bonus|offer)/i;

export function isVendorSalesCopy(value) {
  const text = String(value || "").replace(/\s+/g, " ").trim();
  if (!text) return false;
  if (VENDOR_SALES_COPY_RE.test(text)) return true;
  // First-person pitch without buyer/reviewer framing.
  const firstPersonPitch = /\b(we|our|i)\b.{0,60}\b(guarantee|offer|book|course|formula|program)\b/i.test(text);
  const hasBuyerFrame = /\b(reviewers?|customers?|users?|buyers?|complaints?|independent)\b/i.test(text);
  return firstPersonPitch && !hasBuyerFrame;
}

export function stripAffiliateMetaLines(values = []) {
  return (Array.isArray(values) ? values : [])
    .map((x) => String(x || "").replace(/\s+/g, " ").trim())
    .filter(Boolean)
    .filter((x) => !isAffiliateMetaSignal(x));
}

/** Titles/snippets like "CircO2 on ScamAdviser" are probe labels, not buyer signals. */
const PROBE_TITLE_SIGNAL_RE = /\bon\s+(Trustpilot|Sitejabber|ScamAdviser|Scam\s*Adviser|Scam\s*Detector|Reddit|BBB)\b/i;

export function isProbeTitleSignal(text) {
  return PROBE_TITLE_SIGNAL_RE.test(String(text || ""));
}

/**
 * True when an independent source has real review text — not a direct_probe stub
 * with empty snippet/content_text (titles alone must not invent praises/complaints).
 */
export function sourceHasUsableReviewText(source = {}, options = {}) {
  const minContent = Math.max(1, Number(options.minContent ?? 80));
  const minSnippet = Math.max(1, Number(options.minSnippet ?? 40));
  const raw = source?.raw_json && typeof source.raw_json === "object" ? source.raw_json : {};
  const content = String(raw.content_text || "").replace(/\s+/g, " ").trim();
  if (content.length >= minContent) return true;
  if (raw.direct_probe) return false;
  const snippet = String(source.snippet || "").replace(/\s+/g, " ").trim();
  if (!snippet || snippet.length < minSnippet) return false;
  if (isProbeTitleSignal(snippet) || isProbeTitleSignal(source.title)) return false;
  return true;
}

/** Review sources that can justify praises/complaints (empty → thin-evidence path). */
export function substantiveReviewSources(reviewSources = [], options = {}) {
  return (Array.isArray(reviewSources) ? reviewSources : [])
    .filter((s) => sourceHasUsableReviewText(s, options));
}

/** Normalize prose for grounding / entity substring checks. */
export function normalizeGroundingText(text) {
  return String(text || "")
    .toLowerCase()
    .replace(/[^a-z0-9\s]/g, " ")
    .replace(/\s+/g, " ")
    .trim();
}

/**
 * True when signal text appears in corpus (exact normalized match or contiguous word window).
 * Prevents invented praises/complaints that never appear in retrieved bodies.
 */
const GROUNDING_STOPWORDS = new Set([
  "the", "and", "for", "with", "that", "this", "from", "have", "has", "had", "was", "were",
  "are", "but", "not", "you", "your", "they", "their", "them", "its", "it", "a", "an", "of",
  "to", "in", "on", "is", "be", "as", "at", "or", "by", "some", "many", "most", "more",
  "very", "also", "than", "then", "there", "here", "about", "after", "before", "into",
  "over", "such", "only", "other", "users", "user", "customers", "customer", "reviewers",
  "report", "reported", "reports", "say", "says", "said", "reviews", "review", "product",
  "products", "people", "who", "how", "when", "while", "would", "could", "should", "will",
  "can", "may", "might", "one", "two", "get", "got", "make", "makes", "made", "use", "used",
  "using", "like", "liked", "well", "good", "bad", "much", "lot", "lots", "being", "been",
]);

/**
 * True when a signal line is supported by the retrieved corpus.
 * Accepts paraphrase: requires most distinctive content words to appear in the corpus,
 * so real-but-reworded praises survive while invented themes are dropped.
 */
export function signalGroundedInText(signal, corpusText, options = {}) {
  const minLen = Math.max(6, Number(options.minLen ?? 8));
  const minOverlap = Number(options.minOverlap ?? 0.6);
  const signalNorm = normalizeGroundingText(signal);
  if (signalNorm.length < minLen) return false;
  const corpus = normalizeGroundingText(corpusText);
  if (!corpus) return false;
  if (corpus.includes(signalNorm)) return true;

  const words = signalNorm.split(" ").filter((w) => w.length >= 3);
  if (!words.length) return false;

  // Contiguous window match is strong evidence (verbatim-ish quote).
  if (words.length > 1) {
    const windowSize = Math.min(words.length, Math.max(3, Math.ceil(words.length * 0.6)));
    for (let i = 0; i <= words.length - windowSize; i++) {
      const window = words.slice(i, i + windowSize).join(" ");
      if (window.length >= 10 && corpus.includes(window)) return true;
    }
  }

  const content = [...new Set(words.filter((w) => !GROUNDING_STOPWORDS.has(w)))];
  if (content.length < 2) {
    return content.length === 1 ? corpus.includes(content[0]) : false;
  }
  const corpusWords = new Set(corpus.split(" "));
  const matched = content.filter((w) => corpusWords.has(w) || corpus.includes(w));
  return matched.length >= 2 && matched.length / content.length >= minOverlap;
}

/** Join substantive review bodies + claim ledger quotes into one grounding corpus. */
export function buildReviewGroundingCorpus(sources = [], claimLedger = []) {
  const parts = [];
  for (const source of Array.isArray(sources) ? sources : []) {
    const raw = source?.raw_json && typeof source.raw_json === "object" ? source.raw_json : {};
    parts.push(raw.content_text || "", source.snippet || "", source.title || "");
  }
  for (const row of Array.isArray(claimLedger) ? claimLedger : []) {
    if (row?.kind && row.kind !== "independent_review" && row.kind !== "testimonial") continue;
    parts.push(row.text || "", row.quote || "");
  }
  return parts.filter(Boolean).join("\n");
}

export function filterGroundedSignals(signals = [], corpusText = "", options = {}) {
  return (Array.isArray(signals) ? signals : [])
    .map((s) => String(s || "").replace(/\s+/g, " ").trim())
    .filter(Boolean)
    .filter((s) => signalGroundedInText(s, corpusText, options));
}

/**
 * Affiliate promo video pitch without buyer/review framing.
 * Used to demote YouTube (and similar) as independent review evidence.
 */
export function isAffiliateVideoPitch(text) {
  const hay = String(text || "");
  if (!hay.trim()) return false;
  const affiliate = /#ad\b|#sponsored\b|affiliate link|my affiliate|earn commission|\bepc\b|promote this|get paid to promote|clickbank|jvzoo|warriorplus|digistore24 promote|commission rate/i.test(hay);
  if (!affiliate) return false;
  const buyerFrame = /\b(honest review|worth it|scam|complaint|refund|didn't work|does not work|buyer|customer review)\b/i.test(hay);
  return !buyerFrame;
}

/** Marketplace/company reviews (Digistore24 BBB, Capterra, checkout) are not product buyer reviews. */
export function isMarketplacePlatformReview(source = {}, productName = "") {
  const url = String(source.url || "");
  let host = "";
  try {
    host = new URL(url).hostname.replace(/^www\./, "");
  } catch {
    host = "";
  }
  const title = String(source.title || "");
  const raw = source?.raw_json && typeof source.raw_json === "object" ? source.raw_json : {};
  const hay = `${title} ${source.snippet || ""} ${raw.content_text || ""} ${url}`;

  if (
    /^(digistore24(-app)?\.com|checkout-ds24\.com|digistore\.ch|digiistore\.com)$/i.test(host)
    || (/capterra\.com/i.test(host) && /digistore/i.test(`${url} ${title}`))
  ) {
    return true;
  }

  if (!/\bdigistore24(\s+inc)?\b/i.test(`${title} ${url}`)) return false;
  const name = String(productName || "").trim();
  if (!name) return true;
  return !productNameTokenMatch(hay, name);
}

/** Review/video/scam tiers must mention resolved product tokens (entity lock). */
export function reviewSourcePassesEntityLock(source = {}, productName = "", options = {}) {
  const name = String(productName || options.productName || "").trim();
  if (!name) return true;
  const raw = source?.raw_json && typeof source.raw_json === "object" ? source.raw_json : {};
  const hay = `${source.title || ""} ${source.snippet || ""} ${raw.content_text || ""} ${source.url || ""}`;
  return productNameTokenMatch(hay, name);
}

/**
 * Drop wrong-product and affiliate-pitch review sources before prompt/finalize.
 * Direct probes with empty bodies keep title-based entity check only.
 */
export function filterReviewSourcesForAccuracy(reviewSources = [], productName = "", options = {}) {
  const name = String(productName || "").trim();
  return (Array.isArray(reviewSources) ? reviewSources : []).filter((source) => {
    const host = (() => {
      try { return new URL(source.url || "").hostname.replace(/^www\./, ""); } catch { return ""; }
    })();
    const tier = classifySourceHost(host).tier;
    const raw = source?.raw_json && typeof source.raw_json === "object" ? source.raw_json : {};
    const pitchHay = `${source.title || ""} ${source.snippet || ""} ${raw.content_text || ""}`;
    if (isMarketplacePlatformReview(source, name)) return false;
    if ((tier === "video" || /youtube\.com|youtu\.be/i.test(source.url || "")) && isAffiliateVideoPitch(pitchHay)) {
      return false;
    }
    if (["review", "scam_advisor", "video"].includes(tier) || source.source_type === "review") {
      if (name && !reviewSourcePassesEntityLock(source, name, options)) return false;
    }
    return true;
  });
}

export function splitClaimAndReviewSources(sources = [], vendorDomains = new Set()) {
  const claimSources = [];
  const reviewSources = [];

  for (const source of sources) {
    const host = (() => {
      try { return new URL(source.url || "").hostname.replace(/^www\./, ""); } catch { return source.source_name || ""; }
    })();
    const classified = classifySourceHost(host);
    const isVendor = source.source_type === "vendor" || vendorDomains.has(host);

    if (isVendor) {
      claimSources.push(source);
      continue;
    }
    if (["review", "scam_advisor", "video"].includes(classified.tier)) {
      reviewSources.push(source);
    }
  }

  return { claimSources, reviewSources };
}

/** Tokens too generic to count toward product entity lock alone. */
const PRODUCT_NAME_STOPWORDS = new Set([
  "the", "and", "for", "with", "from", "new", "top", "best", "pro", "plus", "premium",
  "official", "brand", "kit", "book", "ebook", "download", "downloads", "course", "system",
  "formula", "supplement", "supplements", "solution", "solutions", "advanced", "ultimate",
  "complete", "digital", "online", "male", "female", "health", "weight", "loss", "growth",
  "enhancement", "natural", "organic", "review", "reviews", "product", "products", "offer",
  "printed", "delivery", "blockbuster", "diamond", "vendor",
]);

export function productNameTokenMatch(haystack, productName) {
  const hay = String(haystack || "").toLowerCase();
  const name = String(productName || "").toLowerCase().trim();
  if (!name || !hay) return false;
  if (hay.includes(name)) return true;
  // Prefer distinctive tokens; ignore marketplace fluff ("Advanced", "Supplements", "Pro").
  const allTokens = name.split(/[^a-z0-9]+/).filter((t) => t.length >= 3);
  const tokens = allTokens.filter((t) => !PRODUCT_NAME_STOPWORDS.has(t));
  const useTokens = tokens.length ? tokens : allTokens;
  if (!useTokens.length) return false;
  const hits = useTokens.filter((t) => hay.includes(t)).length;
  // Require most distinctive tokens when we have 2+, else the single distinctive hit.
  const need = useTokens.length >= 3 ? 2 : Math.min(2, useTokens.length);
  return hits >= need;
}

/** URL-safe slug for review-site path guesses (free SERP-less discovery). */
export function slugifyForReviewUrl(value, maxLen = 64) {
  return String(value || "")
    .normalize("NFKD")
    .replace(/[\u0300-\u036f]/g, "")
    .toLowerCase()
    .replace(/['']/g, "")
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "")
    .slice(0, maxLen);
}

/**
 * Pull canonical review-host URLs from SERP hits (prefer these over guessed slugs).
 */
export function reviewSiteUrlsFromHits(hits = [], options = {}) {
  const max = Math.max(1, Number(options.max || 8));
  const out = [];
  const seen = new Set();
  for (const hit of Array.isArray(hits) ? hits : []) {
    const url = String(hit?.url || "").trim();
    if (!url || seen.has(url)) continue;
    let host = "";
    try {
      host = new URL(url).hostname.replace(/^www\./, "");
    } catch {
      continue;
    }
    const tier = classifySourceHost(host).tier;
    if (!["review", "scam_advisor", "video"].includes(tier)) continue;
    // Prefer concrete Trustpilot business pages over search SERP chrome.
    const isTrustpilotBusiness = /trustpilot\.com\/review\//i.test(url);
    const isSitejabber = /sitejabber\.com\/reviews\//i.test(url);
    if (!isTrustpilotBusiness && !isSitejabber && tier === "review" && /trustpilot\.com\/search/i.test(url)) {
      continue;
    }
    if (!isTrustpilotBusiness && !isSitejabber && tier === "review" && !/reddit\.com|bbb\.org|sitejabber|trustpilot/i.test(host)) {
      // Keep other review tiers (e.g. retailer reviews) out of probe seeding.
      if (!options.includeAllReviewTiers) continue;
    }
    seen.add(url);
    out.push({
      source_type: hit.source_type || "web",
      source_name: host,
      title: hit.title || `${host} review`,
      url,
      snippet: hit.snippet || "",
      raw_json: {
        ...(hit.raw_json && typeof hit.raw_json === "object" ? hit.raw_json : {}),
        serp_review_url: true,
      },
    });
    if (out.length >= max) break;
  }
  return out;
}

/**
 * Synthesize high-trust review/scam-check URL candidates when SERP is empty or suspended.
 * Page-fetch + trust scoring decide which are usable; invalid paths simply fail closed.
 * Prefer SERP-discovered review URLs (`options.preferUrls`) and search pages over guessed slugs.
 */
export function directReviewSiteCandidates(product = {}, options = {}) {
  const name = String(product.name || "").trim();
  const vendor = String(product.vendor || "").trim();
  const label = name || vendor;
  if (!label) return [];

  const max = Math.max(1, Number(options.max || 12));
  const slug = slugifyForReviewUrl(name || vendor);
  const vendorSlug = slugifyForReviewUrl(vendor || name);
  const q = encodeURIComponent(label);
  const seen = new Set();
  const out = [];

  const push = (url, title, rawExtra = {}) => {
    if (!url || seen.has(url) || out.length >= max) return;
    let host = "";
    try {
      host = new URL(url).hostname.replace(/^www\./, "");
    } catch {
      return;
    }
    seen.add(url);
    out.push({
      source_type: "web",
      source_name: host,
      title: title || `${label} — ${host}`,
      url,
      snippet: "",
      raw_json: { direct_probe: true, ...rawExtra },
    });
  };

  for (const preferred of options.preferUrls || []) {
    const url = typeof preferred === "string" ? preferred : preferred?.url;
    const title = typeof preferred === "string" ? "" : (preferred?.title || "");
    push(url, title || undefined, { from_serp: true, direct_probe: false });
  }

  // Search pages before guessed /review/{slug} paths (slugs often 404).
  push(`https://www.trustpilot.com/search?query=${q}`, `${label} Trustpilot search`);
  push(`https://old.reddit.com/search?q=${q}&sort=relevance&t=all`, `${label} on Reddit`);
  push(`https://www.bbb.org/search?find_text=${q}`, `${label} BBB search`);
  if (vendor) {
    push(`https://www.bbb.org/search?find_text=${encodeURIComponent(vendor)}`, `${vendor} BBB search`);
  }

  if (slug) {
    push(`https://www.trustpilot.com/review/${slug}`, `${label} on Trustpilot`);
    push(`https://www.sitejabber.com/reviews/${slug}`, `${label} on Sitejabber`);
    push(`https://www.scamadvisor.com/check-website/${slug}`, `${label} on ScamAdviser`);
    push(`https://www.scam-detector.com/scanner/${slug}`, `${label} on Scam Detector`);
  }
  if (vendorSlug && vendorSlug !== slug) {
    push(`https://www.trustpilot.com/review/${vendorSlug}`, `${vendor} on Trustpilot`);
  }

  return out.slice(0, max);
}
