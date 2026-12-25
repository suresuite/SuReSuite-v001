// The data tiers in a reader's words. `data-model` and `all-tables` both sort
// by tier, so the words live here once; `tierText.test.ts` fails when the
// contract gains a tier without a title, or loses one that has a title.

export type TierText = { title: string; who: string };

export const TIER_TEXT: Record<string, TierText> = {
  "0": { title: "Tier 0: the files you sent", who: "The upload writes it. Nobody edits it." },
  "1": { title: "Tier 1: rows waiting for approval", who: "The upload writes it. Promote moves the rows on." },
  "2": { title: "Tier 2: the data of your project", who: "You fill it, by uploading files or typing values." },
  "3": {
    title: "Tier 3: what the application calculates",
    who: "The application fills it from tier 2. The Node List and the two deep-tier files are stored here too.",
  },
  "4": {
    title: "Tier 4: your decisions",
    who: "You and your colleagues fill most of it on Policies and in the Simulation Lab.",
  },
  "5": { title: "Tier 5: results", who: "A run fills it. Nobody edits it." },
  G: {
    title: "Tier G: people, rights and records",
    who: "Administrators fill it on the Admin pages, and the application itself.",
  },
  reference: {
    title: "Reference lists",
    who: "They are the same for every project. The operator and the application fill them.",
  },
};
