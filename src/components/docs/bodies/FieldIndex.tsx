// GENERATED CONTENT (§6.3 section 15 marks this page G).
//
// Every entry is derived from `reference.generated.ts` at render time: the same
// data "All tables" renders, flattened and sorted. There is no second list to
// fall out of step with the first, which is the point. A field index maintained
// by hand is a field index that is wrong about exactly the field you looked up.
//
// A column of a file links to the page of that file, where it is explained with
// examples; every other column links to its row in "All tables". Which columns
// belong to a file is asked of `typed()` (see `AllTables.tsx`).

import { useMemo, useState } from "react";
import { Input } from "@/components/ui/input";
import {
  DocLink, DocPageTitle, P, Prose, Provenance, RelatedCards, Section, Term,
} from "@/components/docs/prose";
import { ALL_PAGES } from "@/components/docs/registry";
import { REFERENCE_TABLES, REFERENCE_COLUMN_COUNT } from "@/components/docs/generated/reference.generated";
import { typed, uploadAssetFor, UPLOAD_ROUTES } from "@/components/docs/tableFacts";

type Entry = {
  name: string;
  table: string;
  type: string;
  unit: string | null;
  /** The first sentence of what the column means. */
  means: string;
  /** The title of the page about the file it belongs to; `null` for a column no file fills. */
  file: string | null;
  to: string;
};

/** The first sentence of a description; an abbreviation does not end it. */
const firstSentence = (text: string) => text.split(/(?<=[.?!])(?<!\b(?:e\.g|i\.e)\.)\s+(?=[A-Z`“"(\d])/)[0];

/** Every column of every described table, A to Z. */
function buildIndex(): Entry[] {
  const out: Entry[] = [];
  for (const t of REFERENCE_TABLES) {
    const asset = uploadAssetFor(t);
    const page = asset && UPLOAD_ROUTES[asset.id] ? ALL_PAGES.find((p) => p.table === t.table) : undefined;
    const file = new Set(page ? typed(t).map((c) => c.name) : []);
    for (const c of t.columns) {
      const mine = page && file.has(c.name);
      out.push({
        name: c.csvHeader ?? c.name,
        table: t.table,
        type: c.type,
        unit: c.unit,
        means: firstSentence(c.meaning),
        file: mine ? page.title : null,
        to: mine ? `${page.slug}#${c.csvHeader ?? c.name}` : `all-tables#${t.table}.${c.name}`,
      });
    }
  }
  // A file's own columns first: whoever looks up `lead_time` holds a file.
  return out.sort(
    (a, b) =>
      a.name.localeCompare(b.name) || Number(b.file !== null) - Number(a.file !== null) || a.table.localeCompare(b.table),
  );
}

export default function FieldIndex() {
  const all = useMemo(buildIndex, []);
  const [q, setQ] = useState("");

  const shown = useMemo(() => {
    const needle = q.trim().toLowerCase();
    if (!needle) return all;
    return all.filter((e) => e.name.toLowerCase().includes(needle) || e.table.toLowerCase().includes(needle));
  }, [all, q]);

  return (
    <>
      <DocPageTitle slug="field-index" />

      <Section id="how-to-use-this" title="How to use this page">
        <P>
          Type a column name, or a part of it. Each line says in one sentence what the column holds, and the name leads to
          the full description.
        </P>
        <P>
          A line marked with a file, for example <strong>Products</strong>, is a column of that file. Every other column is
          filled on a screen or by the application itself. The list has {REFERENCE_COLUMN_COUNT.toLocaleString("en-US")} columns of {REFERENCE_TABLES.length}{" "}
          tables; <DocLink to="data-model">The data model at a glance</DocLink> shows how the tables belong together.
        </P>
      </Section>

      <Section id="the-index" title="The index">
        <div className="sticky top-14 z-10 -mx-1 bg-background/95 px-1 py-2 backdrop-blur">
          <Input
            value={q}
            onChange={(e) => setQ(e.target.value)}
            placeholder="Column or table name"
            aria-label="Filter the columns by name"
            className="h-11 md:h-9"
          />
          <p className="mt-2 text-[12px] text-muted-foreground" aria-live="polite">
            {shown.length.toLocaleString("en-US")} of {all.length.toLocaleString("en-US")} columns
          </p>
        </div>

        {shown.length === 0 ? (
          <P>
            No column or table is called “{q}”. A few tables have no description yet; their names are{" "}
            <DocLink to="all-tables#not-yet-described">at the end of All tables</DocLink>.
          </P>
        ) : (
          <dl className="divide-y divide-[--hair-divider] rounded-lg border border-border">
            {shown.map((e) => (
              <div
                key={`${e.table}.${e.name}`}
                className="grid grid-cols-1 gap-1 px-4 py-2.5 md:grid-cols-[14rem_minmax(0,1fr)] md:gap-6"
              >
                <dt className="min-w-0">
                  <DocLink to={e.to}><span className="break-words font-mono text-[12.5px]">{e.name}</span></DocLink>
                  <span className="block text-[12px] leading-[1.5] text-muted-foreground">
                    {e.file ? <strong className="font-medium text-foreground">{e.file}</strong> : <Term>{e.table}</Term>}
                  </span>
                </dt>
                <dd className="min-w-0 text-[13.5px] leading-[1.6] text-gray-600">
                  <Prose text={e.means} />{" "}
                  <span className="text-[12px] text-muted-foreground">
                    <span className="font-mono">{e.type}</span>
                    {e.unit && <>, <Prose text={e.unit} /></>}
                  </span>
                </dd>
              </div>
            ))}
          </dl>
        )}
      </Section>

      <Section id="related" title="Next">
        <RelatedCards slugs={["all-tables", "uploading-data"]} />
      </Section>

      <Provenance from="every column of every sidecar in the data contract" />
    </>
  );
}
