/**
 * G23 WP X3.8 — the scenario's demand changes, rendered to static markup.
 */
import { describe, expect, it } from "vitest";
import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { DemandShockEditor } from "../DemandShockEditor";
import { demandRows } from "@/lib/sim/demandShocks";

type P = Parameters<typeof DemandShockEditor>[0];
const rows = demandRows([{ customer_id: "K", product_id: "P2" }, { customer_id: "R1", product_id: "P1" }]);
const render = (p: Partial<P>) =>
  renderToStaticMarkup(createElement(DemandShockEditor, { value: [], onChange: () => {}, rows, warmupWeek: 15, ...p }));

describe("DemandShockEditor", () => {
  it("empty: says what a change is and offers the project's products", () => {
    const html = render({});
    expect(html).toContain("Changes in customer demand");
    expect(html).toContain("sudden rush of orders");
    expect(html).toContain(">P1</option>");
    expect(html).toContain("Choose a product");
  });

  it("a change: its summary, its buyers, and why the mapper would skip it", () => {
    const html = render({
      value: [
        { product_id: "P2", customer_id: "K", start_week: 30, duration_weeks: 8, factor: 1.8 },
        { product_id: "P2", customer_id: "R1", start_week: 10, duration_weeks: 4, factor: 0.5 },
      ],
    });
    expect(html).toContain("Customer K orders 80 % more P2 in weeks 30–37.");
    expect(html).toContain('value="80"');
    expect(html).toContain("R1 doesn&#x27;t buy P2");
    expect(html).toContain("during the warm-up");
  });

  it("a project with no outbound lanes says why nothing can be named", () => {
    expect(render({ rows: demandRows([]) })).toContain("no outbound lanes");
  });
});
