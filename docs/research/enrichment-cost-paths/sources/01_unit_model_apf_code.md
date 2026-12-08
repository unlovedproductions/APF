# Source 01 — APF enrichment unit budgets (code)

- **URL:** file:///home/unloved/APF/scripts/review-enrichment-worker.mjs + enrichment-firecrawl.mjs + enrichment-source-trust.mjs
- **Type:** primary (code)
- **Accessed:** 2026-12-05
- **Credibility:** 5 | **Recency:** 5 | **Bias:** 5

## Verbatim quotes / constants

> `REVIEW_ENRICHMENT_MAX_QUERIES` default `"4"`  
> `REVIEW_ENRICHMENT_MAX_VENDOR_QUERIES` default `"2"`  
> `REVIEW_ENRICHMENT_MAX_COMPETITOR_QUERIES` default `"2"`  
> `REVIEW_ENRICHMENT_FULL_PAGE_LIMIT` default `"10"`  
> `REVIEW_ENRICHMENT_FIRECRAWL_MAX_SEARCH_PER_JOB` default `"2"`  
> `REVIEW_ENRICHMENT_FIRECRAWL_MAX_SCRAPE_PER_JOB` default `"3"`  
> Provider default: `REVIEW_ENRICHMENT_PROVIDER || "searxng"` with optional `BRAVE_SEARCH_API_KEY`  
> Digistore consumer queries include Trustpilot / Reddit / YouTube / scam hosts (sliced by maxProduct/maxVendor)

## Derived unit

- **Q = 8 searches/product** under defaults (4+2+2).
- **S = 3 paid scrapes/product** modeled as Firecrawl fallback ceiling after local/Playwright/Jina ladder.
- Local Digistore vendor materials, Trustpilot collector, Reddit `.json`, YouTube SERP hits, and Ollama briefs are **$0 API** in the without-paid-LLM column.
