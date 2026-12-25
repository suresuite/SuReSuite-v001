// Section 3 — Node List.
//
// The file is written straight into the table (`upload_node_list_data`), so it
// has no ingestion spec; the columns the page lists are `DIRECT_UPLOADS.node_list`
// joined to the contract's texts. The export, the upload and the empty reply to
// a word in a number column were tried in the running application. The invented
// places are `inferLocationFromNodeId` in `supabase/functions/geocode-locations`.

import {
  PageTitle, Section, P, Callout, DocTable, QA, RelatedCards, Steps, Term, AppLink, Provenance,
} from "@/components/docs/prose";
import { ForTechnicalReaders, TypedColumns } from "@/components/docs/tableRef";
import { refTable } from "@/components/docs/tableFacts";

export default function NodeList() {
  const t = refTable("node_list");

  return (
    <>
      <PageTitle lead="The application builds this list from your other files. You add where each supplier and customer is, so that a map can show them. A simulation does not need it.">
        Node List
      </PageTitle>

      <Section id="what-it-is" title="What this file is">
        <P>
          A node is anything with a code in your files: a customer, a product, a part, a material or a
          supplier. The example project has six. You can add a description and a place to each:
        </P>
        <DocTable
          caption="Two nodes of the example with made-up places"
          head={["node_id", "description_text", "location_text", "longitude", "latitude"]}
          rows={[
            ["S-BOARD", "Makes the control boards", "Gdansk, Poland", "", ""],
            ["C-ASSEMBLY", "Builds the machines", "Hamburg, Germany", "9.99", "53.55"],
          ]}
          verbatimHead
        />
        <P>
          A place is either a town and a country, or two coordinates. You need only one of the two.
        </P>
      </Section>

      <Section id="template" title="Get the file">
        <Steps
          steps={[
            {
              title: "Download your list",
              body: (
                <>
                  Open <AppLink to="/project-manager">Project Manager</AppLink>. On the card of your
                  project, click the purple badge <strong>Node List</strong>. If the badge shows a circle
                  instead of a check mark, the first click builds the list and the second one downloads
                  it.
                </>
              ),
              check: "a file named after your project that ends in _node_list.csv.",
            },
            {
              title: "Fill in the places",
              body: (
                <>
                  Write into <Term>location_text</Term>, or into <Term>longitude</Term> and{" "}
                  <Term>latitude</Term>. Do not change <Term>node_id</Term>: the upload finds the node by
                  this code. You can leave the other columns as they are; the upload does not read them.
                </>
              ),
            },
            {
              title: "Upload the file",
              body: "Save it as CSV and upload it as the card at the top of this page shows.",
              check: "that the panel closes. If it stays open, nothing was saved. Only the person who created the project, or an account with the role Admin, can store this file.",
            },
          ]}
        />
      </Section>

      <Section id="columns" title="The columns">
        <TypedColumns table={t} />
      </Section>

      <Section id="see-the-map" title="See the nodes on the map">
        <Steps
          steps={[
            {
              title: "Open the map",
              body: (
                <>
                  Open <AppLink to="/network/product-level">Product-Level</AppLink> and click the map icon{" "}
                  <strong>Map view</strong> at the top right.
                </>
              ),
            },
            {
              title: "Look up the coordinates",
              body: (
                <>
                  Click <strong>Enhance Locations</strong>. The application sends each place to the map
                  service Mapbox and stores the coordinates it gets back. You can skip this step when
                  every row already has coordinates.
                </>
              ),
              check: "the message “Geocoded … locations successfully”.",
            },
          ]}
        />
        <Callout tone="warning" title="Blank places are filled with invented towns">
          <p>
            <strong>Enhance Locations</strong> does not skip a supplier or customer without a place. It
            picks a town from a fixed list of world cities and stores it like a place you typed. Nothing
            marks it. In the example, <Term>S-BOARD</Term> would end up in Mumbai and{" "}
            <Term>C-ASSEMBLY</Term> in London. So fill in the place of every supplier and customer before
            you click the button.
          </p>
          <p>
            Your plant has no row in this list. The button looks up the plant&apos;s name as if it were a
            town.
          </p>
        </Callout>
      </Section>

      <Section id="what-goes-wrong" title="What goes wrong">
        <QA
          items={[
            {
              q: "Places you entered earlier are gone.",
              a: "An upload replaces the description and the place of every node in the file, and a blank cell clears what was stored. Always start from a fresh download, so that your earlier entries are in the file.",
            },
            {
              q: "A coordinate is blank after the upload.",
              a: "The cell held something that is not a number, such as 53,55 with a comma. The upload stores it as blank and does not tell you. Write 53.55.",
            },
            {
              q: <Term>{'Row 3: Missing required field "node_id"'}</Term>,
              a: "The row has no code. Delete the row, or copy the code from a fresh download.",
            },
          ]}
        />
      </Section>

      <Section id="related" title="Next">
        <RelatedCards slugs={["product-level-network", "who-can-see-your-data"]} />
      </Section>

      <ForTechnicalReaders table={t} />

      <Provenance from="supabase/contract/node_list.contract.yaml, joined to the schema and the engine registry" />
    </>
  );
}
