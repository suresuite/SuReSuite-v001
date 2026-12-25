// The column blocks of the three stage pages.
//
// Components only; the functions they read live in `stageFacts.ts`, and the sentences in
// `stageText.tsx`.
//
// A planner opens these pages with the Policies page beside them and one question: what is
// this column, and what happens if I leave it alone? So every block leads with the heading
// that is on screen, says in plain words what the column is for, and what a RUN does with a
// blank. A cell that changes no result carries a badge that says so, right at its heading.
//
// What a column is called in storage comes last, in one collapsed table (PLAN.md §6.1 Rule 3).

import { ReactNode } from "react";
import { Badge } from "@/components/ui/badge";
import { Section, P, Term, Details, DocLink, DocTable } from "@/components/docs/prose";
import { columnFacts, stageColumns } from "@/components/docs/stageFacts";
import { STAGE_GROUPS, STAGE_TEXT, type ColumnGroup, type PolicyStage } from "@/components/docs/stageText";
import type { ColSpec } from "@/lib/policies/columnSpecs";

function Fact({ label, children }: { label: string; children: ReactNode }) {
  return (
    <div>
      <dt className="inline font-medium text-foreground">{label}</dt>{" "}
      <dd className="inline text-gray-600">{children}</dd>
    </div>
  );
}

/** One column. The anchor is `#<stage>.<stored name>`, so a cell can be linked to. */
function GridColumn({ stage, col }: { stage: PolicyStage; col: ColSpec }) {
  const text = STAGE_TEXT[stage][col.field];
  const f = columnFacts(stage, col);
  const badge = !f.reaches ? "not simulated" : text?.noEffect ? "no effect on results today" : null;
  return (
    <div id={`${stage}.${col.field}`} className="scroll-mt-20 border-t border-border py-4 first:border-t-0">
      <div className="flex flex-wrap items-baseline gap-x-2 gap-y-1">
        <span className="text-[14px] font-semibold text-foreground">{f.heading}</span>
        {f.sub && <span className="font-mono text-[11px] text-gray-600">{f.sub}</span>}
        {badge && (
          <Badge variant="outline" className="border-dashed text-[10px]">
            {badge}
          </Badge>
        )}
        {f.readOnly && f.reaches && (
          <Badge variant="outline" className="text-[10px]">
            read-only
          </Badge>
        )}
      </div>
      {text && (
        <>
          <p className="mt-1.5 max-w-[68ch] text-[14px] leading-[1.6] text-foreground">{text.what}</p>
          {(text.accepts || text.blank || text.shown) && (
            <dl className="mt-2 max-w-[68ch] space-y-1 text-[13px] leading-[1.55]">
              {text.accepts && <Fact label="Accepts:">{text.accepts}</Fact>}
              {text.blank && <Fact label="If you leave it blank:">{text.blank}</Fact>}
              {text.shown && <Fact label="On screen:">{text.shown}</Fact>}
            </dl>
          )}
        </>
      )}
    </div>
  );
}

/**
 * One section per band of the grid, each with its columns in screen order.
 *
 * Sections rather than one long list: a reader jumps to a band from "On this page", and the
 * assistant reads a page section by section.
 */
export function StageColumnSections({
  stage,
  intros = {},
}: {
  stage: PolicyStage;
  /** A sentence or two above a band, keyed by the band's anchor. */
  intros?: Record<string, ReactNode>;
}) {
  const cols = stageColumns(stage);
  return (
    <>
      {STAGE_GROUPS[stage].map((g: ColumnGroup) => (
        <Section key={g.id} id={g.id} title={g.title}>
          {intros[g.id]}
          <div className="rounded-sm border border-[--hair-border] bg-card px-4">
            {g.fields.flatMap((field) =>
              cols.filter((c) => c.field === field).map((c) => <GridColumn key={c.field} stage={stage} col={c} />),
            )}
          </div>
        </Section>
      ))}
    </>
  );
}

/** Screen name, stored name and the file it starts from, for exports and the API. */
export function StageNames({ stage }: { stage: PolicyStage }) {
  const cols = stageColumns(stage);
  return (
    <Section id="stored-names" title="For technical readers">
      <P>
        You do not need this part to use the page. It gives the names you meet in an Excel export, in
        the API and in the <DocLink to="glossary#engine-mapping-report">Engine mapping report</DocLink> of a run.
      </P>
      <Details title="What each column is called when it is stored">
        <DocTable
          head={["On screen", "Stored as", "Starts from the upload", "Read by a run"]}
          rows={cols.map((c) => {
            const f = columnFacts(stage, c);
            return [
              f.heading,
              <Term key="s">{f.stored}</Term>,
              f.startsFrom ? <Term key="u">{f.startsFrom}</Term> : "\u2014",
              f.reaches ? "Yes" : "No",
            ];
          })}
        />
        {cols.some((c) => c.field === "reliability_score") && (
          <p>
            “Yes” means that a run receives the value. For <strong>Reliability</strong> nothing follows from it, because no
            rule uses it.
          </p>
        )}
        <p>
          A value you type is stored on the row, as part of the project&apos;s policy. Your uploaded
          files are never changed by this page.
        </p>
      </Details>
    </Section>
  );
}
