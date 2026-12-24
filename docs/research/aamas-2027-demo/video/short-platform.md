<!-- The opening of the video: the users, the architecture (Fig. 1 of the paper) and what is new. Edit the text, then run: make_video.sh platform
     The same rules as in short-uc1.md: one sentence per line, keep the number of lines, "(slow)" for a slower line. -->

# SuReSuite: Supply chain Resilience Suite

## Users | Planners must replan quickly after a disruption.
When a supplier is disrupted, a manufacturer must replan quickly.
SuReSuite supports planners and managers with a multi-agent system.

## Agents | Seven planning agents negotiate and replan every week.
Seven planning agents negotiate with supplier and customer agents through FIPA messages. (slow)
They replan every week in a simulation engine.

## Agentic AI | LLMs propose, and the simulation decides.
As an option, LLM advisors propose planning parameters.
A simulation check accepts only better proposals.

## Trust | The user understands the agents, and the data are protected.
An LLM assistant explains the agents' decisions.
Role-based access protects the data.
