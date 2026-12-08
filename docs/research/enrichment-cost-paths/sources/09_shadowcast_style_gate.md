# Source 09 — ShadowCast style completeness requirements

- **URL:** file:///home/unloved/shadowcast-/backend/apf_import.py + content_styles.py
- **Type:** primary (code)
- **Accessed:** 2026-12-05
- **Credibility:** 5 | **Recency:** 5 | **Bias:** 5

## Verbatim / logic

> Styles: honest_review, elimination, worth_it_or_waste, budget_challenge, vs_battle, standard  
> `style_requires_competitors` → vs_battle, elimination  
> Trust-signal styles warn if both common_praises and common_complaints blank  
> Warnings: weak price, placeholder affiliate, missing competitors (comparison styles), image_url, empty claim_ledger  
> Strict env can promote some warnings to blocking

## Relevance

Any priced stack must supply: SERP for reviews/complaints/competitors, page extract for claim/praise/complaint evidence, vendor materials (local Digistore), and an LLM (local or paid) for brief JSON — not discovery SaaS alone.
