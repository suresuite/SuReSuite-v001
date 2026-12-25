// Section 1 — The data model at a glance. GENERATED CONTENT (docs/PLAN.md §6.3
// marks this page G).
//
// Nothing below types a table name, a grain or a count: they come from
// `generated/dataModel.generated.ts`, which the data-contract generator writes
// from the schema, the sidecars and coverage.yaml, and from the upload routes
// `uploadRoute.test.ts` reads back out of the upload panel. What is typed here
// is the plain-words title of each tier.

import { Badge } from "@/components/ui/badge";
import {
  Defs, DocLink, DocPageTitle, DocTable, InShort, P, Prose, Provenance, RelatedCards, Section, Term,
} from "@/components/docs/prose";
import { ALL_PAGES } from "@/components/docs/registry";
import { COUNTS, TIERS, UNDESCRIBED, type GlanceTable } from "@/components/docs/generated/dataModel.generated";
import { REFERENCE_TABLES } from "@/components/docs/generated/reference.generated";
import { UPLOAD_ROUTES, uploadAssetFor } from "@/components/docs/tableFacts";

/** The manual page that describes a table, if there is one. */
const pageForTable = (table: string) => ALL_PAGES.find((p) => p.table === table);

/** Each tier in a reader's words. A tier missing here falls back to its generated name. */
const TIER_TITLE: Record<string, { title: string; who: string }> = {
  "0": { title: "Tier 0: the files you sent", who: "The upload writes it. Nobody edits it." },
  "1": { title: "Tier 1: rows waiting for approval", who: "The upload writes it. Promote moves the rows on." },
  "2": { title: "Tier 2: the data of your project", who: "You fill it, by uploading files or typing values." },
  "3": { title: "Tier 3: what the application calculates", who: "The application fills it from tier 2. The Node List and the two deep-tier files are stored here too." },
  "4": { title: "Tier 4: your decisions", who: "You and your colleagues fill most of it on Policies and in the Simulation Lab." },
  "5": { title: "Tier 5: results", who: "A run fills it. Nobody edits it." },
  G: { title: "Tier G: people, rights and records", who: "Administrators fill it on the Admin pages, and the application itself." },
  reference: { title: "Reference lists", who: "They are the same for every project. The operator and the application fill them." },
};

// The first sentence describes one record; engineering history stays in source metadata.
const firstSentence = (grain: string) =>
  grain.split(/(?<=\.)\s/)[0].replace(/\s*\([^)]*(?:§4|WP \d)[^)]*\)/g, "").trim();

/** The tables a file fills, in the order of the tabs in the upload panel. */
const TAB_ORDER = Object.keys(UPLOAD_ROUTES);
const FILES = REFERENCE_TABLES.flatMap((t) => {
  const asset = uploadAssetFor(t);
  const route = asset ? UPLOAD_ROUTES[asset.id] : null;
  const page = pageForTable(t.table);
  return asset && route && page ? [{ id: asset.id, table: t.table, page, route }] : [];
}).sort((a, b) => TAB_ORDER.indexOf(a.id) - TAB_ORDER.indexOf(b.id));

/** One tier's tables. A list, not a table: the sentence and the link stay readable on a phone. */
function TableList({ tables }: { tables: GlanceTable[] }) {
  return (
    <dl className="divide-y divide-[--hair-divider] rounded-lg border border-border">
      {tables.map(({ table, grain, columns }) => {
        const page = pageForTable(table);
        return (
          <div key={table} className="grid grid-cols-1 gap-1 px-4 py-3 md:grid-cols-[15rem_minmax(0,1fr)] md:gap-6">
            <dt>
              <span className="break-words font-mono text-[12.5px] font-medium text-foreground">{table}</span>
              <span className="block text-[12px] text-muted-foreground">{columns} columns</span>
            </dt>
            <dd className="min-w-0 text-[13.5px] leading-[1.6] text-gray-600">
              <Prose text={firstSentence(grain)} />{" "}
              <DocLink to={page ? page.slug : `all-tables#${table}`}>{page ? page.title : "Its columns"}</DocLink>
            </dd>
          </div>
        );
      })}
    </dl>
  );
}

export default function DataModelAtAGlance() {
  return (
    <>
      <DocPageTitle slug="data-model" />
      <InShort
        items={[
          "You do not need this page to work with SuReSuite. It is for researchers, administrators and developers.",
          <>
            It lists all {COUNTS.tablesInSchema} tables, sorted by the{" "}
            <DocLink to="how-suresuite-is-designed">six tiers</DocLink> your data passes through.
          </>,
          <>
            Looking for one column? <DocLink to="field-index">Field index</DocLink> finds it by its name.
          </>,
        ]}
      />

      <Section id="how-to-read-this" title="How to read this page">
        <Defs
          items={[
            {
              term: "The tier",
              def: "It tells you who fills a table. To correct a number, change tier 2 or tier 4; the application calculates tiers 3 and 5.",
            },
            {
              term: "The table name",
              def: (
                <>
                  The name inside the database, for example <Term>bom_single_level</Term>. The screens do not use it.
                </>
              ),
            },
            {
              term: "The sentence beside it",
              def: "It says what one row of the table stands for. Read it before you add up rows.",
            },
            {
              term: "The link",
              def: "It leads to the page about the table. Where there is no such page, it leads to the list of its columns.",
            },
          ]}
        />
        <P>
          {COUNTS.tablesDescribed} tables are described column by column, {COUNTS.columnsDescribed.toLocaleString("en-US")}{" "}
          columns in all. The other {COUNTS.tablesUndescribed} are{" "}
          <a href="#not-yet-described" className="docs-link">named at the end</a>, so that nothing is hidden.
        </P>
      </Section>

      <Section id="files" title="Which file fills which table">
        <DocTable
          caption="The tabs of the upload panel, and the tables they fill."
          head={["Tab in the upload panel", "Table, and the page about it"]}
          rows={FILES.map(({ table, page, route }) => [
            <span key="r">
              <strong>{route.tab}</strong>
              {route.choose ? <> › <strong>{route.choose}</strong></> : null}
            </span>,
            <span key="t">
              <Term>{table}</Term>
              <span className="mt-1 block"><DocLink to={page.slug}>{page.title}</DocLink></span>
            </span>,
          ])}
        />
      </Section>

      {TIERS.map((tier) => (
        <Section
          key={tier.tier}
          id={`tier-${tier.tier.toLowerCase()}`}
          title={TIER_TITLE[tier.tier]?.title ?? `Tier ${tier.tier}`}
        >
          <P>{TIER_TITLE[tier.tier]?.who ?? tier.name}</P>
          <TableList tables={tier.tables} />
        </Section>
      ))}

      <Section id="not-yet-described" title="Tables without a description">
        <P>
          These {COUNTS.tablesUndescribed} tables exist, but nobody has described their columns yet. Most of them belong to the
          assistant and to the programming interface.
        </P>
        {UNDESCRIBED.map((group) => (
          <div key={group.wp} className="rounded-sm border border-border bg-card p-4 shadow-xs">
            <div className="mb-2">
              <Badge variant="outline">
                {group.tables.length} {group.tables.length === 1 ? "table" : "tables"}
              </Badge>
            </div>
            <ul className="flex flex-wrap gap-1.5">
              {group.tables.map((t) => (
                <li key={t.table}>
                  <span className="rounded-sm border border-border bg-muted/50 px-1.5 py-0.5 font-mono text-[11px] text-muted-foreground">
                    {t.table}
                  </span>
                </li>
              ))}
            </ul>
          </div>
        ))}
      </Section>

      <Section id="the-detailed-index" title="Next">
        <RelatedCards slugs={["all-tables", "field-index"]} />
      </Section>

      <Provenance from="the schema, the table descriptions in the data contract, and the coverage record" />
    </>
  );
}
