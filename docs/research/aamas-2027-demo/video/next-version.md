# Feedback of 26 December 2026 on the 4:58 video

All six points are done in the version of the same day.

| # | Where | Change |
|---|---|---|
| 1 | All files | Deliver the 4K video only. No 1080p copy. |
| 2 | Title page | Use the title of the paper, word for word from `main.tex`: "SuReSuite: A Supply Chain Resilience Co-simulation Suite with Planning Agents and Controlled LLMs". Today the page says "SuReSuite: Supply chain Resilience Suite". |
| 3 | Content page | Remove the two pictures. Show only the four sections, larger: 1 Platform and agents, 2 Demo supply chain, 3 Three use cases, 4 LLM user interface. |
| 4 | LLM part, last question (€5,000) | Show the way to the recommendation in three steps: the stress test finds the nexus supplier or part; simulated scenarios compare the strategies within the budget; the answer recommends the strategy that improves resilience most for this budget. |
| 5 | Everywhere | Use the words of the manuscript of 26 December: "Supply Chain Resilience Suite" with capital letters, and "illustrative case" where the video says "pilot". |
| 6 | Last page | Use the acknowledgement of the manuscript: Claude Opus 5.5 and 5.6, for code assistance, video production assistance, and language editing. |

## How change 4 was made

- The stress test ranks S-PRINT (Neckar Label Print) first. It is also the supplier with the highest nexus score.
- Four runs of the engine compare no response with three strategies for a disruption of S-PRINT for 9 weeks from week 26, 30 replications each: spare capacity (97.6% of the demand), the standard mix of the planning agents (99.7%), and extra stock for 9 weeks (100%). Without a response it is 89.8%. Each strategy has €5,000 to prepare.
- The answer is what the chat code of the platform wrote from these runs (`pi/film/thread.ts`).
