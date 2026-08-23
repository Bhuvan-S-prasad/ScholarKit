# Tool Chaining Recipes & Orchestration Patterns

This document details end-to-end multi-step tool chaining recipes for common agent tasks.

---

## Recipe 1: Comprehensive Literature Review Pipeline

```mermaid
sequenceDiagram
    participant Agent as AI Coding Agent
    participant MCP as ScholarKit MCP Server
    participant DB as Neon Database

    Agent->>MCP: create_review_project(title, query, inclusionCriteria, exclusionCriteria)
    MCP->>DB: Persist LitReviewProject
    MCP-->>Agent: Returns { projectId }

    Agent->>MCP: search_arxiv_papers(query, maxResults, projectId)
    MCP->>DB: Deduplicate & Auto-ingest Papers into LitReviewEntry
    MCP-->>Agent: Returns { addedCount, candidatePapers }

    Agent->>MCP: rank_papers(projectId)
    MCP->>DB: Update LitReviewEntry (tier & score)
    MCP-->>Agent: Returns { rankedPapers, distribution }

    Agent->>MCP: draft_literature_review(projectId)
    MCP-->>Agent: Returns { markdownDraft, executiveSummary, citationCount }

    Agent->>MCP: bridge_review_to_briefing(projectId)
    MCP->>DB: Create Briefing & Sections
    MCP-->>Agent: Returns { briefingId, issueNumber }
```

### Steps:
1. Call `create_review_project`:
   ```json
   {
     "title": "Speculative Decoding in LLM Inference",
     "query": "Speculative Decoding LLM inference optimization",
     "inclusionCriteria": ["Evaluates latency speedups", "Uses draft-verifier architectures"],
     "exclusionCriteria": ["Pre-2022 papers", "Non-transformer architectures"]
   }
   ```
2. Call `search_arxiv_papers`:
   ```json
   {
     "query": "Speculative Decoding LLM",
     "maxResults": 8,
     "projectId": "<projectId>"
   }
   ```
3. Call `rank_papers`:
   ```json
   {
     "projectId": "<projectId>"
   }
   ```
4. Call `draft_literature_review`:
   ```json
   {
     "projectId": "<projectId>"
   }
   ```
5. Bridge to Briefing:
   ```json
   {
     "projectId": "<projectId>"
   }
   ```

---

## Recipe 2: Comparative Methodology & Gap Matrix

When comparing 2 or more ingested papers:
1. Query papers via `list_papers` or extract individual papers via `extract_paper`.
2. Call `analyze_papers`:
   ```json
   {
     "paperIds": ["<paperId1>", "<paperId2>", "<paperId3>"]
   }
   ```
3. Structure output in the final user response with:
   - Methodological comparison table.
   - Identified common limitations.
   - Unresolved open research opportunities.
