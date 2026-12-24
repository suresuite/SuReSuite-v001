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

`control-tower/` holds the page `/control-tower` as of WP CT29, at 1440 by 900 (`-desktop`) and on an iPhone 13 (`-phone`). The page is a cockpit with use cases. Everything shown is replayed from the study's files, with no database, and the page says so. Retake them with `node scripts/demo/tower-shots.mjs demo-screenshots/control-tower` against a local server on port 4182.

| File | What it shows |
|---|---|
| `1-overview-*` | The cockpit: four figures, the three use cases, the agent team |
| `1-overview-full-*` | The whole overview, with "Why you can trust the plan" |
| `2-prepare-react-*` | Use case 1, first screen: the answer and the scenario inputs |
| `2-prepare-react-full-*` | Use case 1, the whole page: the five blocks |
| `3-agent-card-*` | An agent's card: job, rules, settings |
| `4-run-log-*` | The Run block with the recorded log open |
| `5-draft-message-*` | The drafted message to a stakeholder |
| `6-sense-full-*` | Use case 2, Sense, assess, monitor: the whole page |
| `7-plan-full-*` | Use case 3, Plan a normal week: the whole page |
| `8-info-*` | An (i) explanation open on the overview |
| `9-how-it-works-*` | The "How it works" view |
| `10-your-company-*` | "Your company" for a visitor who is not signed in (the form itself needs a signed-in project) |
