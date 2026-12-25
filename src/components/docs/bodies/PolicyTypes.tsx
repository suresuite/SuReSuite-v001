// Policies: the ordering rules. Which rules exist and what they are called comes from the
// engine's registry; the sentences are in `policyText.tsx`, which a test holds complete.

import {
  DocPageTitle, Section, P, Bullets, Callout, Defs, DocTable, DocLink, AppLink, RelatedCards, Details,
} from "@/components/docs/prose";
import { DocFigure } from "@/components/docs/DocFigure";
import { POLICY_TYPE_TEXT } from "@/components/docs/policyText";
import { policyCategories } from "@/lib/policies/registryPolicyTypes";

export default function PolicyTypes() {
  const types = policyCategories()
    .flatMap((c) => c.types)
    .filter((t) => POLICY_TYPE_TEXT[t.value]);

  return (
    <>
      <DocPageTitle slug="policy-types" />

      <Section id="what-a-type-is" title="Which rule to choose">
        <P>
          You choose the rule for each material on <AppLink to="/policies">Policies</AppLink> ›{" "}
          <strong>1 Supplier</strong>, in the column <strong>Policy type</strong>. Every new project starts with
          Min-max, and that is a good choice for most materials. Change it only where you really order in
          another way.
        </P>
        <DocTable
          head={["How you order", "Policy type"]}
          rows={types.map((t) => [
            POLICY_TYPE_TEXT[t.value].chooseWhen,
            <DocLink key={t.value} to={`policy-types#type-${t.value}`}>{t.label}</DocLink>,
          ])}
        />
      </Section>

      <Section id="inventory" title="What all rules have in common">
        <Bullets
          items={[
            <>
              The order goes to the material&apos;s main supplier, the one with <strong>Primary</strong> switched
              on.
            </>,
            <>
              An order is at least the <strong>MOQ</strong>. If 40 are missing and the MOQ is 250, the run orders
              250.
            </>,
            <>
              Goods on the way count as if they were in stock. So the run does not order the same need twice.
            </>,
            <>
              The supplier&apos;s <strong>Capacity</strong> limits what leaves each week. An order of 300 from a
              supplier who can send 150 a week arrives in two halves.
            </>,
          ]}
        />
      </Section>

      {types.map((t) => {
        const text = POLICY_TYPE_TEXT[t.value];
        return (
          <Section key={t.value} id={`type-${t.value}`} title={t.label}>
            <Defs
              items={[
                { term: "When and how much", def: text.orders },
                { term: "What you type", def: text.type },
                { term: "Be careful", def: text.careful },
              ]}
            />
          </Section>
        );
      })}

      <Section id="side-by-side" title="The five rules side by side">
        <P>
          The boards of the example project under each rule. Nothing else differs: 100 boards a week, one week of
          lead time, κ 2 and no safety stock.
        </P>
        <DocFigure id="inventory-policies" />
        <DocTable
          caption="Delivered on time, in normal times and in the disruption of the tutorial."
          head={["Policy type", "Boards in stock, average", "Normal times", "Disruption"]}
          rows={[
            ["Min-max", "150", "100%", "95.96%"],
            ["Base stock", "300", "100%", "98.46%"],
            ["(R, Q), Q 350", "177", "100%", "94.62%"],
            ["Periodic review, T 3", "149", "100%", "95.58%"],
            ["MRP", "100", "100%", "94.62%"],
          ]}
        />
        <Callout tone="note" title="The stock protects you, not the name of the rule">
          <p>
            Base stock comes out best here because it holds twice as many boards. Small differences depend on
            luck: if the same disruption starts one week later, Min-max delivers 94.62% instead of 95.96%. To
            compare two rules fairly, give both about the same average stock.
          </p>
        </Callout>
      </Section>

      <Section id="mrp" title="More about MRP">
        <P>
          MRP reads the production plan, and the plan reads your forecast or your average demand. So it orders
          for a peak before the peak arrives, if the peak is in your forecast. It never sees the random demand of
          later weeks. <DocLink to="how-planning-works#worked-example">How planning works</DocLink> goes through
          one order step by step.
        </P>
        <P>
          You can mix: some materials on MRP and the others on a stock level. An inspection run shows what MRP
          saw every week; <DocLink to="per-item-time-series">Per-item time series</DocLink> explains how to open
          it.
        </P>
        <Details title="The formula">
          <p>
            Order = need until a new order can arrive + safety stock − in stock − on the way. If the result is
            above zero, it is raised to the MOQ. The need is the planned production of those weeks times the
            quantity in the BOM.
          </p>
        </Details>
      </Section>

      <Section id="related" title="Next">
        <RelatedCards slugs={["supplier-stage", "how-planning-works"]} />
      </Section>
    </>
  );
}
