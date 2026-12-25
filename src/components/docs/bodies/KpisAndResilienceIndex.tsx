// §6.3 section 11 — the results table, row by row.
//
// Which measures a run produces is generated from the engine's code (`RUN_KPIS`), what
// they are called on screen comes from `kpiDisplay.ts`, and the explanations and the
// example numbers live in `kpiText.tsx`, which a test compares with all of them.

import type { ReactNode } from "react";
import {
  PageTitle, InShort, Section, P, Defs, DocTable, Callout, DocLink, Term, RelatedCards, Provenance,
} from "@/components/docs/prose";
import { DocFigure } from "@/components/docs/DocFigure";
import { EXAMPLE_RUNS, INTERNAL_ROWS, KPI_GROUPS, KPI_TEXT, LIBRARY_KPIS, type KpiText } from "@/components/docs/kpiText";
import { kpiDisplay } from "@/lib/sim/kpiDisplay";

/** The three tutorial runs, written the way the screen writes them. */
function exampleLine(key: string, example: NonNullable<KpiText["example"]>): string {
  const shown = (v: number | null) => (v === null ? "not measured" : kpiDisplay(key).format(v));
  const all = example.filter((v): v is number | null => v !== undefined).map(shown);
  if (all.length === EXAMPLE_RUNS.length && new Set(all).size === 1) return `${all[0]} in all three runs`;
  return example
    .map((v, i) => (v === undefined ? null : `${EXAMPLE_RUNS[i].name} ${shown(v)}`))
    .filter(Boolean)
    .join(" · ");
}

function Measures({ keys }: { keys: string[] }) {
  return (
    <dl className="divide-y divide-[--hair-divider] rounded-lg border border-border">
      {keys.map((key) => {
        const { what, example } = KPI_TEXT[key];
        return (
          <div key={key} id={key} className="scroll-mt-20 px-4 py-3">
            <dt className="text-[14px] font-semibold text-foreground">{kpiDisplay(key).label}</dt>
            <dd className="mt-1 max-w-[68ch] text-[13.5px] leading-[1.6] text-gray-600">{what}</dd>
            {example && (
              <dd className="mt-1 max-w-[68ch] text-[13px] leading-[1.6] text-foreground">
                Example: {exampleLine(key, example)}
              </dd>
            )}
          </div>
        );
      })}
    </dl>
  );
}

function Group({ group, intro, after }: { group: keyof typeof KPI_GROUPS; intro?: ReactNode; after?: ReactNode }) {
  const g = KPI_GROUPS[group];
  return (
    <Section id={g.id} title={g.title}>
      {intro}
      <Measures keys={g.keys} />
      {after}
    </Section>
  );
}

export default function KpisAndResilienceIndex() {
  return (
    <>
      <PageTitle lead="Every row of the results table in plain words, in the order of the screen: what it counts, how to read it, and what the example project gives.">
        KPIs &amp; the Resilience Index
      </PageTitle>

      <InShort
        items={[
          <>
            Read four rows first: <strong>Fill rate</strong>, <strong>Lost sales (value)</strong>,{" "}
            <strong>Cost of resilience</strong> and <strong>Time to recover</strong>. The other rows explain them.
          </>,
          <>
            Every number covers only the <DocLink to="glossary#measured-weeks">measured weeks</DocLink> and is the
            average over all repeats of the run.
          </>,
          <>“not measured” is not zero and not an error. The text beside it says why there is no number.</>,
        ]}
      />

      <Section id="how-to-read" title="How to read a row">
        <P>
          The table is called <strong>KPI summary across replications</strong>. You find it in the Simulation Lab,
          stage <strong>4 Results</strong>, below the charts.
        </P>
        <Defs
          items={[
            { term: "Mean", def: <>The average over all repeats (<DocLink to="glossary#replication">replications</DocLink>).</> },
            {
              term: "± 95% CI",
              def: (
                <>
                  How far the true average may lie from the mean. It is 0 in the example, because its demand never
                  changes. See <DocLink to="seeds-replications-confidence#confidence">confidence ranges</DocLink>.
                </>
              ),
            },
            {
              term: "Σ",
              def: "The usual distance of a single repeat from the mean, the standard deviation. The sign looks like a sum, but it is not one.",
            },
            { term: "Min, Max", def: "The lowest and the highest repeat." },
            { term: "N", def: "How many repeats have a number for this row." },
          ]}
        />
        <P>
          For a paper or a report, take the wording from{" "}
          <DocLink to="kpis-and-resilience-index#definitions">Exact definitions</DocLink>.
        </P>
      </Section>

      <Section id="window-and-availability" title="Which weeks count">
        <P>
          Only the measured weeks. The weeks before them, the <DocLink to="glossary#warm-up">warm-up</DocLink>, are left
          out, and so is what is left at the end: a run measures 52 weeks at most, and a shorter run fewer. The example runs
          for 65 weeks. 8 are warm-up, 52 are measured, and 5 are not.{" "}
          <DocLink to="scenarios#the-settings">How to choose these weeks</DocLink>
        </P>
        <P>
          Money and lost units are totals over the measured weeks. Stock is their average, and the backlog is that of the
          worst week.
        </P>
        <P>
          The lines “Example” below give the three runs of{" "}
          <DocLink to="your-first-project">Your first project</DocLink>: <strong>undisturbed</strong>, with the{" "}
          <strong>disruption</strong> (S-BOARD delivers 80% less for four weeks), and the same disruption{" "}
          <strong>with 28 days of stock</strong>. All three are measured over the same weeks.
        </P>
      </Section>

      <Group group="service" />

      <Group
        group="stock"
        intro={
          <P>
            Stock is counted at the end of every week. More of it is neither good nor bad: it costs money and it buys
            time.
          </P>
        }
        after={
          <P>
            Your own validation run shows 453 units and €4,529 instead of 450 and €4,500, because it starts to measure
            in another week.
          </P>
        }
      />

      <Group group="capacity" />

      <Group
        group="cost"
        after={
          <Callout tone="limit" title="It is not your total cost">
            <p>
              The price of materials and production, and the holding cost of ordinary stock, are not in it. Neither
              are finished products that you keep in stock with <strong>FG policy</strong>: 500 finished control units,
              worth €15,000, add nothing. Look at{" "}
              <DocLink to="kpis-and-resilience-index#avg_fg_value">Average finished-goods inventory</DocLink> before you
              call such a solution free.
            </p>
          </Callout>
        }
      />

      <Group
        group="costParts"
        intro={<P>In the example only two of them are ever above 0: the lost sales and the holding of the safety stock.</P>}
      />

      <Group
        group="recovery"
        intro={
          <P>
            These rows appear only if the scenario has a disruption. “Normal” means at most 2 percentage points below
            the average before it began. The screen calls this range the <strong>band</strong>. “Stays there” means three
            weeks in a row.
          </P>
        }
        after={
          <>
            <DocFigure id="resilience-curve" />
            <P>
              If the disruption begins in the first measured week, there is nothing to compare with, and all three rows
              say “had no pre-disruption week to measure against”. Let the event start later.
            </P>
          </>
        }
      />

      <Section id="internal-names" title="Rows with an internal name">
        <P>
          At the end of the table some rows carry the name that the engine uses. The dots stand for a code from your
          files. Shares are written as a decimal here: 0.960 is 96%.
        </P>
        <Defs items={INTERNAL_ROWS.map((r) => ({ term: <Term>{r.name}</Term>, def: r.what }))} />
        <P>
          Rows that begin with <strong>Agents</strong> appear only with{" "}
          <DocLink to="control-tower">coordinating agents</DocLink>. They count what the agents did, for example how many
          plans they issued. They do not say whether it helped.
        </P>
      </Section>

      <Section id="definitions" title="Exact definitions, for a paper">
        <Defs
          items={[
            {
              term: "Fill rate (α)",
              def: "Σ price × units delivered in the week of the order ÷ Σ price × units ordered, over all measured weeks and customers. The screen adds an α, but most textbooks would call it a β measure (β service level), because it asks how much was delivered on time, not in how many weeks nothing was missing. Unlike the usual β, it weighs every unit with its price.",
            },
            {
              term: "Weekly fill rate",
              def: "The same for one week. A week without any order counts as 100%.",
            },
            {
              term: "Measured weeks",
              def: "They begin after the warm-up. Their number is the length of the run less 13, but never more than 52, and they never go past the end of the run.",
            },
            {
              term: "Reported value",
              def: "Mean ± t · s ÷ √n. n is the number of repeats with a value, s their standard deviation, and t the 97.5% quantile of Student's t distribution with n − 1 degrees of freedom.",
            },
            {
              term: "The band",
              def: "The mean weekly fill rate from the end of the warm-up to the start of the first disruption, less 2 percentage points.",
            },
            {
              term: "Time to survive",
              def: "The weeks from the start of the first disruption to the first week below the band. It has no value if service never falls below it.",
            },
            {
              term: "Time to recover",
              def: "The weeks from the start of the first disruption to the first week from which the weekly fill rate stays in the band for three weeks (fewer at the end of the measured weeks). It is 0 if service never falls below the band, and has no value if it does not come back.",
            },
            {
              term: "Repeats without a value",
              def: (
                <>
                  Some repeats have no time to recover or time to survive. They are left out of the mean, and the note under
                  the row says how many (<DocLink to="glossary#censored">censored</DocLink>).
                </>
              ),
            },
            {
              term: "Utilization",
              def: "The sum of what was used ÷ the sum of what was available, not the mean of the weekly values.",
            },
          ]}
        />
      </Section>

      <Section id="index-formula" title="The Resilience Index, for researchers">
        <P>
          <strong>No screen and no run of the application shows a Resilience Index.</strong> It is a score from 0 to
          100 that belongs to the stress-test functions of the Python library <Term>scsim</Term>, where it sorts many
          stress tests into one list.
        </P>
        <P>RI = 100 × [0.35 × (1 − L) + 0.25 × (1 − R) + 0.15 × S + 0.25 × (1 − C)]</P>
        <DocTable
          caption="The formula with the numbers of the example"
          head={["Part", "Disruption", "28 days of stock"]}
          rows={[
            ["L: service loss ÷ measured weeks", "2.1 ÷ 52", "0"],
            ["R: time to recover ÷ measured weeks", "5 ÷ 52", "0"],
            ["S: time to survive ÷ measured weeks", "2 ÷ 52", "1"],
            ["C: cost of resilience ÷ revenue of the undisturbed run", "12,600 ÷ 312,000", "2,400 ÷ 312,000"],
            ["Resilience Index", "80.75", "99.81"],
          ]}
        />
        <P>
          Service that never drops counts as S = 1, and service that never recovers as R = 1. Every part is kept
          between 0 and 1.
        </P>
        <Callout tone="limit" title="Use it to sort, not to decide">
          <p>
            Two supply chains can reach the same score in opposite ways, one cheap and fragile, the other expensive and
            steady. The weights are a choice, and other weights change the order. State them, and show the four parts
            next to the score.
          </p>
        </Callout>
      </Section>

      <Section id="library-measures" title="Other measures of the library">
        <P>These, too, appear on no screen. The library compares runs that share the same random draws.</P>
        <dl className="divide-y divide-[--hair-divider] rounded-lg border border-border">
          {Object.entries(LIBRARY_KPIS).map(([name, what]) => (
            <div key={name} id={name} className="scroll-mt-20 px-4 py-3">
              <dt className="text-[14px]"><Term>{name}</Term></dt>
              <dd className="mt-1 max-w-[68ch] text-[13.5px] leading-[1.6] text-gray-600">{what}</dd>
            </div>
          ))}
        </dl>
      </Section>

      <Section id="related" title="Next">
        <RelatedCards slugs={["reading-your-results", "experiments-and-comparison"]} />
      </Section>

      <Provenance from="the engine's own list of measures and the labels of the results table; the example numbers are compared with the recorded runs of the example project" />
    </>
  );
}
