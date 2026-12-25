// Section 3 — Units and time periods.
//
// Which column a unit applies to, asked of the contract: every table on this
// page is read from the sidecars' `unit`, `unit_column` and
// `normalize_at_promotion`, never typed. The spellings live in
// `supabase/functions/_shared/grading.ts` and are listed by "Units &
// conventions"; this page links there.
//
// Only files with a page in the manual are listed. The two tier-supplier files
// have a sidecar and no upload, so a planner has no file to write a unit into.

import {
  PageTitle, Section, P, Callout, DocTable, Prose, RelatedCards, Term, DocLink, Provenance,
} from "@/components/docs/prose";
import { DocFigure } from "@/components/docs/DocFigure";
import { ALL_PAGES } from "@/components/docs/registry";
import { REFERENCE_TABLES } from "@/components/docs/generated/reference.generated";
import type { RefColumn } from "@/components/docs/generated/reference.generated";

type Row = { file: string; slug: string; c: RefColumn; header: string };

/** Every uploaded column with a unit, under the title of the page that describes its file. */
const ROWS: Row[] = REFERENCE_TABLES.flatMap((t) => {
  const page = ALL_PAGES.find((p) => p.table === t.table);
  if (!page) return [];
  return t.columns
    .filter((c) => c.csvHeader && c.unit)
    .map((c) => ({ file: page.title, slug: page.slug, c, header: c.csvHeader! }));
});

const isTime = (r: Row) => r.c.unit === "weeks";

/** An amount or a time whose unit another column names. */
function OwnUnitTable({ rows, caption }: { rows: Row[]; caption: string }) {
  return (
    <DocTable
      caption={caption}
      head={["Number", "Its unit column", "File"]}
      rows={rows.map((r) => [
        <Term key="n">{r.header}</Term>,
        r.c.unitColumn ? <Term key="u">{r.c.unitColumn}</Term> : "none: always weeks",
        <DocLink key="f" to={r.slug}>{r.file}</DocLink>,
      ])}
    />
  );
}

export default function UnitsAndTimePeriods() {
  const amounts = ROWS.filter((r) => r.c.unitColumn && !isTime(r));
  const times = ROWS.filter(isTime);
  const fixed = ROWS.filter((r) => !r.c.unitColumn && !isTime(r));

  return (
    <>
      <PageTitle lead="A period is written in a column of its own, beside the number it belongs to. Two numbers on one row can have two different units. Every other number has a fixed unit.">
        Units and time periods
      </PageTitle>

      <Section id="the-one-rule" title="Two numbers, two units">
        <P>
          An inbound row says how much you buy and how long a delivery takes. Each of the two numbers has
          its own unit column:
        </P>
        <DocFigure id="two-periods" />
        <Callout tone="warning" title="A blank unit means weeks">
          <p>
            Say your supplier quotes 14 days. Write 14 in <Term>lead_time</Term> and{" "}
            <Term>day</Term> in <Term>lead_time_unit</Term>. If you leave the unit blank, a run waits 14
            weeks for every delivery. No message appears, because 14 weeks is possible too.
          </p>
        </Callout>
      </Section>

      <Section id="rates" title="Amounts per period">
        <P>
          These numbers say how much moves or is wanted in one period. Write the period in the column
          beside them:
        </P>
        <OwnUnitTable rows={amounts} caption="Amounts and the column that holds their period" />
      </Section>

      <Section id="durations" title="Delivery and production times">
        <P>These numbers say how long something takes:</P>
        <OwnUnitTable rows={times} caption="Times and the column that holds their unit" />
      </Section>

      <Section id="after-the-upload" title="Why your numbers look different after the upload">
        <P>
          A run works in weeks. The upload therefore converts every amount to units per week and every
          time to weeks, and stores the result. 433 units per month become 99.58 per week, and 14 days
          become 2 weeks. That is what <strong>View data</strong> and the exports show. A forecast keeps
          its months.
        </P>
      </Section>

      <Section id="fixed" title="Numbers with a fixed unit">
        <P>
          Use <strong>one currency</strong> for all prices and costs in all files. No column names it, and
          the application prints € on its screens whatever you use.
        </P>
        <P>
          Write <strong>a share as a number from 0 to 1</strong>: 0.2 for 20%. One column is different:{" "}
          <Term>sla_fill_floor_pct</Term> in the customers file counts from 0 to 100, so 95 means 95%.
        </P>
        <DocTable
          caption="Uploaded columns with a fixed unit"
          head={["Column", "Unit", "File"]}
          rows={fixed.map((r) => [
            <Term key="n">{r.header}</Term>,
            <Prose key="u" text={r.c.unit!} />,
            <DocLink key="f" to={r.slug}>{r.file}</DocLink>,
          ])}
        />
      </Section>

      <Section id="spellings" title="How to spell a period">
        <P>
          Write <Term>day</Term>, <Term>week</Term>, <Term>month</Term>, <Term>quarter</Term> or{" "}
          <Term>year</Term>. Common spellings such as <Term>weekly</Term> and <Term>days</Term> work too;{" "}
          <DocLink to="units-and-conventions">Units &amp; conventions</DocLink> lists them all. The upload
          refuses any other word, such as <Term>fortnight</Term>, and says that it “is not a period this
          system knows”.
        </P>
        <P>
          A month counts as 30.4375 days, a quarter as 91.3125 and a year as 365.25. Only a{" "}
          <DocLink to="demand-forecasts#spread">forecast</DocLink> uses the real calendar months. Its file
          accepts <Term>week</Term> and <Term>month</Term> and nothing else.
        </P>
      </Section>

      <Section id="related" title="Next">
        <RelatedCards slugs={["uploading-data", "units-and-conventions"]} />
      </Section>

      <Provenance from="every sidecar's unit, unit_column and normalize_at_promotion declarations" />
    </>
  );
}
