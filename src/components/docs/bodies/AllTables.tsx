// GENERATED CONTENT, authored narrative (§6.3 section 15 marks this page G).
//
// Not one table name, column name, type, unit, constraint or substitution below
// is typed. They come from `generated/reference.generated.ts`, which the data
// contract emits from the sidecars, and from `generated/dataModel.generated.ts`
// for the tables nothing describes yet. If you find yourself about to type a
// column name into this file, the answer is a sidecar edit.
//
// THE HONESTY CONDITION (§5.3 T3): every table in the schema appears, either
// with its columns or in the list of tables without a description. A page
// called "All tables" that showed only the described ones would be making a
// false claim by omission.
//
// Which columns come from a file is asked of `typed()`, never of `csvHeader`
// alone: the node list and the two deep-tier files have no header mapping in
// the contract (§4 D56), and a page that tested the header called every one of
// their columns "not uploaded". `referencePages.test.tsx` holds that.

import {
  DocLink, DocPageTitle, DocTable, Details, Bullets, P, Prose, Provenance, RelatedCards, Section, Term,
} from "@/components/docs/prose";
import { ALL_PAGES } from "@/components/docs/registry";
import { REFERENCE_TABLES, type RefColumn, type RefTable } from "@/components/docs/generated/reference.generated";
import { COUNTS, TIERS, UNDESCRIBED } from "@/components/docs/generated/dataModel.generated";
import {
  blankRules, DIRECT_UPLOADS, isRequired, rowKey, typed, uploadAssetFor, UPLOAD_ROUTES,
} from "@/components/docs/tableFacts";
import { TIER_TEXT } from "@/components/docs/tierText";

const pageForTable = (table: string) => ALL_PAGES.find((p) => p.table === table);

/** The place in the upload panel that fills a table, or `null`. */
function routeOf(t: RefTable) {
  const asset = uploadAssetFor(t);
  return asset ? UPLOAD_ROUTES[asset.id] : null;
}

/** Tables a file fills, in the order of the tabs; then every other one by tier. */
const TAB_ORDER = Object.keys(UPLOAD_ROUTES);
const FILE_TABLES = REFERENCE_TABLES.filter(routeOf).sort(
  (a, b) => TAB_ORDER.indexOf(uploadAssetFor(a)!.id) - TAB_ORDER.indexOf(uploadAssetFor(b)!.id),
);
const GROUPS: { key: string; title: string; tables: RefTable[] }[] = [
  { key: "files", title: "Filled by your files", tables: FILE_TABLES },
  ...TIERS.map((tier) => ({
    key: tier.tier,
    title: TIER_TEXT[tier.tier].title,
    tables: REFERENCE_TABLES.filter((t) => t.tier === tier.tier && !FILE_TABLES.includes(t)),
  })).filter((g) => g.tables.length > 0),
];

const sentence = (text: string) => (/[.!?]$/.test(text.trim()) ? text.trim() : `${text.trim()}.`);

function Codes({ names }: { names: string[] }) {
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

/** Where the rows come from, what a second upload does, and the page that explains the table. */
function WhereItComesFrom({ t }: { t: RefTable }) {
  const route = routeOf(t);
  const page = pageForTable(t.table);
  if (!page) return null;
  if (!route) return <P><DocLink to={page.slug}>{page.title}</DocLink> explains this table.</P>;
  const { key, enforced } = rowKey(t);
  const own = key.filter((k) => k !== "project_id");
  const again = DIRECT_UPLOADS[t.table]?.again;
  return (
    <P>
      <strong>{route.tab}</strong>
      {route.choose ? <> › <strong>{route.choose}</strong></> : null} in the upload panel fills this table.{" "}
      <DocLink to={page.slug}>{page.title}</DocLink> explains its columns with examples.{" "}
      {again ? (
        <>A second upload of the same rows: <Prose text={again.charAt(0).toLowerCase() + again.slice(1)} /></>
      ) : enforced && own.length > 0 ? (
        <>A second row with the same <Codes names={own} /> replaces the first one.</>
      ) : null}
    </P>
  );
}

function ColumnRow({ table, c, fromFile }: { table: RefTable; c: RefColumn; fromFile: boolean }) {
  const id = `${table.table}.${c.name}`;
  const required = fromFile && isRequired(table, c);
  const flags = [
    fromFile ? (required ? "in your file, required" : "in your file") : null,
    c.primaryKey ? "key" : null,
    !c.nullable && !c.primaryKey && !required ? "never empty" : null,
  ].filter(Boolean);
  return (
    <div id={id} className="scroll-mt-20 grid grid-cols-1 gap-1 px-4 py-3 md:grid-cols-[14rem_minmax(0,1fr)] md:gap-6">
      <dt className="min-w-0">
        <a
          href={`#${id}`}
          className="break-words font-mono text-[12.5px] font-medium text-foreground underline-offset-2 hover:underline"
        >
          {c.name}
        </a>
        <span className="block text-[12px] leading-[1.5] text-muted-foreground">
          <span className="font-mono">{c.type}</span>
          {c.unit && <>, <Prose text={c.unit} /></>}
        </span>
        {flags.length > 0 && <span className="block text-[12px] text-muted-foreground">{flags.join(" · ")}</span>}
      </dt>
      <dd className="min-w-0 space-y-1 text-[13.5px] leading-[1.6] text-gray-600">
        <p><Prose text={c.meaning} /></p>
        {c.validate && (
          <p><span className="font-medium text-foreground">Accepts:</span> <Prose text={sentence(c.validate)} /></p>
        )}
        {blankRules(c).map((r) => (
          <p key={r.when ?? "blank"}>
            <span className="font-medium text-foreground">
              {r.when === null ? "If blank:" : <>If <Prose text={r.when} />:</>}
            </span>{" "}
            <Prose text={sentence(r.value)} />
          </p>
        ))}
        {c.references && (
          <p>
            <span className="font-medium text-foreground">Refers to:</span>{" "}
            {REFERENCE_TABLES.some((t) => t.table === c.references!.table) ? (
              <a href={`#${c.references.table}`} className="docs-link">{c.references.table}</a>
            ) : (
              <Term>{c.references.table}</Term>
            )}
            {c.references.onDelete === "CASCADE" && ", and is deleted with that row"}
            {c.references.onDelete === "SET NULL" && ", and becomes empty when that row is deleted"}.
          </p>
        )}
      </dd>
    </div>
  );
}

function TableSection({ t }: { t: RefTable }) {
  const file = new Set(routeOf(t) ? typed(t).map((c) => c.name) : []);
  // The columns a reader fills come before the ones the application adds.
  const columns = [...t.columns.filter((c) => file.has(c.name)), ...t.columns.filter((c) => !file.has(c.name))];
  return (
    <Section id={t.table} title={t.table}>
      <P><Prose text={t.grain} /></P>
      <WhereItComesFrom t={t} />
      <dl className="divide-y divide-[--hair-divider] rounded-lg border border-border">
        {columns.map((c) => (
          <ColumnRow key={c.name} table={t} c={c} fromFile={file.has(c.name)} />
        ))}
      </dl>
      {t.checks.length > 0 && (
        <Details title="Rules the database enforces, as SQL">
          <ul className="space-y-1.5">
            {t.checks.map((c) => (
              // A CHECK on an enum is a long quoted list with no spaces after
              // its commas: one unbreakable token that spills off a phone and
              // takes the whole page's width with it. `break-words` breaks it.
              <li key={c.name} className="break-words font-mono text-[11px] leading-relaxed text-muted-foreground">
                {c.definition}
              </li>
            ))}
          </ul>
        </Details>
      )}
    </Section>
  );
}

export default function AllTables() {
  return (
    <>
      <DocPageTitle slug="all-tables" />

      <Section id="how-to-read-this" title="How to read this page">
        <P>
          Look here for the exact rule of one column. If you do not know its table, search for the name in the{" "}
          <DocLink to="field-index">Field index</DocLink>. If you are preparing a file, its own page is easier to read;
          every table of the first group links to it.
        </P>
        <Bullets
          items={[
            <><strong>Under the name</strong> stand the type and the unit.</>,
            <>
              <strong>In your file</strong> means that your file fills the column, <strong>required</strong> that the upload
              needs a value. Every other column is filled on a screen or by the application itself.
            </>,
            <><strong>Never empty</strong> means that the database refuses a row without a value.</>,
            <>
              <strong>The name is a link to itself.</strong> Use it to send somebody to one column, for example{" "}
              <DocLink to="all-tables#materials.cost">the cost of a material</DocLink>.
            </>,
          ]}
        />
      </Section>

      <Section id="find-a-table" title="Find a table">
        <DocTable
          caption={`${COUNTS.tablesDescribed} tables with ${COUNTS.columnsDescribed.toLocaleString("en-US")} columns, in the order of this page.`}
          head={["Group", "Tables"]}
          rows={GROUPS.map((g) => [
            <strong key="g">{g.title}</strong>,
            <ul key="t" className="flex flex-wrap gap-x-3 gap-y-1">
              {g.tables.map((t) => (
                <li key={t.table}>
                  <a href={`#${t.table}`} className="docs-link break-words font-mono text-[12px]">{t.table}</a>
                </li>
              ))}
            </ul>,
          ])}
        />
        <P>
          {COUNTS.tablesUndescribed} more tables have no description yet.{" "}
          <a href="#not-yet-described" className="docs-link">Their names</a> are at the end.
        </P>
      </Section>

      {GROUPS.flatMap((g) => g.tables).map((t) => (
        <TableSection key={t.table} t={t} />
      ))}

      <Section id="not-yet-described" title="Tables without a description">
        <P>
          These {COUNTS.tablesUndescribed} tables exist in the database, but nobody has described their columns yet:
        </P>
        <ul className="flex flex-wrap gap-1.5">
          {UNDESCRIBED.flatMap((g) => g.tables).map((t) => (
            <li key={t.table}><Term>{t.table}</Term></li>
          ))}
        </ul>
      </Section>

      <Section id="related" title="Next">
        <RelatedCards slugs={["field-index", "data-model"]} />
      </Section>

      <Provenance from="every sidecar in the data contract, joined to the schema and the engine registry" />
    </>
  );
}
