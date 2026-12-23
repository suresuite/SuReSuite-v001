# Control tower demo UI: screenshots (G23 WP X3.8)

These are renders of the real Lab components (`DemandShockEditor`, `CoordinationPanel` with its control-tower block, and `ConversationView` with the act strip). They come from an isolated preview page fed with demo data: no login, no database, and a stubbed stress battery. They show how the UI looks. No number in them is a result.

| File | Shows |
|---|---|
| `1-demand-changes.png` | A scenario's demand changes, each summarised as a sentence, with the change entered as a percentage |
| `2a-agents-panel-before.png` | The agents panel before the preset: each department's switch with a plain one-line explanation |
| `2b-agents-panel-everything-on.png` | The agents panel with everything on, as of WP CT3: grouped by the four steps, each number said with its unit, details behind "Fine-tune" |
| `2c-control-tower-inputs.png` | The control-tower setup: key customers, what to protect first, customer warnings, the comparison steps |
| `3a-conversation-prepare-week.png` | The conversation as sentences: the preparation week |
| `3b-conversation-sense.png` | Only the Sense stage: risk picture, exposure, supplier promise and the calibrated view |
| `3c-conversation-recover.png` | Only the Recover stage: a customer agrees to wait, another declines early delivery |
| `3d-conversation-rehearse.png` | Only the Rehearse stage: three plans tried, scores, the one chosen |
| `4-mobile-conversation.png` | The conversation on a phone |

## The Control Tower page (G23 WP CT1)

`control-tower/` holds the page `/control-tower` as of WP CT6, at 1440 by 900 (`-desktop`) and on an iPhone 13 (`-phone`). The page is a guided story, one step a screen. Everything shown is replayed from the study's files, with no database, and the page says so. Retake them with `node scripts/demo/tower-shots.mjs demo-screenshots/control-tower` against a local server on port 4182.

| File | What it shows |
|---|---|
| `1-the-problem-*` | The problem: the usual plan, where nobody talks |
| `2-prepare-*` | Step 1: backup capacity booked |
| `3-sense-*` | Step 2: the warning traced to Supplier A |
| `4-respond-*` | Step 3: Supplier A stops, the agents buy from Supplier B |
| `5-recover-*` | Step 4: the key customer orders more |
| `6-result-*` | The result |
| `7-result-steps-*` | The result with "Compare step by step" open |
| `8-conversation-*` | The recorded conversation behind a decision |
| `9-how-it-works-*` | The "How it works" view |
| `10-your-company-*` | "Your company" with sample values (taken before the header of CT6) |
