// What each line of an inspection run says, in a planner's words.
//
// WHICH lines exist and what the charts and the workbook call them is read from the
// engine and the explorer (`ITEM_SERIES`, generated). This file only explains them.
// `itemText.test.ts` fails when a line has no text here, or a text here no line.

export interface ItemLineGroup {
  title: string;
  keys: string[];
}

export const ITEM_LINE_GROUPS: ItemLineGroup[] = [
  { title: "A material", keys: ["on_hand", "in_transit", "orders"] },
  { title: "A material planned with MRP", keys: ["mrp_need", "mrp_on_hand", "mrp_on_the_way", "mrp_net"] },
  { title: "A finished good", keys: ["demand", "production", "fulfillment", "backlog", "lost_units", "fg_on_hand", "fg_target"] },
  { title: "The production plan of a finished good", keys: ["projected_demand", "requirement", "planned", "make_to_stock"] },
];

export const ITEM_LINE_TEXT: Record<string, string> = {
  on_hand: "Stock at the end of the week, after that week's arrivals.",
  in_transit:
    "On the road at the end of the week. It counts what the supplier has shipped. An order that still waits at a full supplier is not in it, and goods that take only one week never show up.",
  orders: "What was ordered that week, already raised to the minimum order quantity.",
  mrp_need: "What production will need until an order placed now can arrive.",
  mrp_on_hand: "The stock that MRP counts on, after that week's production.",
  mrp_on_the_way: "What is ordered and has not arrived.",
  mrp_net: "The need plus the safety stock, less the two lines before. Above 0, MRP orders this quantity.",
  demand: "What the customers ordered that week.",
  production: "What the plant started to build.",
  fulfillment: "What was delivered, including orders from earlier weeks.",
  backlog: "Orders still open at the end of the week.",
  lost_units: "Orders that were given up.",
  fg_on_hand: "Finished stock at the end of the week.",
  fg_target: "The finished stock the plan wants to have next week.",
  projected_demand: "The orders the plan expected.",
  requirement: "What production had to cover: expected orders, missing finished stock and open orders.",
  planned:
    "What the plan asked the plant to build, within its capacity. Lower than the requirement: capacity was missing. Higher than production: a material was missing.",
  make_to_stock: "1 for a product made to stock, 0 for one made to order. The same in every week.",
};
