# Source 00 — Capability discovery

- **Type:** internal inventory
- **Accessed:** 2026-12-05
- **Credibility:** 5 | **Recency:** 5 | **Bias:** 5

## Available channels

| Channel | Status | Use |
|---------|--------|-----|
| APF enrichment code | Available | Unit budgets, provider hooks |
| ShadowCast completeness gate | Available | Style field requirements |
| Prior research | Available | enrichment-audit, improvement-roadmap |
| Web search + official docs fetch | Available | Vendor pricing |
| Composio instant (Serper/Firecrawl/Tavily) | Available | Live unit prices (optional verify) |
| Context7 | Skip | Not SDK-integration work |

## Subtopic → source map

| Subtopic | Primary | Secondary |
|----------|---------|-----------|
| Unit model | review-enrichment-worker, enrichment-firecrawl, enrichment-source-trust | ShadowCast apf_import completeness |
| Search $ | Brave pricing docs | Serper homepage / serpprices |
| Scrape $ | Firecrawl pricing + billing docs | Jina Reader, ScrapingBee |
| Combined $ | Tavily credits docs | Tavily pricing page |
| LLM $ | Google/OpenAI/Anthropic via verified aggregators | norwelltools CSV |
