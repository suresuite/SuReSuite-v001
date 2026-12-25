// The example project's files, shown as the tables they are.
//
// One worked example runs through the whole manual: the control unit, whose
// files a reader downloads on the first-project page. An input page shows that
// file's own rows and reads one of them aloud. The rows are IMPORTED from the
// shipped CSV rather than typed, so a change to the example cannot leave a page
// quoting rows nobody can download any more.

import suppliers from "../../../public/examples/control-unit/suppliers.csv?raw";
import materials from "../../../public/examples/control-unit/materials.csv?raw";
import products from "../../../public/examples/control-unit/products.csv?raw";
import customers from "../../../public/examples/control-unit/customers.csv?raw";
import bom from "../../../public/examples/control-unit/bom_single_level.csv?raw";
import inbound from "../../../public/examples/control-unit/inbound_logistics.csv?raw";
import outbound from "../../../public/examples/control-unit/outbound_logistics.csv?raw";
import { DocTable } from "@/components/docs/prose";

const FILES = {
  "suppliers.csv": suppliers,
  "materials.csv": materials,
  "products.csv": products,
  "customers.csv": customers,
  "bom_single_level.csv": bom,
  "inbound_logistics.csv": inbound,
  "outbound_logistics.csv": outbound,
} as const;
export type ExampleFile = keyof typeof FILES;

/** The example files quote nothing, so a comma is a separator (`manualExample.test.ts` holds that). */
const lines = (text: string) => text.trim().split(/\r?\n/).map((l) => l.split(","));

export function ExampleRows({ file }: { file: ExampleFile }) {
  const [head, ...rows] = lines(FILES[file]);
  return <DocTable caption={`The example project's ${file}`} head={head} rows={rows} verbatimHead />;
}
