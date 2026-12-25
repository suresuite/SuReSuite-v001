// §6.3 section 11 — what makes a run slow, and when a stored result is used again.
//
// Checked against: `simulation_run_spec`, `find_reusable_runs` and `create_simulation_run`
// (what makes two runs identical), `_dataset_level_hashes` and `analysis_kinds` (which change
// makes an analysis stale), scsim/scsim/core/engine.py (repeats run one after another, and
// `resolve_warmup` adds up to ten), scsim/scsim/entities/network.py (the size limits).
//
// The ratios were measured with engine 0.8.3 on the example project: 10, 20 and 40 repeats,
// 65, 130 and 260 weeks, and a chain with 500 materials built from copies of the example.

import {
  Bullets,
  Defs,
  DocLink,
  DocPageTitle,
  DocTable,
  InShort,
  P,
  QA,
  RelatedCards,
  Section,
} from "@/components/docs/prose";

export default function PerformanceAndCaching() {
  return (
    <>
      <DocPageTitle slug="performance-and-caching" />

      <InShort
        items={[
          "Repeats and weeks decide how long a run takes. Twice as many take about twice as long.",
          "If you ask for exactly the same run again, the application offers the stored result.",
          "It compares what goes into the run, not how old the result is. If something that matters has changed, it calculates again.",
        ]}
      />

      <Section id="why-a-run-is-slow" title="What makes a run slow">
        <P>The tutorial is calculated within a few seconds. These things add to that:</P>
        <Defs
          items={[
            {
              term: "Repeats",
              def: "They are calculated one after the other. 40 repeats take about four times as long as 10.",
            },
            { term: "Weeks", def: "130 weeks take about twice as long as 65." },
            {
              term: "Size",
              def: "A chain with 500 materials takes about 20 times as long as the tutorial with its two.",
            },
            {
              term: "Automatic warm-up",
              def: (
                <>
                  The engine first makes up to 10 extra repeats to find the{" "}
                  <DocLink to="seeds-replications-confidence#warmup">warm-up</DocLink>. A warm-up that you type yourself
                  saves them.
                </>
              ),
            },
            {
              term: "Waiting",
              def: "The runs of one project are calculated one after the other. The first run after a quiet time also waits until the service has started.",
            },
          ]}
        />
        <P>
          So try things out with 10 repeats, and use{" "}
          <DocLink to="seeds-replications-confidence#how-many">more</DocLink> only for the runs that you decide on.
        </P>
      </Section>

      <Section id="the-rule" title="When a stored result is used again">
        <P>
          Before it calculates, the application looks for a finished run of the same scenario that is identical. It then
          asks:
        </P>
        <P>
          “Identical results already exist from … (3 replication(s), engine …). OK — reuse the stored results (no
          recompute). Cancel — re-run the simulation from scratch.”
        </P>
        <P>
          Choose <strong>OK</strong>. A second calculation gives the same numbers. On a phone the two buttons are called{" "}
          <strong>Reuse results</strong> and <strong>Re-run</strong>.
        </P>
        <Defs
          items={[
            {
              term: "This must be the same",
              def: "All settings of the scenario (weeks, warm-up, repeats, seed, disruptions, responses), the content of the policies, the data that a run reads, and the version of the engine.",
            },
            {
              term: "This may be different",
              def: (
                <>
                  The name and the description of the scenario, and your{" "}
                  <DocLink to="deep-tier-nodes">deep-tier network</DocLink>, because a run does not read it.
                </>
              ),
            },
          ]}
        />
        <P>
          A copy of a scenario counts as another scenario. Its first run is always calculated, even if nothing was
          changed.
        </P>
      </Section>

      <Section id="networks" title="What each change affects">
        <P>
          The measures on the network pages are stored in the same way. Each page depends only on the data it shows:
        </P>
        <DocTable
          head={["You change", "Out of date"]}
          rows={[
            ["A price, a stock level, a capacity", "Runs"],
            ["A bill of materials, a volume per week", "Runs, Product-Level, Process-Level"],
            ["The deep-tier network", "Firm-Level"],
            ["A policy or a setting of a scenario", "Runs"],
          ]}
        />
        <P>
          “Out of date” does not mean lost. The old result stays, and the next request calculates a new one.
        </P>
      </Section>

      <Section id="how-large" title="How large a project may be">
        <P>A run can hold at most:</P>
        <Bullets items={["500 suppliers", "5,000 materials", "500 finished goods", "10,000 customers"]} />
        <P>
          Every row in your lists counts, also a supplier that delivers nothing. The upload accepts more, and no check
          warns you, but the run then fails.
        </P>
      </Section>

      <Section id="what-goes-wrong" title="What goes wrong">
        <QA
          items={[
            {
              q: <>“1 validation error for Network … List should have at most 500 items”</>,
              a: "The project is too large for a run. The line before it names the list, for example suppliers. Make a second project with only the part of the chain that you want to examine.",
            },
            {
              q: "I changed something, and the result is still the same",
              a: (
                <>
                  A result belongs to the last run and does not change by itself. Run the scenario again. If the numbers
                  then stay the same, your change has no effect on this chain, or a run does not read it:{" "}
                  <DocLink to="how-policies-work#what-reaches-the-engine">what reaches the engine</DocLink>.
                </>
              ),
            },
            {
              q: <>“… is already running with identical inputs — showing that run”</>,
              a: "Someone in your project has started exactly this run. You see its progress and get the same result.",
            },
          ]}
        />
      </Section>

      <Section id="related" title="Next">
        <RelatedCards slugs={["seeds-replications-confidence", "simulation-lab"]} />
      </Section>
    </>
  );
}
