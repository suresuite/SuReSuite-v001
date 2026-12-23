import { Building2, Coins, Compass, Factory, Handshake, Network, ShieldAlert, ShoppingCart, Truck, type LucideIcon } from "lucide-react";
import type { AgentIcon } from "@/lib/sim/towerAgents";

/** One line icon per agent, the same wherever the agent appears. */
export const AGENT_ICONS: Record<AgentIcon, LucideIcon> = {
  compass: Compass, shield: ShieldAlert, network: Network, cart: ShoppingCart, factory: Factory,
  handshake: Handshake, coins: Coins, truck: Truck, building: Building2,
};
