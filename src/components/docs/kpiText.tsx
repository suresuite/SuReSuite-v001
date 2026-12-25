// What each row of the results table says, in a planner's words.
//
// WHICH rows exist and what they are called on screen come from the engine's code
// (`RUN_KPIS`, generated) and from the application's label list (`kpiDisplay.ts`).
// This file only explains them and gives the numbers of the example project.
//
// `kpiText.test.ts` fails when a run produces a measure that has no text here, when a
// text here belongs to no measure, and when an example number is not the one in
// public/examples/control-unit/verification.json.

import type { ReactNode } from "react";
import { DocLink, Term } from "@/components/docs/prose";

export interface KpiText {
  /** What the row counts and how to read it. */
  what: ReactNode;
  /** The three runs of the tutorial, in the order of EXAMPLE_RUNS. `null` is shown on
   *  screen as "not measured"; `undefined` means that the run has no such row. */
  example?: [number | undefined, number | null, number | null];
}

/** The three recorded runs, and what the page calls them. */
export const EXAMPLE_RUNS = [
  { run: "baseline", name: "undisturbed" },
  { run: "disruption", name: "disruption" },
  { run: "safety-stock", name: "with 28 days of stock" },
] as const;

export interface KpiGroup {
  id: string;
  title: string;
  keys: string[];
}

/** The groups, and in each group the order of the screen. */
export const KPI_GROUPS: Record<"service" | "stock" | "capacity" | "cost" | "costParts" | "recovery", KpiGroup> = {
  service: {
    id: "the-measures",
    title: "Service: did customers get what they ordered?",
    keys: [
      "fill_rate", "revenue", "demand_value", "produced_value", "lost_sales_value", "lost_units",
      "lost_inbound_units", "max_backlog",
    ],
  },
  stock: {
    id: "stock",
    title: "Stock: how much lies in the warehouse?",
    keys: ["avg_on_hand_value", "avg_fg_value", "avg_on_hand_units", "avg_fg_units"],
  },
  capacity: {
    id: "capacity",
    title: "Capacity: was something too small?",
    keys: [
      "capacity_utilization", "supplier_capacity_utilization", "products_capacity_bound",
      "suppliers_capacity_bound",
    ],
  },
  cost: { id: "cost", title: "Cost of resilience", keys: ["cost_of_resilience"] },
  costParts: {
    id: "cost-parts",
    title: "The ten parts of the cost",
    keys: [
      "cost_ss_holding", "cost_backup_premium", "cost_multi_sourcing_premium", "cost_expediting",
      "cost_overtime", "cost_lost_sales", "cost_allocation_labor", "cost_fg_ss_holding",
      "cost_backorder_penalty", "cost_monitoring",
    ],
  },
  recovery: {
    id: "three-as-regions",
    title: "Recovery: how long did it hold, and how long did it hurt?",
    keys: ["ttr_weeks", "tts_weeks", "pre_disruption_fill_rate"],
  },
};

/** Keyed by the name the engine writes, which is also the address of the row on the page. */
export const KPI_TEXT: Record<string, KpiText> = {
  fill_rate: {
    what: (
      <>
        The share of the ordered value that was delivered in the week it was ordered. A late delivery does not
        count, even if the customer accepts it. An expensive product weighs more than a cheap one. The{" "}
        <DocLink to="kpis-and-resilience-index#definitions">exact definition</DocLink> says what the α in the name
        means.
      </>
    ),
    example: [1, 0.959615, 1],
  },
  revenue: {
    what: (
      <>
        Price × units delivered, late deliveries included. If customers wait (
        <DocLink to="customer-stage#backorders">Backorder</DocLink> on), revenue can be complete although the fill
        rate is low.
      </>
    ),
    example: [312000, 299400, 312000],
  },
  demand_value: {
    what: <>Price × units ordered, so the most you could sell. In the example 100 units × 52 weeks × €60.</>,
    example: [312000, 312000, 312000],
  },
  produced_value: {
    what: <>Always the same number as <strong>Revenue</strong>. It is not the value of what the plant made.</>,
    example: [312000, 299400, 312000],
  },
  lost_sales_value: {
    what: (
      <>
        Price × units that customers ordered and never got (<DocLink to="glossary#lost-sales">lost sales</DocLink>). If it
        is above 0 without any disruption,{" "}
        <DocLink to="reading-your-results#lost-without-disruption">find the reason first</DocLink>.
      </>
    ),
    example: [0, 12600, 0],
  },
  lost_units: {
    what: <>The same in units. In the example 70 units are missing in each of three weeks.</>,
    example: [0, 210, 0],
  },
  lost_inbound_units: {
    what: (
      <>
        Always 0 in the application. It does <strong>not</strong> show what a supplier failed to deliver. For that,
        look at the chart <strong>Capacity utilization</strong> › <strong>Suppliers</strong>.
      </>
    ),
    example: [0, 0, 0],
  },
  max_backlog: {
    what: (
      <>
        The most units that customers were waiting for at the end of a week (
        <DocLink to="glossary#backorder">backorder</DocLink>). It can be above 0 only if <strong>Backorder</strong>{" "}
        is on. The disruption of the example then shows 210.
      </>
    ),
    example: [0, 0, 0],
  },

  avg_on_hand_value: {
    what: <>What the materials in stock are worth on average, at their unit cost.</>,
    example: [4500, 4425, 15940.384615],
  },
  avg_fg_value: {
    what: (
      <>
        The same for finished products, valued at the cost of their materials. It is 0 for a product that is{" "}
        <DocLink to="glossary#make-to-order">made to order</DocLink>, because it never goes into stock.
      </>
    ),
    example: [0, 0, 0],
  },
  avg_on_hand_units: {
    what: (
      <>
        The pieces of all materials added up, here boards and housings. Use it to compare two runs of the same
        project, not as a number of its own.
      </>
    ),
    example: [450, 454.615385, 1620.576923],
  },
  avg_fg_units: {
    what: <>The pieces of all finished products added up.</>,
    example: [0, 0, 0],
  },

  capacity_utilization: {
    what: (
      <>
        What the plant made, as a share of what it could have made. In the example it makes 100 units a week and
        could make 150.
      </>
    ),
    example: [0.666667, 0.639744, 0.666667],
  },
  supplier_capacity_utilization: {
    what: (
      <>
        The same for the suppliers. Only suppliers with a weekly capacity count. If none has one, the row says “not
        measured”.
      </>
    ),
    example: [0.673077, 0.66623, 0.667539],
  },
  products_capacity_bound: {
    what: (
      <>
        For how many products the plant wanted to make more than it could, in at least one week. If customers wait (
        <DocLink to="customer-stage#backorders">Backorder</DocLink> on), the waiting orders count as well, so the number
        can rise even when only a material was missing.
      </>
    ),
    example: [0, 0, 0],
  },
  suppliers_capacity_bound: {
    what: (
      <>
        How many suppliers could not ship everything at once, in at least one week. In the example this is{" "}
        <strong>normal, even without a disruption</strong>: the boards are ordered 300 at a time, every third week,
        and S-BOARD can ship 150 a week. It matters only when customers go short as well.
      </>
    ),
    example: [2, 2, 2],
  },

  cost_of_resilience: {
    what: (
      <>
        What you pay to be prepared, plus the sales you lose because you were not (
        <DocLink to="glossary#cost-of-resilience">cost of resilience</DocLink>). It is the sum of the ten rows
        below it. Lost sales are already in it, so do not add them a second time.
      </>
    ),
    example: [0, 12600, 2400],
  },
  cost_ss_holding: {
    what: (
      <>
        Holding the <DocLink to="glossary#safety-stock">safety stock</DocLink> of the materials: its value × the
        holding cost per year. In the example 400 boards at €20 and 800 housings at €5 are worth €12,000, and 20% of
        that is €2,400.
      </>
    ),
    example: [0, 0, 2400],
  },
  cost_backup_premium: {
    what: <>What a <strong>Backup supplier</strong> charged more than the usual one.</>,
  },
  cost_multi_sourcing_premium: {
    what: (
      <>
        What the other suppliers charged more, when a material is always bought from several (
        <strong>Share</strong> on the supplier stage).
      </>
    ),
  },
  cost_expediting: {
    what: <>The extra freight for <strong>Expedite shipments</strong>.</>,
  },
  cost_overtime: {
    what: <>The extra pay for <strong>Overtime production</strong>.</>,
  },
  cost_lost_sales: {
    what: <>The same number as <strong>Lost sales (value)</strong>.</>,
    example: [0, 12600, 0],
  },
  cost_allocation_labor: {
    what: <>The planners’ time for <strong>Material reallocation</strong>.</>,
  },
  cost_fg_ss_holding: {
    what: <>An extra buffer of finished goods that only old policy versions still have.</>,
  },
  cost_backorder_penalty: {
    what: (
      <>
        What waiting customers cost you: units × days of waiting × <strong>Backorder cost</strong>. If{" "}
        <strong>Backorder</strong> is on, the disruption of the example loses no sales and costs €10,640 here.
      </>
    ),
  },
  cost_monitoring: {
    what: <>Always 0. It belongs to a policy that the application does not offer.</>,
  },

  ttr_weeks: {
    what: (
      <>
        Weeks from the start of the disruption until service is back to normal and stays there (
        <DocLink to="glossary#time-to-recover">time to recover</DocLink>). It counts from the start, also when service holds
        at first: in the example it holds for 2 weeks, is down for 3, and so has recovered after 5. 0.0 means that it never
        left normal. “never recovered inside the window” means that it was still not back at the end.
      </>
    ),
    example: [undefined, 5, 0],
  },
  tts_weeks: {
    what: (
      <>
        Weeks from the start of the disruption until service first drops (
        <DocLink to="glossary#time-to-survive">time to survive</DocLink>). A number, even a high one, means that
        customers noticed the trouble. “not measured”, with the note “never left the band (survived the whole
        window)”, is the best result: they did not.
      </>
    ),
    example: [undefined, 2, null],
  },
  pre_disruption_fill_rate: {
    what: (
      <>
        The average weekly service from the first measured week to the start of the disruption. This is what counts
        as normal.
      </>
    ),
    example: [undefined, 1, 1],
  },
};

/** Rows that the table prints under the name the engine uses. The dots stand for a code
 *  from your files. */
export const INTERNAL_ROWS: { name: string; what: ReactNode }[] = [
  { name: "fill_rate_customer_…", what: "The fill rate of one customer." },
  { name: "fill_rate_row_…", what: "The fill rate of one product at one customer." },
  { name: "lost_units_row_…", what: "The units this customer ordered of this product and never got." },
  { name: "backorder_cost_row_…", what: "What it cost to let this customer wait for this product." },
  {
    name: "fill_rate_segment_…",
    what: "The fill rate of a group of customers. Only with an allocation rule and at least two customers.",
  },
  { name: "min_segment_fill_rate", what: "The lowest of these group values." },
  {
    name: "demand_forecast_bias",
    what:
      "How far the plan was off in total. 0.05 means that you planned for 5% more than was ordered, −0.05 for 5% " +
      "less. Only if demand is typed for each customer row.",
  },
  {
    name: "demand_forecast_mape",
    what: "How far the plan was off in an average week, up or down. 0.10 means 10%.",
  },
  {
    name: "mrp_late_receipt_weeks",
    what: "Only with MRP materials: the weeks in which an order was late, added up over all materials.",
  },
  {
    name: "material_shortage_weeks",
    what: "Only with MRP materials: the weeks in which the plant started less than it had planned.",
  },
  { name: "event_rep, model_rep", what: "Counters the engine uses itself. Ignore them." },
];

/** Measures of the Python library that no run of the application produces. Keyed by the
 *  engine's name; the Resilience Index itself has its own section. */
export const LIBRARY_KPIS: Record<string, ReactNode> = {
  service_loss_area: (
    <>
      Add up, over all weeks, how far the fill rate lies below that of the same run without the disruption. The
      result is in weeks of complete loss. In the example it is 3 weeks × 0.7 = 2.1.
    </>
  ),
  delta_cost: (
    <>
      How much cheaper a strategy is than doing nothing: 1 − its cost of resilience ÷ the cost of doing nothing. For
      the 28 days of stock that is 1 − 2,400 ÷ 12,600 = 81%.
    </>
  ),
  delta_revenue: (
    <>The share of the lost revenue that a strategy saves. For the 28 days of stock that is 100%.</>
  ),
  "synergy_R / synergy_C": (
    <>
      What two strategies achieve together beyond the sum of what each achieves alone, on revenue (
      <Term>synergy_R</Term>) and on cost (<Term>synergy_C</Term>).
    </>
  ),
};
