// What a planner needs to know about each ordering rule and each policy of the engine.
//
// WHICH rules and policies exist, what they are called on screen and whether they are
// implemented come from the engine's registry (`registryPolicyTypes.ts`,
// `registryAccess.ts`). This file only says in plain words what each one does and where
// it is on screen.
//
// `policyText.test.ts` fails when a rule or a policy has no text here, when a text here
// has no rule or policy, and when an implemented policy does not say where it is set.

import type { ReactNode } from "react";
import { DocLink, Term } from "@/components/docs/prose";

export interface PolicyTypeText {
  /** "You ..." for the table that helps to choose. */
  chooseWhen: string;
  /** When it orders and how much. */
  orders: ReactNode;
  /** What to type, and what an empty cell means. */
  type: ReactNode;
  /** The mistake or the side effect to know about. */
  careful: ReactNode;
}

/** Keyed by the registry's type value. */
export const POLICY_TYPE_TEXT: Record<string, PolicyTypeText> = {
  min_max: {
    chooseWhen: "You look at the stock regularly and order when it gets low",
    orders: (
      <>
        Each week the run adds up what is in stock and what is on the way. If the sum is below{" "}
        <strong>s</strong>, it orders enough to get back to <strong>S</strong>.
      </>
    ),
    type: (
      <>
        Nothing, to begin with. While both cells are empty, the run works them out: s covers the lead time, S
        covers the lead time plus κ weeks, and the safety stock is added to both. For the boards that is s 100
        and S 300. With 28 days of safety stock, which is 400 boards, it is s 500 and S 700.
      </>
    ),
    careful: (
      <>
        A level you type is used exactly as typed. The safety stock is then not added to it. S must be larger
        than s, otherwise the run ignores the S you typed.
      </>
    ),
  },
  base_stock: {
    chooseWhen: "You order every week and replace what you used",
    orders: (
      <>
        Every week the run orders what is missing up to <strong>S</strong>, however little it is.
      </>
    ),
    type: <>Nothing, to begin with. An empty S is worked out in the same way as for Min-max.</>,
    careful: (
      <>
        With the same S it keeps more in stock than Min-max, because it never lets the stock run down first: 300
        boards on average in the example, instead of 150.
      </>
    ),
  },
  rop: {
    chooseWhen: "You always buy the same amount, such as a full pallet or container",
    orders: (
      <>
        When stock plus what is on the way falls below <strong>R</strong>, the run orders exactly{" "}
        <strong>Q</strong>, or the MOQ if that is larger. It does not fill up to a level.
      </>
    ),
    type: (
      <>
        <strong>Q</strong>, the size of one order. A red <strong>!</strong> stays in the cell until you type it.
        R may stay empty: it is worked out like s.
      </>
    ),
    careful: (
      <>
        The run sends at most one order a week. If Q is smaller than the weekly need, the material runs short
        for good, and no message says so: with Q 80 and a need of 100, the example delivers 80% on time without
        any disruption.
      </>
    ),
  },
  periodic_review: {
    chooseWhen: "You order on fixed dates, for example every second week",
    orders: (
      <>
        Every <strong>T</strong> weeks the run orders what is missing up to <strong>S</strong>. In between it
        orders nothing.
      </>
    ),
    type: (
      <>
        <strong>T</strong>, from 1 to 13 weeks. It starts at 1, which is the same as Base stock. S may stay
        empty.
      </>
    ),
    careful: (
      <>
        κ has to cover the time between two orders, so keep κ at least as large as T. With T 4 and κ 2 the
        example delivers 75% on time without any disruption, and no message says so.
      </>
    ),
  },
  mrp: {
    chooseWhen: "You buy for a production plan, or you know about peaks in advance",
    orders: (
      <>
        Every week the run looks at what the plant will build until a new order can arrive, and orders what the
        stock and the orders on the way do not cover.
      </>
    ),
    type: (
      <>
        Nothing. The cell says <Term>from the plan</Term>. Its only buffer is the column{" "}
        <strong>Safety stock</strong>.
      </>
    ),
    careful: (
      <>
        It keeps the least stock of the five. A supplier that fails without warning hurts sooner, unless you
        type a safety stock.
      </>
    ),
  },
};

export interface CatalogText {
  title: string;
  what: ReactNode;
  /** Where it is set on screen. Every implemented policy has one, a planned one has none. */
  where?: ReactNode;
  /** The engine can do it, and no screen offers it. */
  noControl?: true;
}

const lab = "Simulation Lab › 2 Recovery playbook › Response strategies";

/** Keyed by the registry's policy id. */
export const CATALOG_TEXT: Record<string, CatalogText> = {
  backup_supplier: {
    title: "Backup supplier",
    what:
      "When a supplier fails, buy from another one for a while. You pay the higher price only for the orders " +
      "that move. It does not help if another part of the same product has only one supplier and fails too.",
    where: <>{lab} › <strong>Backup supplier</strong></>,
  },
  proactive_multi_sourcing: {
    title: "Several suppliers all the time",
    what:
      "Split the orders for a material between suppliers in normal times. Nothing has to be switched on when one " +
      "of them fails. The higher price is paid all the time.",
    where: (
      <>
        Policies › 1 Supplier › <strong>Share</strong>. The column is on screen only after you have{" "}
        <DocLink to="supplier-stage#split">switched the split on</DocLink>.
      </>
    ),
  },
  capacity_reservation: {
    title: "Reserved supplier capacity",
    what: "Pay a standing fee for supplier capacity that you can call on in a crisis.",
  },
  early_warning_failover: {
    title: "Early warning",
    what: "Learn about a supplier's trouble some weeks earlier, and switch to another source sooner.",
    where: "On no screen. The engine can do it, but the application does not offer it.",
    noControl: true,
  },
  inventory_control: {
    title: "Ordering rule for materials",
    what: "When a material is ordered and how much. Every material has one of the five rules.",
    where: (
      <>
        Policies › 1 Supplier › <strong>Policy type</strong> and <strong>Replenishment</strong>. See{" "}
        <DocLink to="policy-types">Policy types</DocLink>.
      </>
    ),
  },
  lot_sizing: {
    title: "Production in batches",
    what: "Build several weeks' worth at once, because changing over a line costs time and money.",
  },
  safety_stock_materials: {
    title: "Safety stock for materials",
    what: "Keep some days of extra material for surprises.",
    where: (
      <>
        Policies › 1 Supplier › <strong>Safety stock</strong>. For a limited time only: {lab} ›{" "}
        <strong>Safety stock</strong>.
      </>
    ),
  },
  fg_safety_stock: {
    title: "Extra buffer of finished goods",
    what:
      "An extra stock of finished products on top of the FG policy. New projects do not have it; set the stock " +
      "under FG policy instead.",
    where: (
      <>
        No control. If an old policy version still holds it, Policies › 2 Focal plant shows a notice with{" "}
        <strong>Remove buffer</strong>.
      </>
    ),
    noControl: true,
  },
  short_term_capacity: {
    title: "Overtime",
    what:
      "The plant works longer for a while and pays extra for it. It helps only when the plant itself is the " +
      "limit, not when parts are missing.",
    where: <>{lab} › <strong>Overtime production</strong></>,
  },
  standing_capacity_reserve: {
    title: "Permanent spare capacity",
    what: "Keep more production capacity than you need, all the time.",
  },
  process_flexibility: {
    title: "Lines that make several products",
    what: "Decide which line can make which product, so that work can move when one line stops.",
  },
  alternative_bom: {
    title: "Replacement parts",
    what: "Use a tested replacement when a part cannot be bought.",
  },
  material_allocation: {
    title: "Material reallocation",
    what: "When several products need the same scarce part, give it to the products that earn the most.",
    where: <>{lab} › <strong>Material reallocation</strong></>,
  },
  repurposing: {
    title: "Converting a line",
    what: "Convert a production line to another product in the middle of a crisis.",
  },
  multimodal_lane_portfolio: {
    title: "Several routes",
    what: "Keep a second route or means of transport ready for each supplier.",
  },
  expedited_shipments: {
    title: "Expedite shipments",
    what:
      "Pay more to speed up goods that are already on the way. It cannot bring what the supplier never sent.",
    where: <>{lab} › <strong>Expedite shipments</strong></>,
  },
  mode_shift: {
    title: "Faster transport for new orders",
    what: "Send new orders by a faster route, for example by air instead of by sea.",
  },
  leadtime_hedging: {
    title: "Ordering earlier than needed",
    what: "Order critical materials some weeks earlier than the rule asks for.",
  },
  unmet_demand_handling: {
    title: "Backorders and lost sales",
    what: "What happens to an order you cannot deliver in its week: the customer waits, or the sale is lost.",
    where: (
      <>
        Policies › 3 Customer › <strong>Backorder</strong>, <strong>Max backorder</strong> and{" "}
        <strong>Backorder cost</strong>
      </>
    ),
  },
  customer_allocation: {
    title: "Sharing what is short",
    what: "Which customer is served first when there is not enough for everyone.",
    where: (
      <>
        Policies › 3 Customer › the line <strong>Allocation</strong> above the grid, with the columns{" "}
        <strong>Priority</strong>, <strong>Price</strong> and <strong>Service target</strong>. The line needs at
        least two customers.
      </>
    ),
  },
  demand_shaping: {
    title: "Moving demand",
    what: "Offer customers a replacement product or a later date while supply is short.",
  },
  forward_visibility: {
    title: "Orders that customers commit in advance",
    what: "Size the stock for orders that customers have already placed for the coming weeks.",
    where: "On no screen. The engine can do it, but the application does not offer it.",
    noControl: true,
  },
  recovery_playbook: {
    title: "Responses in sequence",
    what:
      "Start one response after another, each when its condition is met and while the budget lasts. The Recovery " +
      "playbook of the Simulation Lab is something simpler: a set of responses you switch on together.",
  },
  coordinated_planning: {
    title: "Coordinating agents",
    what:
      "Several planning agents plan again at fixed intervals and share what they know: about risks, supply, " +
      "customers and costs.",
    where: (
      <>
        Simulation Lab › 2 Recovery playbook › <strong>Coordinating agents</strong>;{" "}
        <DocLink to="control-tower">Control Tower</DocLink> explains them
      </>
    ),
  },
};
