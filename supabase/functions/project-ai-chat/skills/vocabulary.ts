// The vocabulary table (ai-agents.md section 30.3-5; closes section 30.1 F3, F4).
//
// WHY ONE TABLE. Understanding a risk question is a parse, not a judgement
// (section 20.8), and until Phase D the words that parse it lived in three
// files: the what-if loop's disruption and question words, the mitigation
// skill's response words and the sensitivity skill's sweep words. F3 is what
// that cost: "is down" was in none of them, so the what-if skill's own
// published example was not a what-if. Every wording a recogniser reads is
// now a row of VOCABULARY below, and each recogniser's regular expression is
// BUILT from its rows - one place a wording is added, and the paraphrase
// suite (eval/language_test.ts, fixtures/decision/paraphrases.jsonl) is where
// it is proved.
//
// THE RULES THIS TABLE KEEPS
//   1. Conservative. A sentence is a disruption ask only with a disruption
//      word AND a target shape (parseWhatIf). A wording that is also ordinary
//      English ("down", "out", "closed") is listed in a form that needs its
//      verb, and the senses that are not disruptions are listed under
//      `notDisruption` and removed before the test.
//   2. The classifier stays the tie-break. A message no recogniser claims
//      goes to the router as before; nothing here calls a model.
//   3. Never a KPI key no run can carry. A KPI row's key is one the skills
//      order by (common.ts KPI_ORDER) or the engine exports (registry
//      `kpis`); `also` names the spelling the engine's run rows use when it
//      differs, so a caller resolves the asked KPI against what the runs
//      actually hold (kpiInRuns) and SAYS when it read another key (T2).
//
// Every entry is a regular-expression source, case-insensitive. Entries are
// joined as alternatives inside one word-bounded group, so an entry must
// begin and end on a word character.

import { fmt, LOWER_IS_BETTER } from "./common.ts";

/** How a KPI's value is stored in a run row - which decides whether a stated
 * percentage can be converted (parseGoal's unit rule). */
export type KpiUnit = "fraction" | "weeks" | "absolute";

export interface KpiRow {
  /** The key the skills read the KPI by. */
  key: string;
  /** How the KPI is printed. */
  label: string;
  unit: KpiUnit;
  /** The same question as the engine's run rows spell it, when the engine
   * reports the measure under another key. Each has its OWN label: a figure
   * read from that key is printed under that name, never relabelled (T1). */
  also?: ReadonlyArray<{ key: string; label: string }>;
  words: readonly string[];
}

export const VOCABULARY = {
  // ── a disruption of a supplier or the plant ───────────────────────────────
  disruption: {
    /** A disruption wherever it stands in the sentence. The first sixteen are
     * the section 20.8 list, unchanged; the rest are section 30.1 F3. */
    words: [
      "disrupt\\w*",
      "outages?",
      "shut\\s*downs?",
      "shuts?\\s+down",
      "goes\\s+down",
      "go\\s+down",
      "down\\s+for",
      "offline",
      "fail(?:s|ed|ure)?",
      "stops?\\s+(?:supplying|shipping|delivering)",
      "strikes?",
      "closures?",
      "closed",
      "capacity\\s+(?:cut|reduction|drop|loss)",
      "cuts?\\s+capacity",
      "loses?\\s+capacity",
      // "is down", "are both down", "will be down" - the state, with its verb.
      "(?:is|are|was|were|be|been|being|stays?|remains?)\\s+(?:(?:both|all|still|now|completely|totally|fully)\\s+)?down",
      "(?:went|going|gone)\\s+down",
      // "S1 down 4 weeks", "S1 down from week 22", "S1 down weeks 22-25".
      "down\\s+(?:\\d+|(?:(?:from|in|at|until|till)\\s+)?(?:weeks?|wks?|w)\\s*\\d+)",
      // "is out for 4 weeks", "out for a month", "out of action".
      "(?:is|are|was|were|be|been|being|goes|went)\\s+(?:(?:both|all|still)\\s+)?out\\s+(?:for|from|until)",
      "out\\s+for\\s+\\S+\\s+(?:weeks?|wks?|days?|months?)",
      "out\\s+of\\s+(?:action|service|operation|commission)",
      "unavailable",
      "unavailability",
      "not\\s+available",
      // "can't deliver", "cannot supply", "is unable to ship".
      "(?:can['\\u2019]?t|cannot|can\\s+not|could\\s+not|couldn['\\u2019]?t|won['\\u2019]?t|will\\s+not|unable\\s+to|not\\s+able\\s+to|fails?\\s+to)\\s+(?:deliver|supply|ship|produce)",
      "halt(?:s|ed)?\\s+(?:all\\s+)?(?:deliver\\w*|shipments?|shipping|supply|production)",
      "stop(?:s|ped)?\\s+(?:all\\s+)?(?:deliver\\w*|shipments?|production|producing)",
      "(?:goes|go|went|going|gone)\\s+dark",
      "closes?\\s+(?:for|from|down)",
      // capacity: "capacity drops by 30%", "loses 40% of capacity", "at half
      // capacity", "drops to 60% capacity".
      "capacity\\s+(?:(?:is|was|gets?)\\s+)?(?:cuts?|reduced|halved|drops?|dropped|falls?|fell|down)",
      "los(?:es?|ing|t)\\s+(?:half|\\d{1,3}(?=\\s*%))",
      "half\\s+(?:of\\s+)?(?:(?:its|their|the)\\s+)?capacity",
      "(?:at|to)\\s+\\d{1,3}\\s*%\\s*(?:of\\s+)?(?:(?:its|their|normal)\\s+)?capacity",
      "reduced\\s+capacity",
      // "if S-FAST have problem 2 weeks from week 30", "S1 has a supply
      // problem", "has problems in week 30" - the supplier HAS a problem. Not
      // a problem WITH or IN something that is not supply ("has a problem
      // with the invoice", "with its data", "in the report"); a problem with
      // its deliveries, supply or production is one (the next row).
      "(?:has|have|had|having|gets?|got)\\s+(?:(?:a|an|some|big|serious|major|severe)\\s+)*(?:(?:supply|delivery|production)\\s+)?problems?(?!\\s+(?:with|of|about|paying|finding|understanding|reading|loading)\\b|\\s+(?:in|on|for)\\s+(?!(?:weeks?|wks?|days?|months?)\\b|w?\\d))",
      "problems?\\s+(?:with|in)\\s+(?:(?:its|their|the|his|her)\\s+)?(?:deliver\\w*|supply|supplying|production|producing|shipping|shipments?)",
    ],
    /** Senses of the words above that are NOT a disruption of a supplier or
     * the plant. Removed from the sentence before `words` is tested, so a
     * near-miss stays unclaimed (suite L, near_miss rows). */
    notDisruption: [
      // A measure going down is not a node going down - also when the node it
      // belongs to stands between them: "the price OF S1 goes down", "demand
      // AT S1 is down 20%", "the cost of S1 parts went down". One name and
      // at most one more word, so "the price of steel rises and S1 goes down"
      // keeps its outage.
      "(?:prices?|costs?|demand|sales|revenue|orders?|volumes?|ratings?|scores?|quality|performance|otif|fill\\s+rate|service\\s+level|lead[-\\s]?times?|inventory|stock|output|headcount|margins?|profit|spend|forecast)(?:\\s+(?:of|at|for|from|to|with|on|in)\\s+(?:(?:the|our|their|its|supplier)\\s+)?[\\w&.'\\u2019-]+(?:\\s+[a-z]+)?)?\\s+(?:is|are|was|were|goes|go|went|going|has\\s+gone|have\\s+gone)\\s+down",
      // "down to" says what remains ("down to two suppliers", "down to one
      // shift") - except "down to 60% capacity", which is a capacity statement.
      "down\\s+to\\b(?!\\s+\\d{1,3}\\s*%)",
      "down\\s+payments?",
      // A noun ABOUT disruptions: "the outage report", "the failure rate".
      "(?:outage|disruption|downtime|failure|closure|strike)\\s+(?:reports?|logs?|history|alerts?|notices?|risks?|scores?|schedules?|playbooks?|strateg\\w+|analysis|records?|rates?|modes?|plans?|prices?)",
      // Things that fail or close and are not nodes.
      "fail(?:s|ed)?\\s+(?:its|the|an?|their|our|his|her)\\s+(?:audit|inspection|test|review|check|certification|assessment|qualification)",
      "failed\\s+(?:import|upload|export|runs?|jobs?|login|sync|validation|checks?|requests?|tests?)",
      "(?:pos?|purchase\\s+orders?|orders?|tickets?|cases?|deals?|contracts?|invoices?|books?|scenarios?|issues?|tasks?)\\s+(?:\\w+\\s+){0,3}?(?:is|are|was|were|gets?|got|been)\\s+closed",
      "closed[-\\s]loop",
      "strike\\s+(?:a|an|the|up)\\b",
      "shuts?\\s*down\\s+(?:my|the|a|an|this|your)\\s+(?:laptop|computer|pc|browser|app|session|simulation|run|server|machine)",
    ],
    /** Wordings that state the FULL outage (the engine's lead-time delay).
     * Anything else with no share stated leaves the effect unstated, and the
     * reply names the default it took (T2). */
    fullOutage: [
      "outages?",
      "shut\\s*downs?",
      "shuts?\\s+down",
      "goes\\s+down",
      "go\\s+down",
      "offline",
      "fails?",
      "failure",
      "full(?:y)?\\s+down",
      "stops?\\s+(?:supplying|shipping|delivering)",
      "(?:is|are|was|were|be|been|being|stays?|remains?)\\s+(?:(?:both|all|still|now|completely|totally|fully)\\s+)?down",
      "(?:went|going|gone)\\s+down",
      "down\\s+(?:\\d+|(?:(?:from|in|at|until|till)\\s+)?(?:weeks?|wks?|w)\\s*\\d+)",
      "(?:is|are|was|were|be|been|being|goes|went)\\s+(?:(?:both|all|still)\\s+)?out\\s+(?:for|from|until)",
      "out\\s+for\\s+\\S+\\s+(?:weeks?|wks?|days?|months?)",
      "out\\s+of\\s+(?:action|service|operation|commission)",
      "unavailable",
      "not\\s+available",
      "(?:can['\\u2019]?t|cannot|can\\s+not|could\\s+not|couldn['\\u2019]?t|won['\\u2019]?t|will\\s+not|unable\\s+to|not\\s+able\\s+to|fails?\\s+to)\\s+(?:deliver|supply|ship|produce)",
      "halt(?:s|ed)?\\s+(?:all\\s+)?(?:deliver\\w*|shipments?|shipping|supply|production)",
      "stop(?:s|ped)?\\s+(?:all\\s+)?(?:deliver\\w*|shipments?|production|producing)",
      "(?:goes|go|went|going|gone)\\s+dark",
    ],
    /** A capacity reduction BY the captured share. */
    cutBy: [
      "\\b(\\d{1,3})\\s*%\\s*(?:of\\s+)?(?:capacity\\s*)?(?:cut|reduction|drop|loss|less|lower)",
      "\\b(?:cut|reduc\\w*|drop\\w*|lose|loses|losing|lost)\\s+(?:its\\s+|their\\s+)?(?:capacity\\s+)?(?:by\\s+)?(\\d{1,3})\\s*%",
      "\\bdown\\s+(?:by\\s+)?(\\d{1,3})\\s*%",
      // A share on the disruption word itself: "a 50% disruption", "disrupted
      // by 40%", "a disruption of 30%", "a 30 percent disruption". Unread,
      // the share became the full-outage default and the reply said no share
      // was given.
      "\\b(\\d{1,3})\\s*(?:%|per\\s?cent|pct)\\s*(?:capacity\\s+)?disrupt\\w*",
      "\\bdisrupt\\w*\\s+(?:(?:by|of)\\s+)?(\\d{1,3})\\s*(?:%|per\\s?cent\\b|pct\\b)",
    ],
    /** Running AT the captured share: a reduction by 100 minus it. */
    cutTo: [
      "\\b(?:at|to)\\s+(\\d{1,3})\\s*%\\s*(?:of\\s+)?(?:(?:its|their|normal)\\s+)?capacity",
    ],
    /** Half the capacity: a reduction by 50. */
    cutHalf: [
      "\\bhalf\\s+(?:of\\s+)?(?:(?:its|their|the)\\s+)?capacity\\b",
      "\\bcapacity\\s+(?:(?:is|was|gets?)\\s+)?halved\\b",
      "\\blos(?:es?|ing|t)\\s+half\\b",
    ],
  },

  // ── asking what a disruption would do ─────────────────────────────────────
  /** The first eleven are the section 20.8 list, unchanged. */
  question: [
    "what\\s+if",
    "what\\s+happens",
    "what\\s+would",
    "what\\s+will",
    "what'?s\\s+the\\s+(?:impact|effect)",
    "impact\\s+of",
    "effect\\s+of",
    "simulate",
    "stress[-\\s]?test",
    "run\\s+(?:a\\s+)?(?:scenario|simulation|what-?if)",
    "how\\s+(?:bad|much|would)",
    "what\\s+is\\s+the\\s+(?:impact|effect)",
    "(?:impact|effect)\\s+on",
    "what\\s+does",
    "how\\s+(?:does|do|will|did|can)\\s+[^?.!]{0,80}?\\b(?:affect|impact|hit|hurt|change|influence)",
    "consequences?\\s+of",
    "can\\s+we\\s+(?:survive|cope\\s+with|handle|absorb|withstand|ride\\s+out)",
    // The owner's demo sentence, 2026-12-04: "if there are a disruption with
    // supplier S-FAST at week 30, disruption last 2 weeks, what are impacts" -
    // the impact asked with neither "what if" nor "?". Present and future
    // only: "what WERE the impacts" asks about history, not for a run.
    "what(?:['\\u2019]?s|\\s+(?:is|are|will\\s+be|would\\s+be|could\\s+be|might\\s+be))\\s+(?:(?:the|its|their|our|any)\\s+)?(?:(?:likely|possible|expected|potential|overall|main|total)\\s+)?(?:impacts?|effects?|consequences?|implications?)",
    // "what happen", without the s, as a non-native speaker types it.
    "what\\s+happen",
    // "what impact if S-FAST stop delivery 2 weeks" - the impact with no verb.
    // Not "what impact DID the outage have" or "what effects HAVE we seen":
    // those ask about history.
    "what\\s+(?:(?:likely|possible|overall|total)\\s+)?(?:impacts?|effects?|consequences?)(?!\\s+(?:did|has|had|have|was|were)\\b)",
    // "S-FAST disruption week 30 for 2 weeks impact?", "..., impacts?" - the
    // impact asked as one noun before the question mark, after a statement.
    // Not in a sentence a question word opens ("what was the S1 outage
    // run's impact?", "did the scenario have an impact?", "is the outage
    // over? impact?"): that question is the ask - also after a greeting or a
    // filler word ("Hey, did ...", "so what was ...") or an earlier sentence
    // ("Thanks. Did ...").
    "(?<!(?:^|[.!?])\\s*(?:(?:so|ok|okay|hey|hi|hello|and|but|well|then|also|thanks|now|btw|please|oh|right)\\b[\\s,.!]*)*(?:did|does|do|is|are|was|were|has|have|had|what|which|who|how|why|when|where)\\b.*)(?:impacts?|effects?|consequences?)(?=\\s*\\?)",
  ],

  /** Markers that put the disruption in the PAST: the sentence asks about
   * history, not for a run, even in the present tense ("what is the impact
   * of the S-FAST outage last month"). A question with one of these is not
   * a what-if - it goes where the same question in the past tense goes
   * ("what were the impacts", section 30.5 L-N-50) - unless the past RECURS
   * or the sentence poses the case itself (`recurs`, `hypothetical`). */
  history: {
    markers: [
      // "last month", "last year's strike", "last Friday" - not "last 2 weeks"
      // (a duration), "the last week of the quarter" or "last week 30" (times
      // in a run).
      "last\\s+(?:week|weekend|month|year|quarter|night|monday|tuesday|wednesday|thursday|friday|saturday|sunday)(?!\\s+of\\b|\\s*#?\\s*\\d)",
      "yesterday",
      "ago",
      // "the disruption we had", "we've had" - not "what if we had a
      // disruption" or "suppose we had one", which pose a case.
      "(?<!\\b(?:if|suppose|supposing|imagine|assume|assuming|say|case)\\b[^,;.?!]*)we(?:['\\u2019]ve|\\s+have)?\\s+had",
      // "the disruption that happened" - not "what if a disruption happened"
      // (a case) or "what would have happened" (a counterfactual).
      "(?<!\\b(?:if|suppose|supposing|imagine|assume|assuming|say|case)\\b[^,;.?!]*|\\b(?:would|could|might|should|will|must)(?:\\s+have|['\\u2019]ve)\\s+)happened",
    ],
    /** The impact asked in the past tense: "what was the impact of the S1
     * outage". History even beside a case posed ("what if we had an outage
     * at S1 last month, what was the impact?"): the question is the ask. */
    pastQuestion: [
      "what\\s+(?:was|were)\\s+(?:(?:the|its|their|our|any)\\s+)?(?:(?:likely|overall|main|total|real|actual)\\s+)?(?:impacts?|effects?|consequences?|implications?)",
    ],
    /** A year before the current one, written as a date: "in 2025", "during
     * 2024", "the 2023 strike". Each source captures the year; it is history
     * only when that year is before the current one (asksAboutHistory). */
    years: [
      "\\b(?:in|during|since|back\\s+in)\\s+(?:(?:early|late|mid)[-\\s]*)?((?:19|20)\\d{2})\\b(?!\\s*(?:units?|pcs|pieces|parts|%))",
      "\\b((?:19|20)\\d{2})['\\u2019]?s?\\s+(?:outages?|disruptions?|strikes?|shut\\s*downs?|closures?|failures?|fires?|floods?)\\b",
    ],
    /** The past event happening AGAIN is a case to simulate, not history:
     * "what if last year's S1 outage happens again", "..., like last year",
     * "goes down like it did in 2024".
     * Not "run it again" or "tell me again", which repeat an answer. */
    recurs: [
      "(?<!\\b(?:run|rerun|tell|show|say|explain|ask|try|check)\\s+(?:(?:it|me|that|this|us)\\s+)?)again",
      "recur\\w*",
      "(?:like|as)\\s+(?:(?:it|they|we)\\s+did\\s+)?(?:last|in\\s+(?:19|20)\\d{2})",
    ],
    /** A sentence that POSES a case is not history, whatever past it names
     * (unless its impact is asked in the past tense, `pastQuestion`): the
     * past is the case's reference ("what if S1 is down 4 weeks,
     * like the outage we had last year") or a counterfactual ("what would
     * have happened if S1 had been down last year", "how would last year's
     * strike have affected fill rate"). The setup words (`questionSetup`:
     * suppose, imagine, assume, in case) count too. Not "how would you
     * describe" or "I would like to know", which ask about the event, and
     * not a bare opening "if" ("if S1 had an outage last month, impact?"). */
    hypothetical: [
      "what\\s+if",
      // "what happens (to fill rate) if ...", "what happen if ..."
      "what\\s+happens?\\b[^?.!]{0,60}?\\bif",
      "(?:what|how)\\s+(?:would|could|might)(?!\\s+you\\b)",
    ],
  },

  /** Words that SET UP a case rather than ask about it: "suppose S1 is down
   * for 4 weeks", "in case S1 has a disruption from week 30". On their own
   * they are the ask; with another question in the sentence ("in case S1
   * goes down, who is our backup contact?") that question is the ask, and
   * an impact question there claims it through its own row above. */
  questionSetup: [
    // "suppose S1 ...", not "I suppose the outage is over".
    "(?<!\\b(?:i|we|you|they|he|she)(?:['\\u2019](?:d|ll|re|m|ve)|\\s+(?:would|will|do|did|can|could|should|might|must|am|are|was|were|had|have))?\\s)suppos(?:e|ing)",
    "imagine",
    "let['\\u2019]?s\\s+say",
    // "assume S1 has a disruption", not "I assume / I'd assume / they're
    // assuming the outage is over".
    "(?<!\\b(?:i|we|you|they|he|she)(?:['\\u2019](?:d|ll|re|m|ve)|\\s+(?:would|will|do|did|can|could|should|might|must|am|are|was|were|had|have))?\\s)assum(?:e|ing)",
    // "in case S1 has a disruption", not "in case of an outage, who do we call".
    "in\\s+case(?!\\s+of\\b)",
  ],
  /** Another question in the same sentence: a person, a place or a reason,
   * or a yes/no question opening its own clause ("..., do we have a second
   * source?", "can we close the ticket", "is that right"). */
  otherQuestion: [
    "who|whom|whose|where|why",
    "(?<=(?:^|[,;:.!?])\\s*)(?:do|does|did|can|could|should|shall|is|are|was|were|have|has|may|must)\\s+(?:we|i|you|they|it|that|this|there|our|my|anyone|someone|somebody)",
  ],

  // ── what is disrupted ─────────────────────────────────────────────────────
  target: {
    /** Tokens that look like ids but are time words ("w22", "wk4", "d10"). */
    timeToken: "^(?:w|wk|wks|week|weeks|d|day|days|q|m|mo|month|months|h|hr|rep|reps)\\d+$",
    /** Words that follow "supplier" and are not its name ("supplier outage",
     * "supplier can't deliver"). SAFETY: a word taken as a name is resolved by
     * unique fragment, so "can" would disrupt the one supplier whose name
     * contains it. A word that is not a name belongs here. */
    notAName: [
      "outage", "disruption", "failure", "at", "in", "on", "for", "of", "is", "goes", "shut", "shuts", "with", "and",
      "the", "a", "an", "that", "which", "down",
      "can", "cannot", "could", "couldn", "will", "won", "would", "should", "may", "might", "must", "does", "do",
      "did", "has", "have", "had", "was", "were", "are", "be", "been", "being", "gets", "get", "got", "went", "go",
      "going", "gone", "stops", "stop", "stopped", "halts", "halt", "halted", "fails", "fail", "failed", "closes",
      "close", "closed", "loses", "lose", "lost", "drops", "drop", "dropped", "runs", "run", "becomes", "become",
      "suffers", "suffer", "experiences", "faces", "reports", "stays", "remains", "delivers", "deliver", "ships",
      "ship", "supplies", "supply", "not", "no", "unavailable", "unable", "offline", "out", "dark", "strike",
      "strikes", "bankrupt", "completely", "totally", "fully", "still", "both", "all", "only", "then", "just",
      "also", "suddenly", "capacity", "list", "lists", "base", "risk", "risks", "side", "data", "master", "table",
      "page", "name", "names", "id", "ids", "or", "to", "from", "by", "if", "when", "who", "whose", "what", "how",
      "why", "performance", "quality", "lead", "delivery", "deliveries", "price", "prices", "cost", "costs",
      "contract", "contracts", "relationship", "portfolio", "network", "selection", "count", "number", "we", "i",
      "you", "they", "it", "our", "my", "their", "its", "this", "these", "those", "there", "here", "named", "called",
      "parts", "part", "orders", "order", "spend", "file", "report", "reports", "scorecard", "audit",
      "problem", "problems",
      // Places a disruption happens AT, never a supplier, in any position of a
      // capitalised reading: "an outage at Port Hamburg", "at the Suez Canal".
      "port", "ports", "harbour", "harbor", "airport", "airports", "border", "borders", "customs", "canal", "strait",
      "terminal", "terminals",
    ],
    /** Common nouns that are not a supplier's name ON THEIR OWN ("a
     * disruption with Transport", "an outage at Logistics") but can be part
     * of one ("Acme Logistics", "Nordic Transport AB"): a one-word capitalised
     * reading is dropped, a longer one is kept and resolved as a name. */
    notANameAlone: [
      "transport", "transportation", "logistics", "freight", "trucking", "trucks", "carrier", "carriers", "rail",
      "railway", "road", "roads", "highway", "warehouse", "warehouses", "depot", "hub", "weather", "storm", "fire",
      "flood", "pandemic", "covid", "war", "energy", "electricity", "gas", "water", "labour", "labor", "staff",
      "workers",
    ],
    /** A capitalised word in subject position that is not a supplier's name
     * ("Demand is down", "What if ..."). Compared in lower case. */
    notASubject: [
      "what", "if", "suppose", "supposing", "assume", "imagine", "say", "simulate", "run", "show", "tell", "when",
      "and", "but", "so", "then", "we", "i", "it", "they", "he", "she", "you", "our", "my", "the", "this", "that",
      "these", "those", "there", "here", "how", "why", "which", "who", "can", "could", "would", "should", "will",
      "does", "do", "did", "is", "are", "was", "were", "please", "let", "lets", "ok", "okay", "hi", "hello", "now",
      "also", "demand", "sales", "revenue", "price", "prices", "cost", "costs", "inventory", "stock", "output",
      "production", "capacity", "volume", "volumes", "orders", "order", "supply", "quality", "service", "fill",
      "rate", "backlog", "otif", "profit", "ttr", "tts", "kpi", "kpis", "supplier", "suppliers", "plant", "factory",
      "customer", "customers", "material", "materials", "product", "products", "week", "weeks", "month", "months",
      "day", "days", "year", "today", "tomorrow", "yesterday", "monday", "tuesday", "wednesday", "thursday",
      "friday", "saturday", "sunday", "january", "february", "march", "april", "may", "june", "july", "august",
      "september", "october", "november", "december", "validated", "model", "lab", "simulation", "scenario",
      "baseline", "everything", "nothing", "something", "power", "internet", "system", "server", "site", "erp",
      "po", "bom", "moq", "sku", "everyone", "nobody", "production", "delivery", "deliveries", "shipping",
      // Holidays, beside the months and weekdays above: "an outage at
      // Christmas", "a strike at Easter", "Christmas Eve".
      "christmas", "xmas", "easter", "thanksgiving", "ramadan", "diwali", "halloween", "holiday",
      "holidays", "weekend", "weekends",
    ],
    /** Words between a named subject and its disruption word ("Bosch has an
     * outage", "Acme suffers a 3 week strike"). */
    betweenSubjectAndWord: [
      "is", "are", "was", "were", "will", "would", "be", "been", "has", "have", "had", "gets", "get", "got", "a",
      "an", "the", "its", "their", "just", "still", "also", "both", "all", "then", "now", "suddenly", "completely",
      "totally", "fully", "unexpectedly", "temporarily", "experiences", "suffers", "faces", "sees", "reports",
      "declares", "weeks", "week", "wks", "wk", "days", "day", "months", "month", "long",
    ],
    /** Words between a disruption word and the name it is ABOUT ("a
     * disruption with Bosch", "an outage at Acme Metals", "a disruption with
     * S-FAST"): the name follows, under the same notASubject / notAName
     * filter as a subject. */
    afterWord: ["with", "at", "of", "to", "on"],
  },

  // ── when, and for how long ────────────────────────────────────────────────
  timing: {
    /** "week", "wk", "w" before a number is a START ("week 22", "w22"). */
    weekWord: "weeks?|wks?|w",
    /** Joins the two ends of a range: "weeks 22-25", "week 22 to 25". */
    rangeJoin: "-|\\u2013|\\u2014|to|through|thru|until|till",
    /** A duration's unit, after the number ("4 weeks", "21 days"). */
    unit: "weeks?|wks?|days?|months?|fortnights?",
    /** Duration numbers written as words. */
    numberWords: {
      one: 1, two: 2, three: 3, four: 4, five: 5, six: 6, seven: 7, eight: 8, nine: 9, ten: 10, eleven: 11, twelve: 12,
    } as Record<string, number>,
    /** Words before "a week" / "a month" that make it a duration, not a date. */
    aUnitAfter: "for|lasting|lasts?|of|over|during",
  },

  // ── the KPI the question is about (section 30.1 F4) ───────────────────────
  // ORDER MATTERS ONLY FOR TIES: the KPI named FIRST in the sentence is the
  // ask; when two rows match at the same place the longer wording wins
  // ("peak backlog" over "backlog", "cost of resilience" over "cost").
  kpi: [
    { key: "fill_rate", label: "fill rate", unit: "fraction", words: ["fill[-\\s]?rates?", "order\\s+fill"] },
    {
      key: "service_level", label: "service level", unit: "fraction",
      // The engine reports service as the share of demand filled (its
      // fill_rate - the quantity service level). A run row with no
      // service_level figure is read on that one, and kpiInRuns says so; a
      // cycle service level (the chance of no stock-out) is NOT reported and
      // is never implied.
      also: [{ key: "fill_rate", label: "fill rate" }],
      words: ["service[-\\s]levels?", "levels?\\s+of\\s+service"],
    },
    {
      key: "otif", label: "OTIF", unit: "fraction",
      words: ["otif", "on[-\\s]time[,\\s]+(?:and\\s+)?in[-\\s]full"],
    },
    {
      key: "max_backlog", label: "peak backlog", unit: "absolute",
      words: ["(?:peak|max(?:imum)?|worst|highest)\\s+back[-\\s]?logs?", "back[-\\s]?log\\s+peak"],
    },
    {
      key: "backlog", label: "backlog", unit: "absolute",
      also: [{ key: "max_backlog", label: "peak backlog" }],
      words: ["back[-\\s]?logs?", "back[-\\s]?orders?"],
    },
    {
      key: "lost_sales", label: "lost sales", unit: "absolute",
      also: [{ key: "lost_sales_value", label: "lost sales value" }],
      words: ["lost\\s+(?:sales|revenue|turnover)(?:\\s+value)?", "sales\\s+(?:lost|loss)"],
    },
    {
      key: "cost_of_resilience", label: "cost of resilience", unit: "absolute",
      words: ["costs?\\s+of\\s+resilience", "resilience\\s+costs?"],
    },
    {
      key: "total_cost", label: "total cost", unit: "absolute",
      also: [{ key: "cost_of_resilience", label: "cost of resilience" }],
      // Not "lowest-cost", "cost-effective" or "cost cap": those are a goal
      // and a playbook's stated cap, not the cost KPI.
      words: [
        "(?:total|overall)\\s+costs?",
        "(?<!(?:lowest|least|low|stated|minimum)[-\\s])costs?(?![-\\s]effective|\\s+caps?\\b|\\s+of\\s+resilience)",
      ],
    },
    {
      key: "revenue", label: "revenue", unit: "absolute",
      words: ["revenues?", "turnover", "(?<!lost\\s)sales(?!\\s+(?:lost|loss|team|orders?|reps?))"],
    },
    { key: "profit", label: "profit", unit: "absolute", words: ["profits?", "profitability", "bottom\\s+line"] },
    {
      key: "ttr_weeks", label: "time to recover", unit: "weeks",
      words: [
        "time[-\\s]to[-\\s]recover(?:y)?",
        "recovery\\s+times?",
        "ttr",
        "how\\s+(?:long|fast|quickly|soon)\\s+(?:\\w+\\s+){0,6}?recover",
        "(?:fastest|quickest)\\s+recovery",
        "recover(?:s|y)?\\s+(?:the\\s+)?(?:fastest|quickest)",
      ],
    },
    {
      key: "tts_weeks", label: "time to survive", unit: "weeks",
      words: [
        "time[-\\s]to[-\\s]surviv(?:e|al)",
        "survival\\s+times?",
        "tts",
        "how\\s+long\\s+(?:\\w+\\s+){0,4}?(?:survive|last|hold\\s+out)",
      ],
    },
    {
      key: "capacity_utilization", label: "capacity utilization", unit: "fraction",
      words: ["(?:capacity\\s+)?utili[sz]ation"],
    },
  ] as readonly KpiRow[],

  // ── the goal (section 30.3-2: a target on the KPI, or cheapest) ───────────
  goal: {
    /** The KPI must be AT LEAST the number. Negated forms come first so "not
     * below" is not read as "below". */
    atLeast: [
      "(?:does\\s+not|doesn['\\u2019]?t|must\\s+not|should\\s+not|never|not)\\s+(?:(?:drop|fall|go|dip|be|get)\\s+)?(?:below|under)",
      "no\\s+less\\s+than",
      "at\\s+or\\s+above",
      "at\\s+least",
      "above",
      "over",
      "greater\\s+than",
      "more\\s+than",
      "higher\\s+than",
      "minimum(?:\\s+of)?",
      ">=",
      "\\u2265",
      ">",
    ],
    /** The KPI must be AT MOST the number. */
    atMost: [
      "(?:does\\s+not|doesn['\\u2019]?t|must\\s+not|should\\s+not|never|not)\\s+(?:(?:rise|go|climb|be|get)\\s+)?(?:above|over|exceed)",
      "no\\s+more\\s+than",
      "at\\s+or\\s+below",
      "at\\s+most",
      "below",
      "under",
      "less\\s+than",
      "lower\\s+than",
      "fewer\\s+than",
      "within",
      "up\\s+to",
      "maximum(?:\\s+of)?",
      "<=",
      "\\u2264",
      "<",
    ],
    /** Verbs that make "<KPI> at 95%" or "a 95% <KPI>" a target. */
    verbs: [
      "keep(?:s|ing)?", "maintain\\w*", "hold(?:s|ing)?", "hit", "reach\\w*", "achiev\\w*", "target\\w*", "ensur\\w*",
      "guarantee\\w*", "sustain\\w*", "secure", "need", "want", "requir\\w*",
    ],
    /** Verbs that set a ceiling whatever the KPI ("cap lost sales at 100k"). */
    ceilingVerbs: ["cap", "limit", "restrict"],
    /** No target: the cheapest strategy that measurably helps. */
    cheapest: [
      "cheapest",
      "least[-\\s]cost(?:ly)?",
      "low(?:est)?[-\\s]cost",
      "most\\s+cost[-\\s]effective",
      "least\\s+expensive",
      "most\\s+economical",
      "minimi[sz]e\\s+(?:the\\s+)?costs?",
      "(?:minimum|least)\\s+costs?",
    ],
  },

  // ── asking for a response (the decide skill, section 30.3-1) ──────────────
  decision: [
    "what\\s+(?:should|shall|do|can|could|must)\\s+(?:we|i)\\s+do",
    "what\\s+(?:would|do|can|could)\\s+you\\s+(?:recommend|suggest|advise|propose)",
    "what(?:['\\u2019]?s|\\s+is|\\s+are|\\s+would\\s+be)\\s+(?:the|our|your|my)\\s+(?:(?:best|right|recommended|next)\\s+)?(?:recommendations?|plan|options?|move|call|actions?|response|course\\s+of\\s+action|way\\s+to\\s+(?:respond|react|protect|handle|deal))",
    "what\\s+should\\s+(?:our|my|the)\\s+(?:response|plan|action|move)\\s+be",
    "what\\s+(?:actions?|steps?|measures?|countermeasures?)\\s+(?:should|can|do|would)\\s+(?:we|i)\\s+take",
    "(?:best|right|recommended)\\s+(?:action|response|move|option|course\\s+of\\s+action|strategy|mitigation|playbook|countermeasure)",
    "how\\s+(?:should|do|can|could|would|shall)\\s+(?:we|i)\\s+(?:best\\s+)?(?:respond|react|protect|prepare|handle|deal|cope|mitigate|recover|counter)",
    "(?:do|would|can|could)\\s+you\\s+recommend",
    "recommend\\s+(?:a|an|the|some|me|us)\\b",
    "recommendations?",
    "which\\s+(?:strategy|response|mitigation|playbook|option|action|countermeasure)\\s+(?:should|would|is|do|works|to)",
    "tell\\s+me\\s+what\\s+to\\s+do",
    "what\\s+to\\s+do\\s+about",
  ],

  // ── section 26 M2: asking how to mitigate (moved from skills/mitigation.ts) ─
  mitigation: [
    "mitigat\\w*",
    "recover(?:y|ies)?\\s+(?:option|plan|strateg\\w*|playbook\\w*)",
    "playbooks?",
    "reduce\\s+(?:the\\s+)?(?:impact|damage|effect)",
    "lessen\\s+the\\s+impact",
    "(?:best|which|cheapest|least[-\\s]cost(?:ly)?|most\\s+cost[-\\s]effective)\\s+(?:response|strategy|strategies|option|playbook|way\\s+to\\s+(?:respond|recover))",
    "how\\s+(?:do|can|should)\\s+(?:we|i)\\s+(?:respond|handle|protect|recover|mitigate|cope)",
    "what\\s+should\\s+(?:we|i)\\s+do\\s+about",
  ],
  /** Naming recovery responses side by side is a mitigation comparison even
   * without the word "mitigate": a comparing word, then a response. */
  responseCompare: {
    comparing: ["compare", "vs\\.?", "versus", "which", "best", "better"],
    responses: [
      "expedit\\w*",
      "backup\\s+supplier",
      "capacity\\s+surge",
      "safety\\s+buffer",
      "reallocat\\w*",
      "recovery\\s+(?:response|strateg\\w*|playbook\\w*)",
    ],
  },

  // ── section 26 M5: asking for a sweep (moved from skills/sensitivity.ts) ──
  sensitivity: [
    "sensitiv\\w*",
    "how\\s+much\\s+does\\s+it\\s+matter",
    "vary(?:ing)?\\s+the",
    "sweep",
    "what\\s+if\\s+it\\s+lasts?\\s+(?:longer|shorter)",
  ],
  /** Project DATA a sweep cannot vary yet (WP M.2b) - recognised to say so. */
  dataFactors: [
    "lead[-\\s]?times?", "demand", "cv", "variabilit\\w*", "safety\\s+stock", "reorder", "price", "cost", "moq",
    "holding",
  ],
  /** The disruption factor a sweep varies. */
  sweepFactor: {
    duration: ["duration", "long", "lasts?", "length"],
    magnitude: ["severity", "severe", "magnitude", "capacity", "how\\s+bad", "share", "percent", "%"],
    start: ["start", "when", "timing", "week\\s+it\\s+(?:hits|starts)"],
  },
} as const;

// ── builders ────────────────────────────────────────────────────────────────

/** One case-insensitive expression that matches any of the entries as a
 * whole wording. */
export function anyOf(entries: readonly string[], flags = "i"): RegExp {
  return new RegExp(`\\b(${entries.join("|")})\\b`, flags);
}

export const DISRUPTION_WORDS = anyOf(VOCABULARY.disruption.words);
export const QUESTION_WORDS = anyOf(VOCABULARY.question);
export const SETUP_WORDS = anyOf(VOCABULARY.questionSetup);
export const OTHER_QUESTION = anyOf(VOCABULARY.otherQuestion);
export const FULL_OUTAGE_WORDS = anyOf(VOCABULARY.disruption.fullOutage);
export const MITIGATION_WORDS = anyOf(VOCABULARY.mitigation);
export const RESPONSE_COMPARE = new RegExp(
  `\\b(${VOCABULARY.responseCompare.comparing.join("|")})\\b[\\s\\S]*\\b(${VOCABULARY.responseCompare.responses.join("|")})\\b`,
  "i",
);
export const SENSITIVITY_WORDS = anyOf(VOCABULARY.sensitivity);
export const DATA_FACTORS = anyOf(VOCABULARY.dataFactors);
export const SWEEP_FACTOR_WORDS = {
  duration: anyOf(VOCABULARY.sweepFactor.duration),
  magnitude: anyOf(VOCABULARY.sweepFactor.magnitude),
  start: anyOf(VOCABULARY.sweepFactor.start),
} as const;

/** The response words: "what should we do", "what do you recommend", "how
 * should we respond", "what is the plan". On their own they claim nothing -
 * the decide skill (section 30.3-1) needs a disruption as well. */
export const DECISION_WORDS = anyOf(VOCABULARY.decision);

const NOT_DISRUPTION = new RegExp(`\\b(?:${VOCABULARY.disruption.notDisruption.join("|")})`, "gi");

/** The sentence with every non-disruption sense blanked out. The blanks keep
 * the length, so an index into the result is an index into the sentence. */
export function withoutNonDisruptions(text: string): string {
  return text.replace(NOT_DISRUPTION, (m) => " ".repeat(m.length));
}

/** Does the sentence word a disruption of a node (and not one of the senses
 * `notDisruption` lists)? */
export function hasDisruptionWording(text: string): boolean {
  return DISRUPTION_WORDS.test(withoutNonDisruptions(text));
}

const HISTORY_MARKERS = anyOf(VOCABULARY.history.markers);
const HISTORY_RECURS = anyOf(VOCABULARY.history.recurs);
const HISTORY_PAST_QUESTION = anyOf(VOCABULARY.history.pastQuestion);
const HISTORY_HYPOTHETICAL = anyOf(VOCABULARY.history.hypothetical);
const HISTORY_YEARS = VOCABULARY.history.years.map((src) => new RegExp(src, "gi"));

/** Does the sentence put its disruption in the PAST (VOCABULARY.history)?
 * A year counts only when it is before `currentYear` - "in 2025" is history
 * in 2026, "in 2027" is a plan. A recurrence ("happens again") is never
 * history; a case posed ("what if", "suppose", "what would have happened")
 * is not either, unless the impact is asked in the past tense ("what was
 * the impact"). */
export function asksAboutHistory(text: string, currentYear: number = new Date().getUTCFullYear()): boolean {
  if (HISTORY_RECURS.test(text)) return false;
  if (HISTORY_PAST_QUESTION.test(text)) return true;
  if (HISTORY_HYPOTHETICAL.test(text) || SETUP_WORDS.test(text)) return false;
  if (HISTORY_MARKERS.test(text)) return true;
  return HISTORY_YEARS.some((re) => [...text.matchAll(re)].some((m) => Number(m[1]) < currentYear));
}

// ── parseKpi ────────────────────────────────────────────────────────────────

export interface KpiHit {
  /** The KPI's key (a row of VOCABULARY.kpi). */
  key: string;
  label: string;
  /** From common.ts LOWER_IS_BETTER - the one authority compareOnKpi reads. */
  lowerIsBetter: boolean;
  /** Every key a run row may carry this KPI under: its own first, then the
   * engine's spelling where that differs. See kpiInRuns. */
  runKeys: string[];
}

const KPI_MATCHERS = VOCABULARY.kpi.map((row) => ({ row, re: new RegExp(`\\b(?:${row.words.join("|")})\\b`, "i") }));

function hitOf(row: KpiRow): KpiHit {
  return {
    key: row.key,
    label: row.label,
    lowerIsBetter: LOWER_IS_BETTER.test(row.key),
    runKeys: [row.key, ...(row.also ?? []).map((a) => a.key)],
  };
}

function kpiRowIn(text: string): { row: KpiRow; index: number; length: number } | null {
  let best: { row: KpiRow; index: number; length: number } | null = null;
  for (const { row, re } of KPI_MATCHERS) {
    const m = re.exec(text);
    if (!m) continue;
    if (!best || m.index < best.index || (m.index === best.index && m[0].length > best.length)) {
      best = { row, index: m.index, length: m[0].length };
    }
  }
  return best;
}

/**
 * The KPI a question is about, or null when it names none (the caller then
 * takes the persona lens's default, section 30.3-3). When several are named,
 * the first one in the sentence is the ask.
 */
export function parseKpi(utterance: string): KpiHit | null {
  const found = kpiRowIn(String(utterance ?? "").slice(0, 2000));
  return found ? hitOf(found.row) : null;
}

/**
 * The KPI of a vocabulary key, for a caller that holds the key and not a
 * sentence - the persona lens's default KPI (section 30.3-3). null for a key
 * the table does not have, so a lens can never name a KPI nothing can read.
 */
export function kpiByKey(key: string): KpiHit | null {
  const row = (VOCABULARY.kpi as readonly KpiRow[]).find((r) => r.key === key);
  return row ? hitOf(row) : null;
}

/**
 * How a KPI key is PRINTED: its row's label; else the label a row gives that
 * spelling under `also` (a figure read from it is printed under its own name,
 * T1); else - a key the table does not know - the key in words, never the raw
 * key. Every evidence table names its KPIs through here (WP D.4).
 */
export function kpiLabel(key: string): string {
  const rows = VOCABULARY.kpi as readonly KpiRow[];
  const own = rows.find((r) => r.key === key);
  if (own) return own.label;
  for (const r of rows) {
    const a = (r.also ?? []).find((x) => x.key === key);
    if (a) return a.label;
  }
  return key.replace(/_+/g, " ").trim();
}

/** `kpiLabel` as a table heading or row name: first letter capitalised. */
export function kpiHeading(key: string): string {
  const l = kpiLabel(key);
  return l.charAt(0).toUpperCase() + l.slice(1);
}

/**
 * The key a set of runs ACTUALLY carries the asked KPI under. `carried` is
 * the KPI keys the runs hold. Returns the KPI's own key when the runs carry
 * it; else the engine's spelling of the same question with ITS label and
 * `substituted: true`, so the answer can say which measure it read (T2);
 * else null - the runs do not report it, and the caller names the KPI it
 * falls back to (section 30.3-2).
 */
export function kpiInRuns(
  hit: KpiHit,
  carried: Iterable<string>,
): { key: string; label: string; lowerIsBetter: boolean; substituted: boolean } | null {
  const have = new Set(carried);
  if (have.has(hit.key)) return { key: hit.key, label: hit.label, lowerIsBetter: hit.lowerIsBetter, substituted: false };
  const row = VOCABULARY.kpi.find((r) => r.key === hit.key);
  for (const also of row?.also ?? []) {
    if (have.has(also.key)) {
      return { key: also.key, label: also.label, lowerIsBetter: LOWER_IS_BETTER.test(also.key), substituted: true };
    }
  }
  return null;
}

// ── parseGoal ───────────────────────────────────────────────────────────────

export type Goal =
  | {
    kind: "target";
    /** A VOCABULARY.kpi key. */
    kpi: string;
    op: ">=" | "<=";
    /** In the unit the KPI is STORED in (see the unit rule below). */
    value: number;
    /** The target as it is printed, in the unit the user wrote it in. */
    text: string;
  }
  | { kind: "cheapest" };

const KPI_ANY = VOCABULARY.kpi.flatMap((r) => r.words).join("|");
const AT_LEAST = VOCABULARY.goal.atLeast.join("|");
const AT_MOST = VOCABULARY.goal.atMost.join("|");
const OP_ANY = `${AT_LEAST}|${AT_MOST}`;
const AT_LEAST_ONLY = new RegExp(`^(?:${AT_LEAST})$`, "i");
/** A number as a planner writes it: "95%", "0.9", "1,000", "50k", "1.5m",
 * "2 million", with an optional currency sign and an optional time unit. */
const NUMBER =
  "(?:[\\u20ac$\\u00a3]\\s*)?(\\d{1,3}(?:,\\d{3})+(?:\\.\\d+)?|\\d+(?:\\.\\d+)?|\\.\\d+)\\s*(%|(?:percent|pct|k|mn?|million|thousand|bn|billion)\\b)?(?:\\s*(weeks?|wks?|days?|months?)\\b)?";
/** Words that may stand between the KPI and its comparison ("fill rate
 * should stay above"): never a number, and never across a clause ("fill
 * rate IF S1 is down for under 3 weeks" bounds the disruption, not the KPI). */
const FILLER = "(?:\\s+(?!(?:if|when|while|because|and|but|then|after|during|for)\\b)[^\\d\\s,;.?!<>=\\u2264\\u2265]+){0,5}?";
const VERBS = VOCABULARY.goal.verbs.join("|");
const CEILING_VERBS = VOCABULARY.goal.ceilingVerbs.join("|");

interface TargetMatch {
  index: number;
  /** The whole matched phrase and where it ends, for the negation and
   * relative-limit reads below. */
  raw: string;
  end: number;
  kpiText: string;
  opText: string | null;
  verb: string | null;
  num: string;
  suffix: string;
  unit: string;
  /** The words between the KPI and the comparison (shape 0 only). */
  filler: string;
}

// The four shapes a stated target takes. Groups: see `read` in each row.
const TARGET_SHAPES: Array<{ re: RegExp; read: (m: RegExpExecArray) => Omit<TargetMatch, "index" | "raw" | "end"> }> = [
  // "fill rate should stay above 95%", "service level not below 0.9"
  {
    re: new RegExp(`\\b(${KPI_ANY})\\b(${FILLER})\\s*(${OP_ANY})\\s*${NUMBER}`, "i"),
    read: (m) => ({ kpiText: m[1], filler: m[2] ?? "", opText: m[3], verb: null, num: m[4], suffix: m[5] ?? "", unit: m[6] ?? "" }),
  },
  // "at least 95% fill rate", "no more than 300 units of backlog"
  {
    re: new RegExp(`(?:^|[^\\w])(${OP_ANY})\\s*${NUMBER}(?:\\s+(?:units?|pieces|pcs))?(?:\\s+of)?\\s+(?:(?:the|a|an|our)\\s+)?(${KPI_ANY})\\b`, "i"),
    read: (m) => ({ kpiText: m[5], filler: "", opText: m[1], verb: null, num: m[2], suffix: m[3] ?? "", unit: m[4] ?? "" }),
  },
  // "hold service level at 97%", "cap lost sales at 100k"
  {
    re: new RegExp(`\\b(${VERBS}|${CEILING_VERBS})\\b[^,;.?!]{0,40}?\\b(${KPI_ANY})\\s+(?:at|to|of|=)\\s*${NUMBER}`, "i"),
    read: (m) => ({ kpiText: m[2], filler: "", opText: null, verb: m[1], num: m[3], suffix: m[4] ?? "", unit: m[5] ?? "" }),
  },
  // "maintain a 95% fill rate", "target 95% service level"
  {
    re: new RegExp(`\\b(${VERBS}|${CEILING_VERBS})\\s+(?:(?:a|an|the)\\s+)?${NUMBER}\\s+(${KPI_ANY})\\b`, "i"),
    read: (m) => ({ kpiText: m[5], filler: "", opText: null, verb: m[1], num: m[2], suffix: m[3] ?? "", unit: m[4] ?? "" }),
  },
  // "minimum fill rate of 90%"
  {
    re: new RegExp(`\\b(min(?:imum)?)\\s+(${KPI_ANY})\\s+(?:of|is|at|=)\\s*${NUMBER}`, "i"),
    read: (m) => ({ kpiText: m[2], filler: "", opText: "minimum", verb: null, num: m[3], suffix: m[4] ?? "", unit: m[5] ?? "" }),
  },
];

/**
 * NEGATION (decision-DEC-1). A comparator says which side of N the KPI is
 * on; a negation that governs it flips that side. "below" alone is a
 * ceiling, but "can't let fill rate drop below 90%" is a FLOOR - reading it
 * as a ceiling made the rule say no response was needed while the stated
 * floor was breached. The negation can sit in two places the comparator
 * list cannot see:
 *
 *   - between the KPI and the comparator ("fill rate shouldn't drop below",
 *     "backlog must not be more than"): the shape-0 filler;
 *   - before the KPI, as a lead-in that negates the movement it introduces
 *     ("don't let <KPI> fall below", "prevent/avoid/stop <KPI> (from) going
 *     below", "keep <KPI> FROM falling below" - but "keep <KPI> below" is a
 *     plain ceiling, so "keep" negates only with "from").
 *
 * The negated comparators in goal.atLeast / goal.atMost already carry their
 * own negation inside opText, so a negation is counted here only where the
 * comparator did not consume it.
 */
const NEG_WORD = "(?:not|never|cannot|can['\\u2019]?t|won['\\u2019]?t|dont|doesnt|shouldnt|mustnt|isnt|wouldnt|couldnt|\\w+n['\\u2019]t)";
const NEG_IN_FILLER = new RegExp(`(?:^|\\s)${NEG_WORD}(?=\\s|$)`, "i");
const DETERMINER = "(?:(?:the|our|a|an|its|their|my|your)\\s+)?";
const NEG_LET_LEAD = new RegExp(`\\b${NEG_WORD}\\s+(?:let|allow|permit)\\s+${DETERMINER}$`, "i");
const PREVENT_LEAD = new RegExp(`\\b(?:prevent(?:s|ing)?|avoid(?:s|ing)?|stop(?:s|ping)?)\\s+${DETERMINER}$`, "i");
const KEEP_LEAD = new RegExp(`\\bkeep(?:s|ing)?\\s+${DETERMINER}$`, "i");
/**
 * A RELATIVE limit bounds how far the KPI may MOVE, not the level it must
 * stay at: "should not drop more than 5 points", "must not fall by more than
 * 5%". Reading "5 points" as the level 0.05 turned a limit on the change into
 * an absolute target nothing could miss. It is sent to unreadTarget instead,
 * so the answer says it could not use it (T2) rather than answer another
 * question. A movement verb is relative only before a QUANTITY comparator -
 * "drop below 90%" names a level, "drop more than 5%" names a distance.
 */
const MOVEMENT_BEFORE = /(?:^|\s)(?:drop(?:s|ped|ping)?|fall(?:s|ing|en)?|fell|declin\w*|decreas\w*|shrink\w*|slip(?:s|ped|ping)?|dip(?:s|ped|ping)?|sink\w*|rise[sn]?|rising|rose|increas\w*|grow\w*|climb\w*|jump\w*|worsen\w*|deteriorat\w*|degrad\w*)(?:\s+by)?\s*$/i;
const QUANTITY_OP = /^(?:more\s+than|greater\s+than|less\s+than|fewer\s+than|no\s+more\s+than|no\s+less\s+than|at\s+most|at\s+least|up\s+to|within)$/i;
const POINTS_AFTER = /^\s*(?:percentage\s+)?(?:points?|pts?|pp|bps|basis\s+points?)\b/i;

function negatedLeadIn(before: string, filler: string): boolean {
  if (NEG_LET_LEAD.test(before) || PREVENT_LEAD.test(before)) return true;
  return KEEP_LEAD.test(before) && /^\s*from\b/i.test(filler);
}

const MAGNITUDE: Record<string, number> = {
  k: 1e3, thousand: 1e3, m: 1e6, mn: 1e6, million: 1e6, bn: 1e9, billion: 1e9,
};
const CEILING_VERB = new RegExp(`^(?:${CEILING_VERBS})$`, "i");
const CHEAPEST = anyOf(VOCABULARY.goal.cheapest);
const GE = "≥";
const LE = "≤";

/**
 * THE UNIT RULE. A target's `value` is in the unit the run rows store the
 * KPI in, so the decision rule compares like with like:
 *
 *   - a KPI stored as a FRACTION (fill rate, service level, OTIF, capacity
 *     utilization - a run row holds 0.97, not 97): "95%" is 0.95; a bare
 *     number above 1 can only be a percentage, so "95" is 0.95; a bare number
 *     up to 1 is the fraction itself. Above 100% is not a target.
 *   - a KPI stored in WEEKS (time to recover, time to survive): the number
 *     is weeks, as written; days and months are not converted.
 *   - any other KPI is an ABSOLUTE number (units, currency): the number is
 *     taken as written, with "k"/"m"/"million" expanded. A PERCENTAGE IS
 *     NEVER CONVERTED for it - "backlog below 5%" has nothing to be 5% of,
 *     so it is not a target (see unreadTarget).
 *
 * `text` prints the target in the unit the user wrote it in.
 */
function readTarget(text: string): { goal: Goal | null; unread: string | null } | null {
  let first: TargetMatch | null = null;
  for (const shape of TARGET_SHAPES) {
    const m = shape.re.exec(text);
    if (m && (!first || m.index < first.index)) {
      first = { index: m.index, raw: m[0], end: m.index + m[0].length, ...shape.read(m) };
    }
  }
  if (!first) return null;
  const row = kpiRowIn(first.kpiText)?.row;
  if (!row) return null;
  const lower = LOWER_IS_BETTER.test(row.key);
  const stated0: ">=" | "<=" = first.opText !== null
    ? (AT_LEAST_ONLY.test(first.opText.trim()) ? ">=" : "<=")
    : first.verb !== null && CEILING_VERB.test(first.verb)
    ? "<="
    // "keep <KPI> at N": the KPI's own direction decides which side N bounds.
    : lower ? "<=" : ">=";
  // Only a comparator (shape 0) can be negated from outside it; a verb shape
  // ("keep X at N") has no side to flip.
  const negated = first.opText !== null && first.filler !== undefined && (
    NEG_IN_FILLER.test(first.filler) !== negatedLeadIn(text.slice(0, first.index), first.filler)
  );
  const op: ">=" | "<=" = negated ? (stated0 === ">=" ? "<=" : ">=") : stated0;
  const relative = POINTS_AFTER.test(text.slice(first.end)) ||
    (first.opText !== null && MOVEMENT_BEFORE.test(first.filler) && QUANTITY_OP.test(first.opText.trim()));
  if (relative) {
    return {
      goal: null,
      unread: `I could not use the limit "${first.raw.trim()}": it bounds how far ${row.label} may move, not the level it must stay at, so state that level instead.`,
    };
  }
  const n = Number(first.num.replace(/,/g, ""));
  if (!Number.isFinite(n)) return null;
  const suffix = first.suffix.toLowerCase();
  const pct = suffix === "%" || suffix === "percent" || suffix === "pct";
  const scale = MAGNITUDE[suffix] ?? null;
  const stated = `${row.label} ${op === ">=" ? "at least" : "at most"} ${first.num}${pct ? "%" : suffix ? ` ${suffix}` : ""}${first.unit ? ` ${first.unit}` : ""}`;
  const no = (why: string) => ({ goal: null, unread: `I could not use the target "${stated}": ${why}.` });
  const sym = op === ">=" ? GE : LE;

  if (row.unit === "fraction") {
    // "fill rate over 12 weeks" is a time window, not a bound on the fill rate.
    if (first.unit) return null;
    if (scale !== null) return no(`${row.label} is a share between 0% and 100%`);
    const asPct = pct || n > 1;
    const value = asPct ? n / 100 : n;
    if (!(value > 0 && value <= 1)) return no(`${row.label} is a share between 0% and 100%`);
    return { goal: { kind: "target", kpi: row.key, op, value, text: `${row.label} ${sym} ${asPct ? `${n}%` : String(n)}` }, unread: null };
  }
  if (row.unit === "weeks") {
    if (pct || scale !== null) return no(`${row.label} is measured in weeks`);
    if (first.unit && !/^(?:weeks?|wks?)$/i.test(first.unit)) return no(`${row.label} is measured in weeks, and I do not convert days or months`);
    if (!(n > 0)) return no(`${row.label} is measured in weeks`);
    return { goal: { kind: "target", kpi: row.key, op, value: n, text: `${row.label} ${sym} ${n} ${n === 1 ? "week" : "weeks"}` }, unread: null };
  }
  // "cost over 4 weeks" is a time window, not a bound on the cost.
  if (first.unit) return null;
  if (pct) return no(`${row.label} is stored as an absolute number, so a percentage has nothing to be a share of`);
  const value = n * (scale ?? 1);
  if (!(value >= 0)) return null;
  return { goal: { kind: "target", kpi: row.key, op, value, text: `${row.label} ${sym} ${value.toLocaleString("en-US")}` }, unread: null };
}

/**
 * The goal a question states: a target on a KPI ("keep service level above
 * 95%", "backlog under 500"), or "cheapest"; null when it states none. A
 * target beats "cheapest" - "the cheapest way to keep fill rate above 95%"
 * is the target, and the rule becomes cheapest that meets it (section 30.3-2).
 */
export function parseGoal(utterance: string): Goal | null {
  const text = String(utterance ?? "").slice(0, 2000);
  const target = readTarget(text);
  if (target) return target.goal;
  return CHEAPEST.test(text) ? { kind: "cheapest" } : null;
}

/**
 * A stated target as an ANSWER prints it: in the unit the run rows store the
 * KPI in, through the reply's own formatter - "service level ≥ 0.95" beside
 * arm figures printed 0.96 and 0.975, never "≥ 95%" beside them (section
 * 30.5 DF-15). `Goal.text` keeps the user's own wording for the assumptions.
 */
export function targetText(goal: Extract<Goal, { kind: "target" }>): string {
  const row = (VOCABULARY.kpi as readonly KpiRow[]).find((r) => r.key === goal.kpi);
  if (!row || row.unit !== "fraction") return goal.text;
  return `${row.label} ${goal.op === ">=" ? GE : LE} ${fmt(goal.value)}`;
}

/**
 * A target the user stated that parseGoal could not use, as one sentence for
 * the answer - so a target is never dropped silently (T2). null when no
 * target was stated or it was read.
 */
export function unreadTarget(utterance: string): string | null {
  return readTarget(String(utterance ?? "").slice(0, 2000))?.unread ?? null;
}
