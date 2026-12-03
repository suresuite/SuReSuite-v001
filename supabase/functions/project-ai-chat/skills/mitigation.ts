// M2 Mitigation study (ai-agents.md §26.3). "How do I mitigate it?" /
// "which playbook is best for that outage?" — answered by SIMULATING each
// candidate response against the same disruption on the same random numbers,
// never by ranking playbooks on their stated targets.
//
// Since Phase D (section 30.3-1) this skill is a RECOGNISER: the comparison
// itself is the one decision procedure (skills/decision.ts), which the
// decide skill runs too. Mitigation is the narrower ask — it compares the
// strategies against the disruption with no recovery, and states the impact
// against the baseline when a baseline run already exists; it never spends a
// run on one (decide does). Arms: "No recovery" (the reference) + the
// project's recovery playbooks (system playbooks included, the source
// recommend_disruption_strategy reads), or only the ones the user names. A
// playbook arm runs the disruption with the playbook's config as the
// scenario's recovery overrides — exactly the Lab's design-of-experiments
// row (src/lib/sim/playbookFactor.ts::materializeDesignRow).

import type { Skill, SkillInput, SkillResult } from "./common.ts";
import { runDecision } from "./decision.ts";
import { disruptionSubject } from "./disruptionSubject.ts";
import { MITIGATION_WORDS, RESPONSE_COMPARE } from "./vocabulary.ts";

// The recognition words are rows of the one vocabulary table
// (skills/vocabulary.ts, ai-agents.md section 30.3-5): MITIGATION_WORDS and
// RESPONSE_COMPARE are built there, so a wording is added in one place.

export const mitigationSkill: Skill = {
  id: "mitigation",
  drafts: true,
  answersFailedRuns: true,
  describe: "compares recovery playbooks against a disruption by simulating each one on the same random numbers, and recommends the cheapest that measurably helps",
  example: "how do I mitigate an S001 outage in weeks 22–25?",
  recognize(input: SkillInput) {
    if (!MITIGATION_WORDS.test(input.utterance) && !RESPONSE_COMPARE.test(input.utterance)) return null;
    // The subject may be in an earlier message; resolved at run time so an
    // unresolvable one is ASKED about rather than falling through.
    return { subject: disruptionSubject(input) };
  },
  async run(ctx, match, input, opts): Promise<SkillResult> {
    const subject = (match as { subject: ReturnType<typeof disruptionSubject> }).subject;
    if (!subject) {
      return {
        reply: "Which disruption should I find mitigations for? For example: \"mitigate an S001 outage in weeks 22–25\".",
        parts: [], calls: [], outcome: "needs_disruption",
      };
    }
    return await runDecision(ctx, { skill: "mitigation", subject, baselineArm: false }, input, opts);
  },
};
