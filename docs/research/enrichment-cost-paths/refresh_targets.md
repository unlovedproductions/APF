# Refresh targets — enrichment-cost-paths

Re-check these before trusting dollar figures older than ~60 days.

## Entities / price pages

| Entity | URL | Watch |
|--------|-----|-------|
| Brave Search | https://api-dashboard.search.brave.com/documentation/pricing | $/1k, free monthly credit |
| Firecrawl | https://www.firecrawl.dev/pricing + /billing | plan credits, scrape/search credit costs, PAYG increments |
| Serper | https://serper.dev/ | pack prices, $/1k, credit expiry |
| Tavily | https://docs.tavily.com/documentation/api-credits | plan table, $/credit, search/extract costs |
| Jina Reader | https://jina.ai/reader/ | token packs, RPM, free grant terms |
| ScrapingBee | https://www.scrapingbee.com/pricing/ | Hobby+ credits, JS credit multipliers |
| Gemini / OpenAI / Anthropic | vendor pricing docs | Flash / mini / Haiku $/1M |

## APF knobs that invalidate the unit model

- `REVIEW_ENRICHMENT_MAX_QUERIES` / `_VENDOR_` / `_COMPETITOR_`
- `REVIEW_ENRICHMENT_FULL_PAGE_LIMIT` / `_MAX_ATTEMPTS`
- `REVIEW_ENRICHMENT_FIRECRAWL_MAX_SCRAPE_PER_JOB` / `_MAX_SEARCH_PER_JOB`
- `REVIEW_ENRICHMENT_PROVIDER`, `BRAVE_SEARCH_API_KEY`, `FIRECRAWL_*`

## Adversarial triggers for a delta run

- Brave removes $5 free monthly credit
- Firecrawl Free drops below 1,000 credits
- Serper pack rates rise above Brave $/query
- APF raises default query or scrape caps
- Ollama briefs fail completeness often enough that paid LLM becomes mandatory quality, not optional
