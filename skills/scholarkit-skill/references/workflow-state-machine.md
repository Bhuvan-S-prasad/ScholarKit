# Research Briefing Review State Machine

Research Briefings follow a strict 7-stage editorial state machine with error-recovery branching.

---

## 1. State Transition Graph

```
  ┌─────────┐
  │  DRAFT  │◀──────────────────────────────────────────────┐
  └────┬────┘                                               │
       │ (action: submit_for_review)                        │
       ▼                                                    │ (action: request_changes)
  ┌───────────┐                                             │
  │ IN_REVIEW ├─────────────────────────────────────────────┘
  └────┬──────┘
       │ (action: approve)
       ▼
  ┌──────────┐
  │ APPROVED │
  └────┬─────┘
       │ (action: schedule)
       ▼
  ┌───────────┐
  │ SCHEDULED │
  └────┬──────┘
       │ (action: start_sending)
       ▼
  ┌─────────┐             (error during send)             ┌────────┐
  │ SENDING ├────────────────────────────────────────────▶│ FAILED │
  └────┬────┘                                             └───┬────┘
       │ (action: mark_sent)                                  │
       ▼                                                      │ (action: retry)
  ┌─────────┐                                                 │
  │  SENT   │                                                 ▼
  └─────────┘                                            ┌─────────┐
                                                         │ SENDING │
                                                         └─────────┘
```

---

## 2. Transition Actions Table

| From State | Allowed Action | Next State | Description |
| :--- | :--- | :--- | :--- |
| `draft` | `submit_for_review` | `in_review` | Submits draft issue for editorial inspection. |
| `in_review` | `approve` | `approved` | Editorial sign-off. |
| `in_review` | `request_changes` | `draft` | Reopens issue for section modifications. |
| `approved` | `schedule` | `scheduled` | Places issue in queue with target `scheduledAt` timestamp. |
| `scheduled` | `start_sending` | `sending` | Triggered by worker or manual send. |
| `sending` | `mark_sent` | `sent` | Terminal success state. |
| `sending` | `mark_failed` | `failed` | Error occurred during Telegram broadcast. |
| `failed` | `retry` | `sending` | Re-queues failed broadcast. |

---

## 3. Telegram Delivery Constraints

- **Character Limit**: Maximum 4096 characters per message chunk.
- **Pacing**: Minimum 1000ms delay between consecutive chunk deliveries to prevent Telegram 429 rate limit errors.
- **Formatting**: Strict HTML tag nesting (`<b>`, `<i>`, `<code>`, `<pre>`, `<a>`).
