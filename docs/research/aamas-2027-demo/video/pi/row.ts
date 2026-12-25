// The one card of the clip, as its row stood: the film needs no sign-in and
// no database. "proposed" until the study is applied (film-pi.mjs says when).
import { useSyncExternalStore } from "react";
import row from "./card.json";

const none = async () => null;
const on = (f: () => void) => { window.addEventListener("card", f); return () => window.removeEventListener("card", f); };
export const useProposal = () => {
  const applied = useSyncExternalStore(on, () => document.documentElement.dataset.card === "applied");
  return {
    proposal: { ...row, status: applied ? "applied" : "proposed" }, loading: false, applying: false,
    refresh: none, approve: none, reject: none, retryApply: none, recordViewed: () => {},
  };
};
