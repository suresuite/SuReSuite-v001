<!-- Edit the text, then run: make_video.sh short
     "# ..." is the small line of the header, on screen all the time. "## Section | Title" is the red title.
     Every other line is spoken and is also the subtitle. The screen changes with each line, so keep the number of lines. -->

# Use case 1: Supplier disruption

## Opening | Use case 1: Supplier disruption
Use case 1: supplier disruption.

## Background | The main supplier of Material X is disrupted for 16 weeks.
A manufacturer buys 10 materials from 11 suppliers.
Each product needs Material X, and Supplier X is the main source.
In week 30, Supplier X is disrupted for 16 weeks.
With traditional planning, the average fill rate falls to 76 percent.
Supplier Y is the alternative supplier, but other buyers want its capacity.

## Agent interactions | Seven planning agents replan together every week.
In SuReSuite, seven planning agents replan together every week.
Fulfillment asks two customers to accept a later delivery.
Procurement books 100 units of spare capacity at Supplier Y.
Financial control approves the cost, and production asks for overtime.

## Result | Agent interactions raise the fill rate to 100%.
Replanning every week raises the fill rate to 92 percent.
Overtime and customer negotiation raise it to 100 percent.

## Agentic AI option | The simulation checks every LLM proposal.
The simulation accepts an LLM proposal only if it is better.
