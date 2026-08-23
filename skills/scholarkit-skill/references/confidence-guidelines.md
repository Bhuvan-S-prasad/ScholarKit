# Extraction Confidence Guidelines & Human-in-the-Loop Policy

ScholarKit evaluates every structured LLM extraction for semantic completeness, methodology specificity, and empirical grounding.

---

## 1. Confidence Scoring Formula

Confidence is scored on a normalized scale from `0.0` to `1.0`:

| Confidence Range | Classification | Action Required |
| :--- | :--- | :--- |
| **0.85 – 1.00** | High Confidence | Reliable for automated synthesis, ranking, and briefing inclusion. |
| **0.75 – 0.84** | Moderate Confidence | Accepted with standard caution. |
| **0.00 – 0.74** | Low Confidence | **Flagged for human review** (`flagForHumanReview: true`). |

---

## 2. Agent Behavior Rules on Low Confidence

When `extract_paper` returns `flagForHumanReview: true` or `confidence < 0.75`:

1. **Do not discard the extraction**: The extraction is saved in the database to prevent losing work.
2. **Explicit User Notification**: Inform the user:
   > ⚠️ *Note: The extraction for paper "[Title]" scored a confidence of 0.68 due to vague methodology details in the raw abstract. It is recommended to review the extraction before publishing.*
3. **Draft Literature Review Flagging**: When running `draft_literature_review`, low-confidence extractions are included with a cautionary citation footnote.
