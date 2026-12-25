// What a planner needs to know about each column of the Policies grid.
//
// WHICH columns exist, their headings and whether a run reads them come from the
// grid's own modules (`stageFacts.ts`). This file only says, in plain words, what a
// column is for, what a blank cell does in a run, and when the column is on screen.
//
// `stageText.test.ts` fails when a grid column has no text here, and when a text here
// has no column. So a new column cannot appear on screen without an explanation, and
// a removed one cannot linger in the manual.
//
// A blank is described as the RUN treats it, not as the cell draws it: an empty lead
// time shows a dash on screen and runs as two weeks.

import { ReactNode } from "react";
import { DocLink, Term } from "@/components/docs/prose";

export interface ColumnText {
  /** What it is for. */
  what: ReactNode;
  /** What a run does when the cell is empty. */
  blank?: ReactNode;
  /** What the cell accepts, where that is not obvious. */
  accepts?: ReactNode;
  /** When the column is on screen, if it is not always there. */
  shown?: ReactNode;
  /** The value reaches the run, and no rule uses it. */
  noEffect?: true;
}

export type PolicyStage = "supplier" | "plant" | "customer";

/** One band of the grid, in screen order. */
export interface ColumnGroup {
  /** The anchor of the group's section. */
  id: string;
  title: string;
  fields: string[];
}

export const STAGE_GROUPS: Record<PolicyStage, ColumnGroup[]> = {
  supplier: [
    {
      id: "columns",
      title: "Sourcing: who delivers, at what price, how fast",
      fields: [
        "primary_source", "supply_share", "material_price", "material_cost", "material_moq",
        "capacity_per_week", "reliability_score", "lead_time_weeks",
      ],
    },
    {
      id: "varying-lead-time",
      title: "Sourcing: a lead time that varies",
      fields: [
        "lane_lead_time_dist", "lane_lead_time_cv", "lane_lead_time_min_weeks",
        "lane_lead_time_mode_weeks", "lane_lead_time_max_weeks",
      ],
    },
    {
      id: "inventory",
      title: "Inventory: when to order and how much to keep",
      fields: [
        "type", "reorder_point", "order_up_to", "rop_q_quantity", "coverage_weeks",
        "review_period_days", "basis", "initial_on_hand", "safety_stock_days", "holding_cost_pct",
      ],
    },
    { id: "transport", title: "Transport: not simulated yet", fields: ["mode", "cost_per_km"] },
  ],
  plant: [
    {
      id: "columns",
      title: "Production: price, capacity and time",
      fields: [
        "sell_price", "production_capacity", "capacity_units_per_day", "utilization_cap_pct",
        "prod_lead_time_weeks", "allocation_priority_weight",
      ],
    },
    {
      id: "varying-lead-time",
      title: "Production: a lead time that varies",
      fields: [
        "prod_lead_time_dist", "prod_lead_time_cv", "prod_lead_time_min_weeks",
        "prod_lead_time_mode_weeks", "prod_lead_time_max_weeks",
      ],
    },
    {
      id: "finished-goods",
      title: "FG inventory: finished goods on the shelf",
      fields: [
        "fulfillment_mode", "fg_policy", "fg_base_stock", "fg_reorder_point", "fg_cover_days",
        "fg_initial_on_hand",
      ],
    },
  ],
  customer: [
    {
      id: "columns",
      title: "Demand: how much this customer wants",
      fields: [
        "row_demand_mode", "row_demand_schedule", "row_forecast", "row_demand_distribution",
        "row_demand_mean", "row_demand_variation", "row_demand_min", "row_demand_max",
      ],
    },
    {
      id: "backorders",
      title: "Fulfillment: what happens to demand you cannot meet",
      fields: ["backorder_allowed", "max_backorder_days", "backorder_cost_per_day"],
    },
    {
      id: "allocation",
      title: "Fulfillment: who is served first",
      fields: ["row_priority", "price", "sla_fill_floor_pct"],
    },
    {
      id: "not-simulated",
      title: "Fulfillment: two columns a run does not read",
      fields: ["primary_source", "sourcing_firm"],
    },
  ],
};

export const STAGE_TEXT: Record<PolicyStage, Record<string, ColumnText>> = {
  supplier: {
    primary_source: {
      what: (
        <>
          The supplier this material is bought from. Switch it on for one supplier per material; the
          others switch off by themselves.
        </>
      ),
      blank: (
        <>
          the run buys from the supplier with the lowest price in the inbound file, and at the same
          price from the one with the shorter lead time. The grid suggests the same supplier.
        </>
      ),
    },
    supply_share: {
      what: (
        <>
          This supplier&apos;s part of the material, from 0 to 1, when you buy from several suppliers
          at once: 0.6 means 60%.
        </>
      ),
      blank: "no share of its own.",
      shown: (
        <>
          only when the project&apos;s stored policy already splits a material between suppliers. No
          control on this page switches the split on.
        </>
      ),
    },
    material_price: {
      what: (
        <>
          What this supplier charges per unit, from your{" "}
          <DocLink to="inbound-logistics#unit_price">inbound file</DocLink>. The cell is grey: change the
          price in the file and upload it again.
        </>
      ),
      blank: (
        <>
          the run counts the price as 1. The cell shows an average of your other rows instead, with a
          red mark. Do not rely on that number; fill in the file.
        </>
      ),
    },
    material_cost: {
      what: (
        <>
          What one unit of the material is worth. The run values your stock and its holding cost with
          it. It does not change what is ordered.
        </>
      ),
      blank: (
        <>
          the average of the material&apos;s inbound prices, weighted by volume, or the lowest price
          when no volume is given. The cell shows it with ≈.
        </>
      ),
    },
    material_moq: {
      what: (
        <>
          The smallest order (<DocLink to="glossary#moq">MOQ</DocLink>). With an MOQ of 250, a need of
          40 orders 250, and a need of 300 orders 300. It is a minimum, not a pack size.
        </>
      ),
      blank: "there is no minimum.",
    },
    capacity_per_week: {
      what: (
        <>
          The most this supplier can ship in a week, all its materials together. Give a number if you
          want to test a supplier that loses <em>part</em> of its capacity.
        </>
      ),
      blank: (
        <>
          no limit, shown as ∞. A capacity cut in a scenario, however small, then{" "}
          <DocLink to="suppliers#blank-capacity">stops the supplier completely</DocLink>.
        </>
      ),
    },
    reliability_score: {
      what: (
        <>
          The share of deliveries that arrive as promised. Results are the same with 1 and with 0.2: no
          rule in the simulation uses it yet. To let deliveries vary, use{" "}
          <DocLink to="supplier-stage#varying-lead-time">LT shape</DocLink>.
        </>
      ),
      noEffect: true,
    },
    lead_time_weeks: {
      what: (
        <>
          Weeks from the order to the arrival (<DocLink to="glossary#lead-time">lead time</DocLink>).
          The cell starts with the value of your inbound file, turned into weeks.
        </>
      ),
      blank: "2 weeks. The cell shows a dash.",
      accepts: (
        <>
          whole weeks from 1 to 51. With the shapes triangular and uniform the cell shows the average
          of the limits, and a number typed here is not used.
        </>
      ),
    },
    lane_lead_time_dist: {
      what: (
        <>
          Whether the delivery time varies. <Term>deterministic</Term> is always the same.{" "}
          <Term>normal</Term>, <Term>lognormal</Term> and <Term>gamma</Term> vary around the Lead time
          and need LT CV. <Term>triangular</Term> runs between a shortest and a longest time with a
          most likely one in between. <Term>uniform</Term> makes every time between the two equally
          likely.
        </>
      ),
      blank: (
        <>
          the shape in your inbound file, then the one in your materials file. With neither, the
          delivery time is always the same.
        </>
      ),
    },
    lane_lead_time_cv: {
      what: (
        <>
          How much the delivery time varies, as a share of its average (
          <DocLink to="glossary#cv">CV</DocLink>). 0.5 on a lead time of 4 weeks is a typical spread
          of 2 weeks.
        </>
      ),
      blank: "the delivery time does not vary, and the Engine mapping report says so.",
      shown: "with the shapes normal, lognormal and gamma.",
    },
    lane_lead_time_min_weeks: {
      what: "The shortest delivery time, in weeks.",
      blank: "with a limit missing, the delivery time does not vary, and the Engine mapping report says so.",
      shown: "with the shapes triangular and uniform.",
    },
    lane_lead_time_mode_weeks: {
      what: "The most likely delivery time, in weeks. It must lie between LT min and LT max.",
      blank: "the delivery time does not vary, and the Engine mapping report says so.",
      shown: "with the shape triangular.",
    },
    lane_lead_time_max_weeks: {
      what: "The longest delivery time, in weeks. It can be at most 51.",
      blank: "with a limit missing, the delivery time does not vary, and the Engine mapping report says so.",
      shown: "with the shapes triangular and uniform.",
    },
    type: {
      what: (
        <>
          The rule that decides when to order this material and how much.{" "}
          <DocLink to="policy-types">Policy types</DocLink> compares the five rules and says when to use
          which.
        </>
      ),
      blank: "Min-max (s, S).",
    },
    reorder_point: {
      what: (
        <>
          The stock level that triggers an order, in units (
          <DocLink to="glossary#reorder-point">reorder point</DocLink>). Goods on their way count as
          stock.
        </>
      ),
      blank: (
        <>
          weekly need × lead time + safety stock. The cell shows the result in grey. A number you type
          is used exactly as typed; the safety stock is not added to it.
        </>
      ),
      shown: "for Min-max as s, for (R, Q) as R.",
    },
    order_up_to: {
      what: (
        <>
          The level an order fills up to, in units (
          <DocLink to="glossary#order-up-to">order-up-to level</DocLink>).
        </>
      ),
      blank: (
        <>
          weekly need × (lead time + κ) + safety stock. The cell shows the result in grey. A number you
          type is used exactly as typed, and then κ is hidden because nothing reads it. S must be
          larger than s; if it is not, the run drops S and uses the formula.
        </>
      ),
      shown: "for Min-max, Base stock and Periodic review.",
    },
    rop_q_quantity: {
      what: "How much every order is, in units.",
      blank: (
        <>
          a red ! and &quot;(R,Q) needs a lot size Q&quot;. The row counts as open until you type one. A
          run started anyway fills up to S instead and says so.
        </>
      ),
      shown: "for (R, Q).",
    },
    coverage_weeks: {
      what: (
        <>
          κ, the <DocLink to="glossary#coverage-weeks">coverage</DocLink>: for how many weeks of need
          an order fills the store. A larger κ means fewer, bigger orders and more average stock.
        </>
      ),
      blank: "8 weeks.",
      accepts: "0 to 26 weeks.",
      shown: "for Min-max, Base stock and Periodic review, as long as S is empty.",
    },
    review_period_days: {
      what: "Every how many weeks you look at the stock and order.",
      blank: "every week.",
      accepts: "1 to 13 weeks.",
      shown: "for Periodic review.",
    },
    basis: {
      what: "An older setting for how levels were calculated. No run reads it.",
      shown: "only if an older saved policy holds a value other than the standard one.",
    },
    initial_on_hand: {
      what: (
        <>
          What is in stock on the first day of the run, in units. After the{" "}
          <DocLink to="glossary#warm-up">warm-up</DocLink> it rarely matters: 800 boards instead of 200
          changed nothing in the example project.
        </>
      ),
      blank: (
        <>
          a normal stock for the rule you chose: S less the need of one lead time, with that need
          already on its way.
        </>
      ),
    },
    safety_stock_days: {
      what: (
        <>
          Extra stock for bad weeks (<DocLink to="glossary#safety-stock">safety stock</DocLink>), as
          days of average need. 28 days at 100 units a week is 400 units. It raises s and S when those
          cells are empty, and it is the buffer of MRP.
        </>
      ),
      blank: "7 days.",
      accepts: "0 to 84 days.",
    },
    holding_cost_pct: {
      what: (
        <>
          What it costs to keep one unit for a year, as a share of its Cost: 0.20 is 20%. The run
          charges it on the <strong>safety stock only</strong>, not on all stock. So more coverage looks
          free in the results although it fills your store.
        </>
      ),
      blank: "the value of your materials file, then 0.20.",
      accepts: "0.05 to 0.5. A run moves anything outside to the nearer limit.",
    },
    mode: {
      what: "How the goods travel. The value is a placeholder: the simulation has no transport rule yet.",
    },
    cost_per_km: {
      what: "What a kilometre costs. The value is a placeholder: the simulation has no transport rule yet.",
    },
  },

  plant: {
    sell_price: {
      what: (
        <>
          What one unit of the product sells for. Revenue and lost sales are counted at this price.
        </>
      ),
      blank: (
        <>
          the average of the product&apos;s outbound prices, weighted by demand. With no price
          anywhere the run uses 1 and warns.
        </>
      ),
    },
    production_capacity: {
      what: (
        <>
          The most units of this product the plant can make in a week. It must be larger than the
          weekly demand, or the plant falls behind for good. In the example project a capacity of 80
          for a demand of 100 delivers only 80%.
        </>
      ),
      blank: (
        <>
          Line capacity × 7 × Utilization cap. With the standard values that is 5,950 a week, which is
          usually too high to hold anything back.
        </>
      ),
    },
    capacity_units_per_day: {
      what: (
        <>
          The standard line of the project, 1,000 units a day. It counts only when Prod. capacity is
          empty; otherwise the number is struck through.
        </>
      ),
      accepts: (
        <>
          nothing: the cell is grey. It shows 142.86 instead of 1,000, because the page divides the
          daily number by 7. The run uses 1,000.
        </>
      ),
    },
    utilization_cap_pct: {
      what: (
        <>
          How much of the line capacity can be used, 85% as standard. It counts only when Prod.
          capacity is empty; otherwise the number is struck through.
        </>
      ),
      accepts: "nothing: the cell is grey.",
    },
    prod_lead_time_weeks: {
      what: (
        <>
          How many weeks the plant needs to make the product. Materials are used in the week the work
          starts. The planning starts each batch that much earlier.
        </>
      ),
      blank: "0 weeks: a product is ready in the week it is started. The cell shows a dash.",
      accepts: (
        <>
          whole weeks from 0 to 26. With the shapes triangular and uniform the cell shows the average
          of the limits, and a number typed here is not used.
        </>
      ),
    },
    allocation_priority_weight: {
      what: (
        <>
          Which product gets a scarce material first. You choose this in the Simulation Lab, with the
          response <strong>Material reallocation</strong>.
        </>
      ),
      shown: "only if the project's stored policy already uses that response.",
    },
    prod_lead_time_dist: {
      what: (
        <>
          Whether the production time varies. The shapes are the same as for a{" "}
          <DocLink to="supplier-stage#varying-lead-time">delivery time</DocLink>.
        </>
      ),
      blank: "the shape in your products file. Without one, the production time is always the same.",
    },
    prod_lead_time_cv: {
      what: "How much the production time varies, as a share of its average.",
      blank: "the production time does not vary, and the Engine mapping report says so.",
      shown: "with the shapes normal, lognormal and gamma.",
    },
    prod_lead_time_min_weeks: {
      what: "The shortest production time, in weeks.",
      blank: "with a limit missing, the production time does not vary, and the Engine mapping report says so.",
      shown: "with the shapes triangular and uniform.",
    },
    prod_lead_time_mode_weeks: {
      what: "The most likely production time, in weeks.",
      blank: "the production time does not vary, and the Engine mapping report says so.",
      shown: "with the shape triangular.",
    },
    prod_lead_time_max_weeks: {
      what: "The longest production time, in weeks.",
      blank: "with a limit missing, the production time does not vary, and the Engine mapping report says so.",
      shown: "with the shapes triangular and uniform.",
    },
    fulfillment_mode: {
      what: (
        <>
          <strong>MTO</strong> (<DocLink to="glossary#make-to-order">make to order</DocLink>) starts a
          product when a customer wants it and keeps none in stock. <strong>MTS</strong> (make to stock)
          fills a shelf of finished goods and delivers from it. MTS opens the other columns of this
          band.
        </>
      ),
      blank: "the value of your products file, then the project's setting, then MTO.",
    },
    fg_policy: {
      what: (
        <>
          How the shelf is refilled. <Term>base_stock</Term> fills up to S every week.{" "}
          <Term>min_max</Term> fills up to S only when the stock falls below s.{" "}
          <Term>days_of_cover</Term> keeps enough for D days of expected demand, so the target moves
          with the forecast.
        </>
      ),
      blank: <Term>base_stock</Term>,
      shown: "for MTS products.",
    },
    fg_base_stock: {
      what: "S: the level the shelf is filled up to, in units.",
      blank: (
        <>
          one week of expected demand; the cell shows &quot;≈ 1 wk demand&quot;. A number you type is
          used exactly as typed.
        </>
      ),
      shown: (
        <>
          for <Term>base_stock</Term> and <Term>min_max</Term>.
        </>
      ),
    },
    fg_reorder_point: {
      what: "s: production starts when the shelf falls below this level, in units. It must be below S.",
      blank: (
        <>
          the run falls back to <Term>base_stock</Term> and warns.
        </>
      ),
      shown: (
        <>
          for <Term>min_max</Term>.
        </>
      ),
    },
    fg_cover_days: {
      what: "D: for how many days of expected demand the shelf should last.",
      blank: (
        <>
          the run falls back to <Term>base_stock</Term> and warns.
        </>
      ),
      shown: (
        <>
          for <Term>days_of_cover</Term>.
        </>
      ),
    },
    fg_initial_on_hand: {
      what: "How many finished units are on the shelf on the first day of the run.",
      blank: "a full shelf: the target of the rule you chose.",
      shown: "for MTS products.",
    },
  },

  customer: {
    row_demand_mode: {
      what: (
        <>
          Where the demand of this row comes from. <strong>forecast</strong> follows the series you
          uploaded, week by week. <strong>model</strong> is the same average every week, with the spread
          of the distribution. <strong>schedule</strong> is a list of quantities you type, one per week,
          and the run uses it exactly.
        </>
      ),
      blank: "a typed schedule if there is one, then an uploaded forecast, then model.",
      accepts: (
        <>
          <strong>forecast</strong> only on a row that has an uploaded{" "}
          <DocLink to="demand-forecasts">demand forecast</DocLink>.
        </>
      ),
    },
    row_demand_schedule: {
      what: (
        <>
          The quantities this customer has asked for, one per week. Click <strong>enter schedule…</strong>
          . In the window you type the weeks, fill them all with one number, or paste a column from a
          spreadsheet. Then click <strong>Use schedule</strong> and <strong>Save changes</strong>. The
          first cell, W0, is the week the project starts.
        </>
      ),
      blank: "the check before a run stops. A week after the end of the list has no demand.",
      shown: "with Demand mode schedule.",
    },
    row_forecast: {
      what: (
        <>
          A summary of the uploaded forecast: how many periods, when it starts and its first weekly
          values. To change it, upload the <DocLink to="demand-forecasts">forecast file</DocLink> again.
        </>
      ),
      shown: "on a row that has a forecast.",
    },
    row_demand_distribution: {
      what: (
        <>
          The shape of the weekly demand (<DocLink to="glossary#demand-shape">demand shape</DocLink>).{" "}
          <Term>deterministic</Term> is the same every week. <Term>normal</Term>,{" "}
          <Term>triangular_av</Term> and <Term>poisson</Term> vary around the average.{" "}
          <Term>triangular</Term> runs between a lowest and a highest value.
        </>
      ),
      blank: (
        <>
          the shape of the product, scaled by this row&apos;s part of the product&apos;s volume. The
          cell shows <strong>product&apos;s</strong>.
        </>
      ),
      shown: "unless Demand mode is schedule.",
    },
    row_demand_mean: {
      what: (
        <>
          The average demand per week, in units. For <Term>triangular</Term> it is the most likely
          demand.
        </>
      ),
      blank: "the check before a run stops: a row with a distribution of its own needs this number.",
      shown: (
        <>
          with a distribution of this row&apos;s own and Demand mode model, or with{" "}
          <Term>triangular</Term>.
        </>
      ),
    },
    row_demand_variation: {
      what: (
        <>
          How much the demand varies. For <Term>normal</Term> it is the typical spread as a share of the
          average: 0.2 is 20%. For <Term>triangular_av</Term> it is the range around the average: 0.3
          turns 100 into 70 to 130.
        </>
      ),
      blank: "the check before a run stops.",
      shown: (
        <>
          with <Term>normal</Term> and <Term>triangular_av</Term>.
        </>
      ),
    },
    row_demand_min: {
      what: "The lowest weekly demand, in units.",
      blank: "the check before a run stops.",
      shown: (
        <>
          with <Term>triangular</Term>.
        </>
      ),
    },
    row_demand_max: {
      what: "The highest weekly demand, in units.",
      blank: "the check before a run stops.",
      shown: (
        <>
          with <Term>triangular</Term>.
        </>
      ),
    },
    backorder_allowed: {
      what: (
        <>
          On: what you cannot ship this week waits and is delivered later (
          <DocLink to="glossary#backorder">backorder</DocLink>). Off: it is lost (
          <DocLink to="glossary#lost-sales">lost sales</DocLink>). In the tutorial&apos;s disruption the
          same shortage loses sales of 12,600 with the switch off, and with it on loses none but lets
          customers wait.
        </>
      ),
      blank: "on.",
    },
    max_backorder_days: {
      what: (
        <>
          How long an order may wait before it is lost. A run works in whole weeks: 3 days become 0
          weeks, 4 to 10 days 1 week, 11 to 17 days 2 weeks.
        </>
      ),
      blank: "14 days, which is 2 weeks.",
      shown: "when Backorder is on.",
    },
    backorder_cost_per_day: {
      what: "What a waiting unit costs you per day, for example a penalty.",
      blank: "2.00.",
      shown: "when Backorder is on.",
    },
    row_priority: {
      what: (
        <>
          The customer with the higher number is served first. Customers with the same number are served
          one after the other in the order of their codes, not equally. Use the rule{" "}
          <strong>fair share</strong> when nobody should come first.
        </>
      ),
      blank: "the weight in your customers file, then 1.",
      shown: "with the rules priority and SLA tier.",
    },
    price: {
      what: "What this customer pays per unit. The customer who pays most is served first.",
      blank: "the price in your outbound file.",
      shown: "with the rule revenue max.",
    },
    sla_fill_floor_pct: {
      what: (
        <>
          The part of this customer&apos;s demand that is served before anyone gets more, in percent: 90
          means 90%.
        </>
      ),
      blank: "the value in your customers file. With neither, the customer has no target and is served from the rest.",
      shown: "with the rule SLA tier.",
    },
    primary_source: {
      what: (
        <>
          Which plant serves this customer. There is only one plant, so a run has nothing to choose. The
          check before a run still wants exactly one switched on per customer and product.
        </>
      ),
    },
    sourcing_firm: {
      what: "The name of that plant.",
    },
  },
};
