// The unit table is READ, not restated (§6.3 marks this page G).
//
// `UNIT_DAYS` is imported live from the one table this repository has,
// `supabase/functions/_shared/grading.ts`, which is dependency-free TypeScript
// precisely so that the browser, the edge functions and the tests can all read
// the same object. `contract:units -- --check` generates the SQL mirror from it
// and `unitTableParity.test.ts` pins TypeScript, SQL and Python against each
// other, so a unit added to one and not the others fails the build.
//
// Which column takes which unit is the planner's question and belongs to
// "Units and time periods". This page keeps the complete lists.

import { useMemo } from "react";
import {
  Callout, Defs, DocLink, DocPageTitle, DocTable, P, Prose, Provenance, RelatedCards, Section, Term,
} from "@/components/docs/prose";
import { UNIT_DAYS } from "../../../../supabase/functions/_shared/grading";
import { REFERENCE_TABLES } from "@/components/docs/generated/reference.generated";

/** The word a reader would call each period by; the other spellings follow it. */
const NAMES = ["day", "week", "month", "quarter", "year"];

/** Spellings grouped by the period they mean, shortest period first. */
function periods() {
  return NAMES.map((name) => ({
    name,
    days: UNIT_DAYS[name],
    spellings: Object.keys(UNIT_DAYS).filter((s) => UNIT_DAYS[s] === UNIT_DAYS[name]),
  }));
}

/** Every described column that has a unit, grouped by the unit. */
function columnsByUnit() {
  const by = new Map<string, { table: string; column: string }[]>();
  for (const t of REFERENCE_TABLES) {
    for (const c of t.columns) {
      if (!c.unit) continue;
      if (!by.has(c.unit)) by.set(c.unit, []);
      by.get(c.unit)!.push({ table: t.table, column: c.name });
    }
  }
  return [...by.entries()].sort((a, b) => b[1].length - a[1].length || a[0].localeCompare(b[0]));
}

export default function UnitsAndConventions() {
  const rows = useMemo(periods, []);
  const units = useMemo(columnsByUnit, []);
  const count = units.reduce((n, [, cols]) => n + cols.length, 0);

  return (
    <>
      <DocPageTitle slug="units-and-conventions" />

      <Section id="time-periods" title="How to spell a period">
        <P>
          In a file, the period stands in a column of its own, for example <Term>week</Term> in <Term>time_unit</Term>. These
          words are accepted, in small or capital letters:
        </P>
        <DocTable
          caption="Accepted words for a period"
          head={["Period", "Days", "You may write"]}
          rows={rows.map((r) => [
            r.name.charAt(0).toUpperCase() + r.name.slice(1),
            String(r.days),
            <span key="s" className="flex flex-wrap gap-1.5">
              {r.spellings.map((s) => <Term key={s}>{s}</Term>)}
            </span>,
          ])}
        />
        <P>
          The upload refuses any other word. Only the <DocLink to="demand-forecasts">forecast file</DocLink> is stricter: it
          takes <Term>week</Term> and <Term>month</Term>, and it uses the real calendar months.
        </P>
        <P>
          A year counts as 365.25 days, because every fourth year is one day longer. A month is a twelfth of that, and a
          quarter is a fourth of it.
        </P>
      </Section>

      <Section id="one-table" title="What happens to the number">
        <P>
          When you accept a file, every amount becomes an amount per week, and every time becomes weeks. The converted number
          is the one the application stores and shows. 433 units per month become 433 ÷ 30.4375 × 7 = 99.58 per week. Only a
          forecast keeps its months.
        </P>
        <Callout tone="note" title="A run rounds times to whole weeks">
          <p>
            10 days are stored as 1.43 weeks, but a run waits 1 week. A delivery takes at least one week, however short its
            time is.
          </p>
        </Callout>
        <P>
          <DocLink to="units-and-time-periods">Units and time periods</DocLink> says which column of a file takes which unit.
        </P>
      </Section>

      <Section id="other-conventions" title="Money, shares, numbers and dates">
        <Defs
          items={[
            {
              term: "Money",
              def: "Use one currency in all files. No column names it and nothing converts it. The screens print € whatever you use.",
            },
            {
              term: "Shares",
              def: (
                <>
                  In a file, write a number from 0 to 1: a holding cost of 20% is <Term>0.2</Term>. The upload refuses{" "}
                  <Term>20</Term>. One column is different: <Term>sla_fill_floor_pct</Term> in the customers file takes 95 for
                  95%. On a screen, the label says whether it wants % or a number such as 0.2.
                </>
              ),
            },
            {
              term: "Numbers",
              def: (
                <>
                  The decimal sign is a point: <Term>12.5</Term>. Do not separate thousands. <Term>12.000</Term> is read as 12,
                  without a message. See <DocLink to="uploading-data#file-format">How the file must look</DocLink>.
                </>
              ),
            },
            {
              term: "Amounts",
              def: "Count one material in one unit everywhere. Nothing converts kilograms into pieces or pallets into boxes.",
            },
            { term: "Dates", def: <>Year, month, day: <Term>2026-01-31</Term>.</> },
            {
              term: "Weeks of a run",
              def: (
                <>
                  A run counts its weeks from 0. Week 0 begins on the start date of the project. See{" "}
                  <DocLink to="glossary#run-week">run week</DocLink>.
                </>
              ),
            },
          ]}
        />
      </Section>

      <Section id="fields-with-units" title="Every column that has a unit">
        <P>
          {count} columns have a unit. The name leads to the column in <DocLink to="all-tables">All tables</DocLink>. This is
          the stored unit: a file may use another period, as described above.
        </P>
        <Defs
          items={units.map(([unit, cols]) => ({
            term: <Prose text={unit} />,
            def: (
              <ul className="flex flex-wrap gap-x-3 gap-y-1">
                {cols.map((c) => (
                  <li key={`${c.table}.${c.column}`} className="min-w-0 font-mono text-[12px] [overflow-wrap:anywhere]">
                    <DocLink to={`all-tables#${c.table}.${c.column}`}>{c.table}.{c.column}</DocLink>
                  </li>
                ))}
              </ul>
            ),
          }))}
        />
      </Section>

      <Section id="where-defined" title="For developers">
        <P>
          The words and their days are defined once, as <Term>UNIT_DAYS</Term> in{" "}
          <Term>supabase/functions/_shared/grading.ts</Term>. The first table on this page is read from there. The database and
          the engine have copies, and a test fails when one of them differs.
        </P>
      </Section>

      <Section id="related" title="Next">
        <RelatedCards slugs={["units-and-time-periods", "uploading-data"]} />
      </Section>

      <Provenance from="grading.ts::UNIT_DAYS, read directly, and the unit declarations in the data contract" />
    </>
  );
}
