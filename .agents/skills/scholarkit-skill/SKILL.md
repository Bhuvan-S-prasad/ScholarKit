---
name: scholarkit-skill
description: >-
  Operational runbook and best-practice workflows for autonomous academic research paper analysis,
  multi-paper literature review synthesis, and research briefing dispatch via ScholarKit MCP.
  Use when the user asks to ingest arXiv papers, conduct comparative research gap analysis,
  manage literature review projects, or draft and publish Telegram research briefings.
---

# ScholarKit Agent Skill

This skill guides AI agents in orchestrating **ScholarKit** tools across its three functional pillars:
1. **Research Paper Analyst**: Ingest, extract, and comparatively analyze scientific literature.
2. **Literature Review Manager**: Search, deduplicate, classify, rank, and draft literature reviews.
3. **Research Briefing Operator**: Synthesize, review, schedule, and broadcast research digests via Telegram.

---

## 🛠️ MCP Tool Catalog Matrix

| Pillar | Available MCP Tools |
| :--- | :--- |
| **Pillar 1: Papers** | `ingest_paper`, `extract_paper`, `analyze_papers`, `list_papers`, `get_paper` |
| **Pillar 2: Reviews** | `create_review_project`, `search_arxiv_papers`, `rank_papers`, `draft_literature_review`, `bridge_review_to_briefing`, `list_review_projects` |
| **Pillar 3: Briefings** | `draft_briefing`, `transition_briefing_status`, `schedule_briefing`, `dispatch_scheduled_briefings`, `send_briefing`, `preview_briefing_telegram`, `list_briefings` |

---

## 🧭 Core Operational Playbooks

### Playbook A: Paper Ingestion & Structured Extraction
When asked to analyze or summarize a specific paper:
1. **Ingest**: Call `ingest_paper` with the arXiv ID (e.g. `2312.12456`) or URL.
2. **Extract**: Call `extract_paper` with the returned `paperId`.
3. **Inspect Confidence**:
   - Check `confidence` (0.0 to 1.0) and `flagForHumanReview`.
   - If `confidence < 0.75`, highlight potential ambiguities and flag the extraction for human verification in your final response.
   - See [Confidence Guidelines](./references/confidence-guidelines.md) for detailed policy.

### Playbook B: Cross-Paper Comparative Gap Analysis
When asked to compare approaches or identify open research questions:
1. Ensure at least two papers are ingested into the database.
2. Call `analyze_papers` with `paperIds: [id1, id2, ...]`.
3. Present the returned:
   - **Methodology Comparison Matrix**: Tradeoffs and architecture differences.
   - **Common Limitations**: Pitfalls shared across the papers.
   - **Research Gaps**: High-potential open directions.

### Playbook C: Autonomous Literature Review Orchestration
When asked to conduct a literature review on a topic:
1. **Initialize Project**: Call `create_review_project` with `title`, `query`, `inclusionCriteria`, and `exclusionCriteria`.
2. **Discover & Ingest**: Call `search_arxiv_papers` with `query` and `projectId`. This automatically deduplicates against existing records and persists candidate papers.
3. **Rank & Classify**: Call `rank_papers` with `projectId`. This assigns each paper to one of 4 relevance tiers (`highly_relevant`, `relevant`, `background`, `irrelevant`).
4. **Synthesize Draft**: Call `draft_literature_review` with `projectId` to generate a comprehensive markdown review draft.
5. **Bridge to Briefing (Optional)**: Call `bridge_review_to_briefing` with `projectId` to transform the review into a publishable Research Briefing issue draft.
6. See [Tool Chaining Runbook](./references/tool-chaining.md) for full recipe examples.

### Playbook D: Research Briefing Editorial Workflow & Delivery
When managing research briefings and Telegram publishing:
1. **Drafting**:
   - From literature review: `bridge_review_to_briefing`.
   - From recent papers: `draft_briefing`.
2. **Editorial State Machine**:
   - `draft` $\rightarrow$ `submit_for_review` $\rightarrow$ `in_review`.
   - `in_review` $\rightarrow$ `approve` $\rightarrow$ `approved` (or `request_changes`).
   - Call `transition_briefing_status` for each transition.
3. **Scheduling**: Call `schedule_briefing` with `time` (`now`, `+1h`, `+30m`, or ISO timestamp).
4. **Previewing**: Call `preview_briefing_telegram` to inspect the rendered HTML and verify 4096-character chunk boundaries.
5. **Dispatching**:
   - Immediately: `send_briefing`.
   - Via queue worker: `dispatch_scheduled_briefings`.
6. See [Workflow State Machine](./references/workflow-state-machine.md) for transition lifecycle rules.

---

## ⚡ Golden Rules for Agents

1. **Strict Zod & DB Typing**: Always use IDs returned by tools (`paperId`, `projectId`, `briefingId`). Never invent mock IDs.
2. **State Machine Compliance**: Briefings strictly follow `draft -> in_review -> approved -> scheduled -> sending -> sent`. Never attempt illegal transitions (e.g. `draft` directly to `scheduled`).
3. **Telegram Message Slicing**: Telegram enforces a hard 4096-character limit per message. ScholarKit tools automatically compute and return chunk boundaries; always use `preview_briefing_telegram` before broadcasting.
4. **Rate Limit Awareness**: When broadcasting to subscribers, dispatch operations pace sends at 1 message/second to avoid Telegram 429 errors.
5. **Confidence Transparency**: Always inform the user if an extraction has a confidence score $< 0.75$.
