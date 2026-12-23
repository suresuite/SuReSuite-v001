// One judgement call for the control-tower study's LLM strategist
// (docs/demo/storyline.md §5b, scsim/scripts/control_tower_llm.py).
//
// The study is Python and the platform's LLM client is providers.ts, so the
// study's `--record-llm` runs this script once per call instead of carrying a
// second client: the request goes through `runChat`, the same function a chat
// turn uses, with the study's own system prompt and NO tools (the strategist
// chooses from a menu; it can read nothing and change nothing).
//
// Run by a person with a provider key, never by CI:
//   echo '{"model_id":null,"system":"...","user":"..."}' | \
//     deno run --allow-env --allow-net --allow-read record_study_decision.ts
// Prints {"model": {id, api_model, label, provider}, "reply": "..."}.
// The key is read from the environment by providers.ts and never printed.

import { DEFAULT_MODEL_ID, isKnownModelId, resolveModel, runChat } from "../providers.ts";

export interface StudyRequest { model_id?: string | null; system: string; user: string }

export function parseRequest(text: string): StudyRequest {
  const req = JSON.parse(text) as StudyRequest;
  if (typeof req.system !== "string" || !req.system.trim()) throw new Error("the request has no system prompt");
  if (typeof req.user !== "string" || !req.user.trim()) throw new Error("the request has no user message");
  if (req.model_id != null && !isKnownModelId(req.model_id)) {
    throw new Error(`"${req.model_id}" is not a model the platform knows`);
  }
  return req;
}

export async function recordDecision(req: StudyRequest): Promise<{ model: Record<string, string>; reply: string }> {
  const id = req.model_id ?? DEFAULT_MODEL_ID;
  const spec = resolveModel(id);
  const res = await runChat(id, req.user, [], null, null, { system: req.system, tools: [] });
  if (res.blocked) throw new Error("the provider blocked the request");
  return {
    model: { id: spec.id, api_model: spec.apiModel, label: res.model ?? spec.label, provider: spec.provider },
    reply: res.reply,
  };
}

if (import.meta.main) {
  const text = await new Response(Deno.stdin.readable).text();
  console.log(JSON.stringify(await recordDecision(parseRequest(text))));
}
