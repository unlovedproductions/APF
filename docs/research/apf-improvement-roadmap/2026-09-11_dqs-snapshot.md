# Digistore enrichment DQS snapshot — 2026-09-11

**N:** 10 Digistore briefs (limit 11)  
**DQS estimate:** **95 / 100** (directional hygiene; not faithfulness)  
**Video-claim gate:** FAIL (high-trust rich ≥70% OR all rich ≥60%)

| Metric | Value |
|--------|------:|
| complete | 10 (100%) |
| complete_degraded | 0 (0%) |
| products.name marketplace brand | 0 (0%) |
| affiliate chrome in summary | 0 |
| affiliate chrome in complaints | 0 |
| affiliate chrome in claims | 1 |
| synthetic competitors | 0 |
| avg confidence | 54 |
| sources rich (all) | 182 / 446 (40.8%) |
| sources rich (high-trust) | 152 / 356 (42.7%) |
| sources rich (deep, excl snippet_fallback) | 173 / 437 (39.6%) |
| soft-pruned excluded | 276 |

### Faithfulness KPIs (beside DQS)

| KPI | Value |
|-----|------:|
| competitor_empty_rate | 20% |
| competitor_price_fill_rate | n/a (rivals are name-only) |
| substantive_independent_rate | 100% |
| grounded_signal_rate | 100% (1/1) |
| entity_mismatch_rate | 59.8% (211/353) |
| buyer_price_mismatch_rate | 0% (0/5) |

```json
{
  "sampled_at": "2026-09-11T12:19:28.051Z",
  "digistore_briefs_n": 10,
  "status_counts": {
    "complete": 10
  },
  "complete_pct": 100,
  "degraded_pct": 0,
  "marketplace_brand_name_pct": 0,
  "affiliate_chrome_summary": 0,
  "affiliate_chrome_complaints": 0,
  "affiliate_chrome_claims": 1,
  "synthetic_competitors": 0,
  "avg_confidence": 54,
  "sources_total": 446,
  "sources_rich_content_text": 182,
  "sources_rich_pct": 40.8,
  "sources_rich_pct_all": 40.8,
  "sources_high_trust_total": 356,
  "sources_high_trust_rich": 152,
  "sources_rich_pct_high_trust": 42.7,
  "sources_deep_total": 437,
  "sources_deep_rich": 173,
  "sources_rich_pct_deep": 39.6,
  "sources_pruned_excluded": 276,
  "video_claim_gate": false,
  "dqs_estimate": 95,
  "competitor_empty_rate": 20,
  "competitor_price_fill_rate": null,
  "substantive_independent_rate": 100,
  "grounded_signal_rate": 100,
  "grounded_signal_lines": 1,
  "signal_lines_total": 1,
  "entity_mismatch_rate": 59.8,
  "entity_review_sources": 353,
  "entity_mismatch_sources": 211,
  "buyer_price_mismatch_rate": 0,
  "buyer_price_checked": 5,
  "buyer_price_mismatch": 0
}
```

**Next:** Prefer `pnpm review:prune-thin` then `review:backfill-content` over bulk `review:once`. Video-claim gate: high-trust rich ≥70% or all rich ≥60%. Re-check faithfulness KPIs after quote-ground / entity-lock ships.
