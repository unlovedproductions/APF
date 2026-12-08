# Source 02 — Brave Search API pricing

- **URL:** https://api-dashboard.search.brave.com/documentation/pricing
- **Type:** primary (vendor docs)
- **Accessed:** 2026-12-05
- **Credibility:** 5 | **Recency:** 5 | **Bias:** 3 (vendor)

## Verbatim quotes

> Search — Billing: Prepaid — Price: $5.00 per 1,000 requests — Free credits: $5 every month — Capacity: 50 requests per second

> Answers — Price: $4.00 per 1,000 queries — Price: $5.00 per 1,000,000 input tokens — Price: $5.00 per 1,000,000 output tokens — Free credits: $5 every month

Secondary corroboration: https://brave.com/search/api/ and Brave blog (2026-02-12, updated 2026-06-25) restate $5/1k Search with $5 free monthly credits.

## Unit used in model

- **$0.005 / search request** after free credit.
- **1,000 free Search requests/month** from $5 credit at Search plan rates.
- APF already supports `BRAVE_SEARCH_API_KEY`.
