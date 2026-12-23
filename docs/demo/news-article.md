# The news article the demo reads

> AUTHORED, and **fictional**. No company, union, place or person in it exists. It is the
> one fixed input the demonstration's LLM agents read: the Disruption Sentinel drafts an
> alert from it, and the risk manager judges it (`docs/demo/storyline.md` §5b). The text
> between the two lines below is what an agent is given, word for word; the study reads
> it from this file (`scsim/scripts/control_tower_llm.py`), so changing a word here
> changes the recorded brief's hash and needs a new recording.
>
> One report is not enough for the software: the Disruption Sentinel files an alert on a
> news event only when three independent sources report it (or one official register).
> The two short reports further down are the other two, as fictional as the first. The
> end-to-end test `eval/demo_sentinel_moment_test.ts` reads all three from this file.
>
> The three reports are given to the software as the registered demonstration sources
> `demo-report-1`, `demo-report-2` and `demo-report-3`, never as a real news agency. A
> deployment accepts those sources only with `DEMO_SOURCES_ENABLED=true`, and an alert
> drafted from them is titled "(fictional, for demonstration)".

<!-- article:start -->
**Strike to halt Tavora Castings from next quarter, union says**

*Regional Industry Wire, fictional. Week 22.*

Workers at Tavora Castings, a maker of cast aluminium housings, voted yesterday to
strike after pay talks with the company broke down. The union said the walkout will
begin in eight weeks, when the current agreement runs out, and will continue "until
there is an offer on the table". Tavora confirmed the vote and said it would keep
talking, but that it had no plan to run the foundry without its regular crews.

Tavora is the only source of housings for several component makers in the region.
Two of them said they hold about two weeks of stock. An industry analyst expects a
stoppage of ten to eighteen weeks, pointing to the last dispute at the plant, which
lasted fourteen.

In the company's supply map, Tavora Castings is the firm recorded as **T2-X**.
<!-- article:end -->

## The two reports that corroborate it

<!-- report-2:start -->
**Tavora Castings workers to walk out in eight weeks**

*Foundry Trade Daily, fictional.* The union at Tavora Castings confirmed a strike vote on Tuesday. Deliveries of housings from Tavora Castings are expected to stop when the walkout begins.
<!-- report-2:end -->

<!-- report-3:start -->
**No deal at Tavora Castings as strike date is set**

*Coastal Business Gazette, fictional.* Talks between Tavora Castings and its workforce ended without agreement, and a strike date has been set. Tavora Castings said customers had been told to expect a stoppage.
<!-- report-3:end -->
