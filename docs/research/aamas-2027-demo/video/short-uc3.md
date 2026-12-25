<!-- Edit the text, then run: make_video.sh short3
     The same rules as in short-uc1.md: one sentence per line, keep the number of lines, "(slow)" for a slower line. -->

# Use case 3: Business as usual
> Finally, let us move to use case 3.

## Scenario | No supplier is disrupted, but demand rises.
In this use case, we plan under business as usual.
No supplier is disrupted, but a key customer orders 80 percent more.
The user sets how often the agents plan, and how far they look ahead. (slow)

## Live run | The user runs the simulation live.
Then the user starts a live simulation in the browser.

## Agents | The agents replan every week.
Every week, the agents update the plan.
In week 42, fulfillment asks two customers to accept a later delivery, and both agree. (slow)
Production asks for overtime. (slow)
The planning lead tests alternative plans in the digital shadow and keeps the best. (slow)

## Result | The agents keep the deliveries.
In this live run, the fill rate rises from 91 to 100 percent.

## Control | The user makes the final decision.
The engine version and the seed are recorded, so each run can be repeated. (slow)
In the end, the user decides whether to adopt the plan.
