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

`control-tower/` holds the page `/control-tower` in every state it has today, at 1440 by 900 (`-desktop`) and on an iPhone 13 (`-phone`). They are taken from a production build with no database: everything shown is replayed from the study's files, and the page says so. Retake them with `node scripts/demo/tower-shots.mjs demo-screenshots/control-tower` against a local server on port 4182.

| File | Shows |
|---|---|
| `1-quarter-start` | The first screen: the whole quarter, both plans, one button |
| `2-week-22-sense` | The first warning, traced to Supplier A |
| `3-week-31-respond` | Supplier A stopped; capacity won at Supplier B |
| `4-week-38-recover` | The key customer orders more; the usual plan delivers nothing |
| `5-week-50-end` | After the trouble |
| `6-step-earlier-agents` | "What did each ability add?" with another plan on the right |
| `7-result` | The result, with "Compare step by step" open |
| `8-conversation` | A decision opened in the recorded conversation |
| `9-how-it-works` | The story view |
| `10-your-company` | "Your company": three decisions, drawn with sample values and no database; nothing in it is a result |

The files above this section show the Lab's own agents panel, which is unchanged.
