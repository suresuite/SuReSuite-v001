// The platform's own build, except where the card's row comes from (row.ts).
import { mergeConfig } from "vite";
import base from "../../../../../vite.config";

export default (env: never) =>
  mergeConfig((base as (e: never) => object)(env), {
    plugins: [{
      name: "card-row", enforce: "pre",
      transform: (code: string, id: string) =>
        id.endsWith("chat/ProposalCard.tsx") ? code.replace('"@/hooks/useProposals"', '"/docs/research/aamas-2027-demo/video/pi/row"') : null,
    }],
  });
