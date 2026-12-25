// Policies: the marks in the grid. The list and the words come from the grid's own
// PROVENANCE map, so a mark added there fails to compile here until it is explained.

import {
  DocPageTitle, Section, P, Bullets, DocTable, DocLink, AppLink, RelatedCards, Term,
} from "@/components/docs/prose";
import { DocFigure } from "@/components/docs/DocFigure";
import { PROVENANCE, type Provenance as Mark } from "@/components/policies/policyGridUi";

/** What each mark means, and what to do about it. */
const MEANING: Record<Mark, { means: string; action: string }> = {
  data: {
    means: "It comes from one of your uploaded files.",
    action: "Nothing. If it is wrong, correct the file and upload it again, or type the right value here.",
  },
  master: {
    means: "It comes from one of your four lists: materials, products, suppliers or customers.",
    action: "Nothing. If it is wrong, correct the file and upload it again, or type the right value here.",
  },
  edited: {
    means: "You have typed it, but not saved it. Only you can see it.",
    action: "Choose Save changes.",
  },
  override: {
    means: "Somebody typed it here and saved it. It counts more than the file, and a new upload does not remove it.",
    action: "Nothing. To use the file again, reset the cell (see below).",
  },
  derived: {
    means: "Your cell is empty. The number is worked out from your other files, for example a cost from the prices you pay.",
    action: "Look at it once. If it is wrong, type the right number.",
  },
  suggested: {
    means: "The system proposes a choice, for example the cheapest supplier as the main one.",
    action: "Check it, and switch on another row if you buy elsewhere.",
  },
  contract: {
    means: "The cell is empty, and empty has a meaning of its own. An empty supplier capacity shows ∞: no limit.",
    action: "Nothing, if that is what you mean. Otherwise type a number.",
  },
  imputed: {
    means: "Nothing you uploaded gives this value, so the grid shows the average of other rows. Only the column Price can have it.",
    action: "Fill in the price in your inbound file. A run does not use the average; it uses 1.0.",
  },
  default: {
    means: "Nobody has set it. The run uses the standard value.",
    action: "Keep it, or type your own.",
  },
};

/** The colour in words, for readers who cannot tell the dots apart. `referencePages.test.tsx`
 *  compares it with the colours of the grid. */
const COLOUR: Record<Mark, string> = {
  data: "blue-green",
  master: "blue-green",
  edited: "black",
  override: "violet",
  derived: "orange",
  suggested: "orange",
  contract: "orange",
  imputed: "red",
  default: "grey",
};

/** Reader-facing order: your files, your changes, then what the system filled in. */
const ORDER = Object.keys(MEANING) as Mark[];

/** The part of the hover text that names the mark. */
const words = (mark: Mark) =>
  mark === "default" ? "Standard value" : PROVENANCE[mark].title.split(/ — | \(≈\)| by ranking/)[0];

export default function WhereANumberCameFrom() {
  return (
    <>
      <DocPageTitle slug="where-a-number-came-from" />

      <Section id="the-promise" title="A small dot in the corner of the cell">
        <DocFigure id="provenance-dots" />
        <P>
          Every cell on <AppLink to="/policies">Policies</AppLink> has a value, whether you filled it in or not.
          The dot says who did. Hold the mouse over it to read the same in words. The line above the grid
          repeats the colours.
        </P>
      </Section>

      <Section id="the-dots" title="What each colour means">
        <DocTable
          head={["Mark", "It means", "What to do"]}
          rows={ORDER.map((mark) => [
            <span key={mark} className="inline-flex items-baseline gap-2">
              <span
                aria-hidden
                className="inline-block h-2 w-2 flex-none rounded-full"
                style={{ background: PROVENANCE[mark].color ?? "#d4d4d4" }}
              />
              <span>
                {words(mark)} <span className="text-muted-foreground">({COLOUR[mark]})</span>
              </span>
            </span>,
            MEANING[mark].means,
            MEANING[mark].action,
          ])}
        />
        <P>
          Some cells have no dot: a choice at its standard value, such as Policy type, and the numbers under{" "}
          <strong>Replenishment</strong> on the Supplier stage. There, a grey number is worked out by the run, and
          a black one is typed.
        </P>
      </Section>

      <Section id="go-back" title="Go back to the value from the file">
        <Bullets
          items={[
            <>
              One cell: click the small arrow <strong>{"\u21BA"}</strong> at the left of the cell, then{" "}
              <strong>Save changes</strong>.
            </>,
            <>
              One row: click the arrow <strong>{"\u21BA"}</strong> next to the first name in the row. This
              removes all saved changes of the row at once. The message is “Reverted to project data”.
            </>,
            <>
              The whole stage: choose <strong>Reset overrides</strong> above the grid. The page asks first. Your
              uploaded files are not touched.
            </>,
          ]}
        />
      </Section>

      <Section id="what-a-mark-misses" title="Where the screen and the run differ">
        <P>In four places the grid does not show what a run uses. The run is right, the display is not.</P>
        <DocTable
          head={["You see", "The run uses"]}
          rows={[
            ["An empty Price with a red dot and an average", "1.0. Fill in the price in the inbound file"],
            [
              "A dash in Lead time, or in Prod. lead time",
              "2 weeks for a delivery, 0 weeks for production",
            ],
            [
              "Two rows of the same material with a different Safety stock or Policy type",
              "One of the two values, for both suppliers. Type the same in every row of a material",
            ],
            ["Line capacity 142.86", "1,000 units a day, and only if Prod. capacity is empty"],
          ]}
        />
        <P>
          After a run, the <strong>Engine mapping report</strong> lists what was replaced or left out. It is in
          the <DocLink to="simulation-lab">Simulation Lab</DocLink>, stage <Term>3 Run</Term>.
        </P>
      </Section>

      <Section id="related" title="Next">
        <RelatedCards slugs={["when-a-value-is-missing", "how-policies-work"]} />
      </Section>
    </>
  );
}
