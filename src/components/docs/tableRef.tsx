// The input-table reference block — WP 5.2b, PLAN.md §6.3 section 3.
//
// Components only. The functions and types they read live in `tableFacts.ts`;
// a module that exports both breaks fast refresh for everything importing it.
//
// ── WHY THIS FILE EXISTS ──────────────────────────────────────────────────
//
// A dozen pages document a dozen tables and every one of them answers the same
// questions about every column: what do I type here, what does the upload
// accept, and what happens if I leave it blank. Written twelve times, those
// answers drift twelve ways — which is exactly what `docBodies.tsx` was (§6.1
// (b), D22). Written once and fed from the contract, they cannot.
//
// ── THE THREE RULES THIS FILE ENFORCES BY CONSTRUCTION ────────────────────
//
// **Rule 1 — the name the reader typed leads (§6.1 (a), D21).** `csvHeader` is
// the heading. A page whose heading reads `unit_price` where the file says
// `sell_price` is a failed page: a planner holding products.csv could not find
// one of their own headers in it.
//
// **Rule 2 — every column says what a blank cell does (§5.3 T1), and says every
// rule rather than the first (T2).** `blankRules()` resolves them from the
// contract. Where the contract does not answer, the page says that (T3); there
// is no branch that invents a plausible sentence.
//
// **Rule 3 — the translation comes last (§6.1 Rule 3).** The database's names,
// the engine's names and the constraints are one collapsed section at the end
// of the page. They used to sit under every column, where a planner filling in
// twelve headers scrolled past twelve blocks about somebody else's work.
//
// Nothing here types a column name, a unit, a constraint, a default or an
// engine field. If a page needs a fact this file cannot reach, the fix is a
// sidecar edit and a regenerate — never a literal.

import { ReactNode, useState } from "react";
import { Search } from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { P, Prose, Term, Callout, Section, DocLink, DocTable, Details } from "@/components/docs/prose";
import { ALL_PAGES } from "@/components/docs/registry";
import type { RefColumn, RefTable } from "@/components/docs/generated/reference.generated";
import {
  blankRules,
  computedColumns,
  DIRECT_UPLOADS,
  filled,
  headingUnit,
  isRequired,
  refTable,
  rowKey,
  suppliedColumns,
  typed,
  uploadAssetFor,
} from "@/components/docs/tableFacts";

/** A contract string is a clause; on the page it is a sentence. */
const sentence = (text: string) => (/[.!?]$/.test(text.trim()) ? text.trim() : `${text.trim()}.`);

/** Names in a running sentence: "a, b and c". */
function Names({ names }: { names: string[] }) {
  return (
    <>
      {names.map((n, i) => (
        <span key={n}>
          {i > 0 && (i === names.length - 1 ? " and " : ", ")}
          <Term>{n}</Term>
        </span>
      ))}
    </>
  );
}

// ── one column ─────────────────────────────────────────────────────────────

function Fact({ label, children }: { label: ReactNode; children: ReactNode }) {
  return (
    <div>
      <dt className="inline font-medium text-foreground">{label}</dt>{" "}
      <dd className="inline text-gray-600">{children}</dd>
    </div>
  );
}

/** What the upload accepts, and what stands in for a cell it cannot use. */
function ColumnFacts({ table, c }: { table: RefTable; c: RefColumn }) {
  const required = isRequired(table, c);
  const direct = DIRECT_UPLOADS[table.table];
  const rules = blankRules(c);
  const blankAnswered = required || rules.some((r) => r.when === null);
  return (
    <dl className="mt-2 max-w-[68ch] space-y-1 text-[13px] leading-[1.55]">
      {c.validate && (
        <Fact label="Accepts:">
          <Prose text={sentence(c.validate)} />
        </Fact>
      )}
      {required && (
        <Fact label="If you leave it blank:">
          {direct?.requiredBlank ?? "the upload refuses the row."}
        </Fact>
      )}
      {rules.map((r) => (
        <Fact
          key={r.when ?? "blank"}
          label={r.when === null ? "If you leave it blank:" : <>If <Prose text={r.when} />:</>}
        >
          <Prose text={sentence(r.value)} />
          {r.visibleAs && (
            <>
              {" "}
              Where you see it: <Prose text={sentence(r.visibleAs)} />
            </>
          )}
        </Fact>
      ))}
      {!blankAnswered && !direct && (
        // T3 — publish the blind spot. A plausible sentence here would be a
        // number without a source, which is the one thing T1 forbids outright.
        <Fact label="If you leave it blank:">not recorded. We would rather say so than guess.</Fact>
      )}
    </dl>
  );
}

/**
 * One column, led by the name the reader typed.
 *
 * The anchor is `#<csvHeader>` where there is one, so the upload wizard and a
 * validation finding can deep-link a reader to the exact header they got wrong
 * (§6.4). Where there is no CSV header the anchor is the column name, because
 * that is then the only name the reader has.
 */
function Column({ table, c, note, hidden }: { table: RefTable; c: RefColumn; note?: ReactNode; hidden?: boolean }) {
  const lead = c.csvHeader ?? c.name;
  const unit = headingUnit(c);
  const required = isRequired(table, c);
  return (
    <div id={lead} hidden={hidden} className="scroll-mt-20 border-t border-border py-4 first:border-t-0">
      <div className="flex flex-wrap items-baseline gap-x-2 gap-y-1">
        <span className="font-mono text-sm font-semibold text-foreground">{lead}</span>
        {unit && (
          <span className="text-[12px] text-gray-600">
            <Prose text={unit} />
          </span>
        )}
        <Badge variant={required ? "secondary" : "outline"} className="text-[10px]">
          {required ? "required" : "optional"}
        </Badge>
      </div>
      <p className="mt-1.5 max-w-[68ch] text-[14px] leading-[1.6] text-foreground">
        <Prose text={c.meaning} />
      </p>
      {note && <div className="mt-1.5 max-w-[68ch] text-[14px] leading-[1.6] text-foreground">{note}</div>}
      <ColumnFacts table={table} c={c} />
    </div>
  );
}

/** A heading over part of a long column list, and the headers under it. */
export type ColumnGroup = { title: string; intro?: ReactNode; columns: string[] };

/** From this many columns on, the list gets a filter box. */
const FILTER_FROM = 11;

/**
 * The columns of the file.
 *
 * `notes` lets a page add ONE sentence of context to a specific column — the
 * thing a generated `meaning` cannot carry because it is about the page's own
 * story rather than about the column.
 *
 * `groups` puts headings over a long list. A column no group names is listed
 * at the end under "Other columns", so a header added to the contract appears
 * on the page before anybody edits it.
 */
export function TypedColumns({
  table,
  notes = {},
  groups,
}: {
  table: RefTable;
  notes?: Record<string, ReactNode>;
  groups?: ColumnGroup[];
}) {
  const cols = typed(table);
  const nameOf = (c: RefColumn) => c.csvHeader ?? c.name;
  // A filter, not a search: it hides rows and never reorders them, so contract
  // order survives. Empty by default, which keeps every `#header` anchor
  // visible to the deep link that lands on it.
  const [q, setQ] = useState("");
  const needle = q.trim().toLowerCase();
  const shown = (c: RefColumn) =>
    !needle || `${nameOf(c)} ${c.name} ${c.meaning}`.toLowerCase().includes(needle);

  const required = cols.filter((c) => isRequired(table, c)).map(nameOf);
  const optional = cols.length - required.length;
  const named = new Set((groups ?? []).flatMap((g) => g.columns));
  const rest = cols.filter((c) => !named.has(nameOf(c)));
  const parts: { title: string | null; intro?: ReactNode; cols: RefColumn[] }[] = groups
    ? [
        ...groups.map((g) => ({
          title: g.title,
          intro: g.intro,
          cols: g.columns.flatMap((n) => cols.filter((c) => nameOf(c) === n)),
        })),
        ...(rest.length ? [{ title: "Other columns", cols: rest }] : []),
      ]
    : [{ title: null, cols }];

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <p className="max-w-[68ch] text-[14px] leading-[1.6] text-foreground">
          The file has {cols.length} columns. <Names names={required} />{" "}
          {required.length === 1 ? "is" : "are"} required
          {optional > 0 && (optional === 1 ? "; the other one is optional" : `; the other ${optional} are optional`)}.
        </p>
        {cols.length >= FILTER_FROM && (
          <label className="relative w-full md:w-[200px]">
            <span className="sr-only">Filter columns</span>
            <Search className="pointer-events-none absolute left-2.5 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-gray-600" aria-hidden />
            <input
              type="search"
              value={q}
              onChange={(e) => setQ(e.target.value)}
              placeholder={"Find a column\u2026"}
              className="h-11 w-full rounded-md border border-input bg-background pl-8 pr-2.5 text-[13px] outline-none focus:border-foreground md:h-8"
            />
          </label>
        )}
      </div>
      {parts.map((part) => (
        <div key={part.title ?? "all"} hidden={!part.cols.some(shown)} className="space-y-2">
          {part.title && <h3 className="text-[14px] font-semibold text-foreground">{part.title}</h3>}
          {part.intro && (
            <p className="max-w-[68ch] text-[14px] leading-[1.6] text-foreground">{part.intro}</p>
          )}
          <div className="rounded-sm border border-[--hair-border] bg-card px-4">
            {part.cols.map((c) => (
              <Column key={c.name} table={table} c={c} note={notes[nameOf(c)]} hidden={!shown(c)} />
            ))}
          </div>
        </div>
      ))}
      {!cols.some(shown) && (
        <p className="text-[13px] text-gray-600">No column matches {"\u201c"}{q}{"\u201d"}.</p>
      )}
    </div>
  );
}

// ── the technical half, at the end of the page ─────────────────────────────

/** Column names and what they hold, as a plain list. */
function NameList({ cols }: { cols: RefColumn[] }) {
  return (
    <div className="space-y-3">
      {cols.map((c) => (
        <div key={c.name}>
          <span className="font-mono text-[12px] font-medium text-foreground">{c.name}</span>
          <p className="text-[13px] leading-relaxed text-gray-600">
            <Prose text={c.meaning} />
          </p>
        </div>
      ))}
    </div>
  );
}

function CheckList({ table }: { table: RefTable }) {
  return (
    <ul className="space-y-1.5">
      {table.checks.map((c) => (
        <li key={c.name} className="break-words font-mono text-[11px] leading-relaxed text-gray-600">
          {c.definition}
        </li>
      ))}
    </ul>
  );
}

/**
 * What the database and the engine call things, for whoever needs it.
 *
 * §6.1 Rule 3 — plain language first, notation last, in collapsed blocks. The
 * section keeps the address `#database-rules` that earlier versions of these
 * pages used for the constraints alone.
 */
export function ForTechnicalReaders({ table }: { table: RefTable }) {
  const file = typed(table);
  const system = filled(table);
  const nameOf = (c: RefColumn) => c.csvHeader ?? c.name;
  const read = file.filter((c) => c.engineField);
  return (
    <Section id="database-rules" title="For technical readers">
      <P>
        You do not need this part to fill in the file. The rows are stored in the database table{" "}
        <Term>{table.table}</Term>.
      </P>
      {read.length > 0 && (
        <Details title="What the engine calls each column">
          <DocTable
            head={["Column", "Type", "Engine name", "What happens to the value"]}
            rows={file.map((c) => [
              <span key="n" className="font-mono text-[12px]">{nameOf(c)}</span>,
              <span key="t" className="font-mono text-[12px]">{c.type}</span>,
              c.engineField ? <Prose key="e" text={c.engineField} /> : "Not read by a run",
              c.engineTransform ? <Prose key="x" text={sentence(c.engineTransform)} /> : "\u2014",
            ])}
          />
        </Details>
      )}
      {system.length > 0 && (
        <Details title={`The ${system.length} columns the system fills in`}>
          <NameList cols={system} />
        </Details>
      )}
      {table.checks.length > 0 && (
        <Details title="Rules the database enforces">
          <p>
            One row that breaks one of these rules stops the whole promotion, and nothing is
            written.
          </p>
          <CheckList table={table} />
        </Details>
      )}
    </Section>
  );
}

/** The CHECKs the database enforces, verbatim. Never paraphrased. */
export function DatabaseRules({ table }: { table: RefTable }) {
  if (!table.checks.length) return null;
  return (
    <Section id="database-rules" title="Rules the database enforces">
      <P>
        The database checks these on every write, whoever makes it. A row that breaks one is
        refused.
      </P>
      <div className="rounded-sm border border-border bg-card p-4">
        <CheckList table={table} />
      </div>
    </Section>
  );
}

// ── tables nobody uploads ──────────────────────────────────────────────────

/**
 * What a row of a computed or recorded table is, and where it comes from.
 *
 * An uploaded table's page does not use this: its upload card says the same
 * things as steps. `instead` is the one thing the contract cannot answer — what
 * writes a table that no file loads.
 */
export function HowItLoads({ table, instead }: { table: RefTable; instead?: ReactNode }) {
  const { key, enforced } = rowKey(table);
  return (
    <div className="space-y-3">
      <P>
        <Prose text={table.grain} />
      </P>
      {instead && (
        <Callout title="You do not upload this">
          {instead}
        </Callout>
      )}
      {key.length > 0 && !instead && (
        <P>
          Two rows are the same row when <Names names={key} /> match
          {enforced
            ? ", so uploading a file twice updates its rows instead of doubling them."
            : ". The database does not enforce that, so uploading a file twice stores its rows twice."}
        </P>
      )}
      {table.governance && !table.governance.audited && (
        <P>Changes to this table are not recorded in the audit log.</P>
      )}
    </div>
  );
}

// ── the template ───────────────────────────────────────────────────────────

/**
 * The file a reader downloads, and the header line it contains.
 *
 * Until WP 5.2j this rendered ONLY the synthesised header row, and §4 D110 is
 * what that cost: the product ships fourteen templates in `public/template/`,
 * §6.3 asks every table page for "template", and a reader of this page could
 * not get the file. A header row a person has to paste into a spreadsheet
 * themselves is not the template — it is a description of one.
 *
 * Both are here now: the file first, the header line second for anyone building
 * the file from their own system. Neither is typed — the path comes from the
 * wizard's own declaration through `uploadAssetFor`, and the headers from the
 * contract.
 */
export function TemplateHeaders({ table }: { table: RefTable }) {
  const cols = typed(table);
  const asset = uploadAssetFor(table);
  if (!cols.length && !asset) return null;
  return (
    <div className="space-y-3">
      {asset?.templateFile && (
        <P>
          <a href={asset.templateFile} download className="docs-link">
            Download {asset.templateFile.split("/").pop()}
          </a>
          . Its rows are examples: replace them with your own and keep the first line.
        </P>
      )}
      {cols.length > 0 && (
        <>
          <P>To build the file from your own system instead, use exactly this first line:</P>
          <div className="overflow-x-auto rounded-sm border border-border bg-card p-3">
            <code className="whitespace-pre font-mono text-[12px] text-foreground">
              {cols.map((c) => c.csvHeader ?? c.name).join(",")}
            </code>
          </div>
          <P>
            The order of the columns does not matter; the spelling does. You can leave optional
            columns out. <DocLink to="uploading-data#file-format">Uploading data</DocLink> has the
            rules that hold for every file.
          </P>
        </>
      )}
    </div>
  );
}

// ── tables that are BOTH halves at once (§4 D56) ───────────────────────────

/**
 * One column of a table with no CSV header — the name IS the database name.
 *
 * Rule 1 (lead with the name the reader typed) is satisfied vacuously here and
 * it is worth saying why rather than quietly doing something different: these
 * tables are outside the ingestion contract, so no header-to-column mapping
 * exists for them. The reader sees the database name in their export and in the
 * grid, so the database name is the name they have.
 */
function PlainColumn({ c }: { c: RefColumn }) {
  return (
    <div id={c.name} className="scroll-mt-20 border-t border-border py-3 first:border-t-0">
      <div className="flex flex-wrap items-baseline gap-2">
        <span className="font-mono text-[13px] font-semibold text-foreground">{c.name}</span>
        <span className="text-[11px] text-gray-600">{c.type}</span>
        {c.computedBy && (
          <Badge variant="outline" className="text-[10px]">
            written by {c.computedBy}
          </Badge>
        )}
      </div>
      <p className="mt-1 max-w-[68ch] text-[13px] leading-relaxed text-gray-600">
        <Prose text={c.meaning} />
      </p>
    </div>
  );
}

/**
 * The two halves of a table that holds inputs and outputs in the same row.
 *
 * `network_nodes` and `node_list` each carry columns somebody uploaded beside
 * columns an analysis wrote, which is why "what tier is this table" had no
 * answer for three work packages. The split is rendered from the contract's
 * `computed_by`, so the page cannot get it wrong and cannot go stale.
 */
export function SuppliedAndComputed({ table }: { table: RefTable }) {
  const supplied = suppliedColumns(table);
  const written = computedColumns(table);
  return (
    <div className="space-y-4">
      <div className="rounded-sm border border-border bg-card px-4">
        {supplied.map((c) => (
          <PlainColumn key={c.name} c={c} />
        ))}
      </div>
      {written.length > 0 && (
        <>
          <Callout title={`An analysis writes ${written.length} of the columns`}>
            <p>
              Each one below names the analysis that writes it. When you change your data, these
              values stay as they are until that analysis runs again.{" "}
              <DocLink to="dataset-versions">Dataset versions</DocLink> explains how to tell whether
              a value still belongs to your current data.
            </p>
          </Callout>
          <div className="rounded-sm border border-border bg-card px-4">
            {written.map((c) => (
              <PlainColumn key={c.name} c={c} />
            ))}
          </div>
        </>
      )}
    </div>
  );
}

/** The columns of a table that an analysis writes, for a page that lists the file's own columns first. */
export function ComputedColumns({ table }: { table: RefTable }) {
  return (
    <div className="rounded-sm border border-border bg-card px-4">
      {computedColumns(table).map((c) => (
        <PlainColumn key={c.name} c={c} />
      ))}
    </div>
  );
}

/**
 * Which columns identify a row, for several uploaded tables at once — the
 * table a guide shows before it says "same key updates, new key inserts".
 *
 * Read from the contract through `rowKey`, never typed: a guide that listed
 * the keys by hand would be a second author of every natural key. Columns the
 * server sets (the project, the plant) are named as the scope rather than as
 * something the reader types.
 */
export function RowKeyTable({ tables, caption }: { tables: string[]; caption: string }) {
  const rows = tables.map((name) => {
    const t = refTable(name);
    const { key, enforced } = rowKey(t);
    const serverSet = t.ingestDataset?.serverSet ?? [];
    const page = ALL_PAGES.find((p) => p.table === name);
    return [
      page ? <DocLink to={page.slug}>{page.title}</DocLink> : <span className="font-mono">{name}</span>,
      key.length ? (
        <>
          <span className="font-mono">{key.filter((k) => !serverSet.includes(k)).join(" + ")}</span>
          {!enforced && <span className="text-gray-600"> (not enforced yet)</span>}
        </>
      ) : (
        <span className="text-gray-600">Nothing: every row is added</span>
      ),
    ];
  });
  return <DocTable caption={caption} head={["File", "The same row when these match"]} rows={rows} />;
}
