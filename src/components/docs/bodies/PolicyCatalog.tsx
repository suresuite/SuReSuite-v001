// Policies: the catalog. Which policies exist and whether they are implemented is the
// engine's registry export; what each one does in plain words, and where it is on screen,
// is `policyText.tsx`, which a test holds complete.

import {
  DocPageTitle, Section, P, Details, DocTable, RelatedCards, Term, DocLink,
} from "@/components/docs/prose";
import { Badge } from "@/components/ui/badge";
import { CATALOG_TEXT } from "@/components/docs/policyText";
import { policyCatalog, engineVersion, type RegistryPolicy } from "@/lib/policies/registryAccess";

const STAGE_TITLE: Record<string, string> = {
  supplier: "Suppliers",
  plant: "Materials and production",
  transport: "Transport",
  customer: "Customers",
  cross: "Several stages at once",
};

const isLive = (p: RegistryPolicy) => p.status === "implemented";

function PolicyCard({ p }: { p: RegistryPolicy }) {
  const text = CATALOG_TEXT[p.id];
  return (
    <div id={p.id} className="scroll-mt-20 rounded-lg border border-border px-4 py-3">
      <div className="flex flex-wrap items-center gap-2">
        <h3 className="text-[14px] font-semibold text-foreground">{text?.title ?? p.id.replace(/_/g, " ")}</h3>
        <Badge variant={isLive(p) ? "secondary" : "outline"} className="text-[10px]">
          {p.status}
        </Badge>
      </div>
      <p className="mt-1 max-w-[68ch] text-[13.5px] leading-[1.6] text-gray-600">{text?.what ?? p.summary}</p>
      {text?.where && (
        <p className="mt-1 max-w-[68ch] text-[13.5px] leading-[1.6] text-gray-600">
          <span className="font-medium text-foreground">Where you set it:</span> {text.where}
        </p>
      )}
    </div>
  );
}

export default function PolicyCatalog() {
  const all = policyCatalog();
  const stages = [...new Set(all.map((p) => p.stage))].sort(
    (a, b) => Object.keys(STAGE_TITLE).indexOf(a) - Object.keys(STAGE_TITLE).indexOf(b),
  );
  const live = all.filter(isLive);
  const onScreen = live.filter((p) => !CATALOG_TEXT[p.id]?.noControl).length;

  return (
    <>
      <DocPageTitle slug="policy-catalog" />

      <Section id="how-to-read-this" title="How to read this page">
        <P>
          The catalog has {all.length} policies. {live.length} are <strong>implemented</strong>: the simulation can
          do them, and you can set {onScreen} of them on a screen. The card says where. The other{" "}
          {all.length - live.length} are <strong>planned</strong>: a run cannot do them yet. They are listed so that
          you can see what a result does not cover. There is no date for them.
        </P>
        <P>
          Several policies are responses to a disruption, and you switch them on in the Simulation Lab.{" "}
          <DocLink to="recovery-playbooks">Recovery playbooks</DocLink> explains each one.
        </P>
      </Section>

      {stages.map((s) => (
        <Section key={s} id={`stage-${s}`} title={STAGE_TITLE[s] ?? s}>
          <div className="space-y-3">
            {all
              .filter((p) => p.stage === s)
              .sort((a, b) => Number(isLive(b)) - Number(isLive(a)))
              .map((p) => (
                <PolicyCard key={p.id} p={p} />
              ))}
          </div>
        </Section>
      ))}

      <Section id="stored-names" title="For technical readers">
        <Details title="The catalog numbers and stored names">
          <DocTable
            caption={`Engine ${engineVersion()}. The number is the one used in the design documents and in papers.`}
            head={["Number", "Policy", "Stored as", "Parameters"]}
            rows={all.map((p) => [
              p.catalog_ref,
              CATALOG_TEXT[p.id]?.title ?? p.id,
              <Term key={p.id}>{p.id}</Term>,
              Object.keys(p.params_schema?.properties ?? {}).join(", ") || "\u2014",
            ])}
          />
        </Details>
      </Section>

      <Section id="related" title="Next">
        <RelatedCards slugs={["policy-types", "recovery-playbooks"]} />
      </Section>
    </>
  );
}
