# Plan — enrichment-cost-paths

**Slug:** enrichment-cost-paths  
**Genre:** decision  
**Depth:** medium  
**Started:** 2026-12-05  
**Decision:** Cheapest reliable path to acquire all APF→ShadowCast fields for six content styles, priced as 3 monthly + 3 PAYG stacks across 50 / 200 / 1000+ products/mo, with and without paid LLM.

## Falsifiable hypotheses

- **H1:** At ≤50 products/mo, self-hosted SearXNG + Playwright + Ollama + selective Brave/Firecrawl burst beats any all-in monthly SaaS.
- **H2:** At ~200+, Brave (or Serper) + Firecrawl/Jina undercuts pure managed scrape platforms on $/complete product.
- **H3:** At 1000+, PAYG wins only with capped queries/scrapes per job; uncapped SERP+scrape blows past fixed monthly tiers.
- **H4:** Paid LLM for briefs is a minority of total $ vs acquisition when independent reviews need multi-page scrape.

## Unit model (from APF code)

| Knob | Default | Source |
|------|---------|--------|
| Product queries | 4 | `REVIEW_ENRICHMENT_MAX_QUERIES` |
| Vendor queries | 2 | `REVIEW_ENRICHMENT_MAX_VENDOR_QUERIES` |
| Competitor queries | 2 | `REVIEW_ENRICHMENT_MAX_COMPETITOR_QUERIES` |
| **Searches / product (Q)** | **8** | sum of above |
| Full-page success target | 10 | `REVIEW_ENRICHMENT_FULL_PAGE_LIMIT` |
| Firecrawl scrape budget | 3 | `REVIEW_ENRICHMENT_FIRECRAWL_MAX_SCRAPE_PER_JOB` |
| Firecrawl search budget | 2 | `REVIEW_ENRICHMENT_FIRECRAWL_MAX_SEARCH_PER_JOB` |
| **Paid scrapes modeled (S)** | **3** | Firecrawl job cap (after local/Playwright/Jina) |
| Brief tokens (est.) | 12k in / 2k out | enrichment Digistore prompt + ≤25 sources |
| Paid LLM reference | Gemini 2.5 Flash | $0.30 / $2.50 per 1M → **~$0.009 / product** |

**Style coverage requirements:** all styles need name/price/offer/`claim_ledger`/image/brief; trust styles need praises+complaints; `vs_battle`/`elimination` need competitors; budget/worth-it need price_comparison. Digistore vendor materials stay local (daemon) — out of paid unit model.

## Sourcing strategy

Primary: vendor pricing pages (Brave, Firecrawl, Serper, Tavily, Jina, ScrapingBee) + aggregator triangulators + APF/ShadowCast code. Opposition: free-tier fragility, ToS/scraping risk, Digistore thin review web.

## Stop criteria

≥3 differently-typed sources per major price claim; 3 monthly + 3 PAYG stacks fully costed; winner table for 6 volume×LLM cells; adversarial pass written.
