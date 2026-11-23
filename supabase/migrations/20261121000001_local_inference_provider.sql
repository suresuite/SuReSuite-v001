-- Sovereign inference: the self-hosted provider and its three rungs.
--
-- euroFMX partners will not send supply chain data to a hosted AI provider, so
-- the platform must be able to run against a model on the partner's own
-- hardware. `providers.ts` reaches it over the OpenAI-compatible dialect it
-- already speaks for DeepSeek, so the only new surface is this registry entry.
--
-- WHY THREE SLOTS AND NOT THREE MODEL NAMES. The weights a partner runs differ
-- per partner and per GPU, and change as open-weight releases land. The slot is
-- the stable thing a grant, an `ai_models` row and a telemetry row can name;
-- which model a slot serves is deployment config (providers.ts LOCAL_SLOT_ENV:
-- LOCAL_MODEL_SMALL / _MID / _LARGE), resolved at dispatch and folded into the
-- run's model label so a measurement can still say which weights produced it.
--
-- COSTS ARE ZERO ON PURPOSE. These columns price a hosted API call. Running a
-- model on your own GPU has a real cost, but it is not a per-token one, and
-- writing a fabricated per-token figure here would put an invented number into
-- every usage ledger that reads this table (T1 — no number without a source).
-- The honest value is 0: this deployment is billed nothing per token.

INSERT INTO public.ai_providers (code, display_name) VALUES
  ('local', 'Self-hosted')
ON CONFLICT (code) DO NOTHING;

INSERT INTO public.ai_models (provider_id, code, display_name, input_cost_per_1k, output_cost_per_1k, max_context)
SELECT p.id, m.code, m.display_name, m.icp, m.ocp, m.ctx
FROM (VALUES
  ('local', 'local/local-small', 'Self-hosted (small)', 0.00, 0.00, 32768),
  ('local', 'local/local-mid',   'Self-hosted (mid)',   0.00, 0.00, 32768),
  ('local', 'local/local-large', 'Self-hosted (large)', 0.00, 0.00, 32768)
) AS m(provider_code, code, display_name, icp, ocp, ctx)
JOIN public.ai_providers p ON p.code = m.provider_code
ON CONFLICT (code) DO NOTHING;
