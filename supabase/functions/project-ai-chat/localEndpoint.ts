// Sovereign inference (ai-agents.md §25): where a self-hosted rung's traffic goes.
//
// Four modules call a model: the chat dispatcher (providers.ts), the intent
// router, the rolling conversation summary and the cartographer's extraction
// sub-call. Each picks a provider dialect on its own, and the three secondary
// ones used to share one shape — "Gemini, else OpenAI, otherwise DeepSeek" — so
// a self-hosted rung, added only to the dispatcher, would have sent its
// classification prompt, its conversation and its documents to api.deepseek.com
// whenever a DeepSeek key was configured. The exact leak §25 exists to prevent.
//
// Every one of them now asks THIS module where a local rung's traffic goes, and
// gets the partner's own server or nothing. There is no path from a local rung
// to a hosted provider.
//
// Dependency-free on purpose: router.ts and summaries.ts stay free of the
// provider module so they remain testable in isolation, and they need this too.

import { cleanEnv } from "../_shared/env.ts";

/** The stable slot ids and the variable naming the model each one serves. */
export const LOCAL_SLOT_ENV: Record<string, string> = {
  "local-small": "LOCAL_MODEL_SMALL",
  "local-mid": "LOCAL_MODEL_MID",
  "local-large": "LOCAL_MODEL_LARGE",
};

export interface LocalEndpoint {
  baseUrl: string;
  key: string;
  apiModel: string;
}

/** The partner's server and the model a local rung serves — or null when
 * either is not configured. Callers treat null as "no model available",
 * NEVER as a reason to try another provider. */
export function localEndpoint(model: { id?: string; apiModel?: string }): LocalEndpoint | null {
  const baseUrl = cleanEnv("LOCAL_MODEL_BASE_URL");
  const slot = model.id ? LOCAL_SLOT_ENV[model.id] : undefined;
  const apiModel = model.apiModel || (slot ? cleanEnv(slot) : undefined);
  if (!baseUrl || !apiModel) return null;
  return {
    baseUrl: baseUrl.replace(/\/+$/, ""),
    // Most local servers authenticate nothing; a placeholder keeps the
    // Authorization header well-formed.
    key: cleanEnv("LOCAL_MODEL_API_KEY") || "local",
    apiModel,
  };
}
