// What the demo's review screenshots show (scripts/demo/review-harness): the
// proposals and tool tables these tests really produce, written out when
// DEMO_REVIEW_DUMP names a directory. Unset (CI, every normal run), nothing
// is written. The harness renders these files and nothing else, so a card in
// a screenshot is the record a test just asserted on.

export async function reviewDump(name: string, data: unknown): Promise<void> {
  const dir = Deno.env.get("DEMO_REVIEW_DUMP");
  if (!dir) return;
  await Deno.mkdir(dir, { recursive: true });
  await Deno.writeTextFile(`${dir}/${name}.json`, JSON.stringify(data, null, 2) + "\n");
}
