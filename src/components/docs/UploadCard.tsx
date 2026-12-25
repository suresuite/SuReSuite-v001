// The summary card an input-table reference page opens with (WP 5.2a redesign).
//
// Left: how to get the file in. Right: what the upload makes of it. The steps
// are the ones on screen: the tab and the choice inside it come from
// `UPLOAD_ROUTES`, which `uploadRoute.test.ts` reads back out of the upload
// panel. What a row is, what makes two rows the same and who may upload come
// from the contract. The template is the panel's own file.
// The card adds no fact a body could contradict; it moves these to the top of
// the page, where "how do I upload my BOM?" is asked.

import type { ReactNode } from "react";
import { Link } from "react-router-dom";
import { Download } from "lucide-react";
import { cn } from "@/lib/utils";
import { TEMPLATE_BTN } from "@/components/admin/adminUi";
import { DocLink, Prose, Term } from "@/components/docs/prose";
import { DIRECT_UPLOADS, refTable, rowKey, UPLOAD_ROUTES, uploadAssetFor } from "@/components/docs/tableFacts";

const B = ({ children }: { children: ReactNode }) => <strong className="font-semibold">{children}</strong>;

export function UploadCard({ table: name }: { table: string }) {
  const t = refTable(name);
  const asset = uploadAssetFor(t);
  if (!asset) return null;
  const route = UPLOAD_ROUTES[asset.id] ?? null;
  const direct = DIRECT_UPLOADS[t.table];
  // The two deep-tier files share one tab and one button.
  const paired = asset.id === "network_nodes" || asset.id === "network_edges";
  const { key } = rowKey(t);
  const serverSet = t.ingestDataset?.serverSet ?? ["project_id", "plant_name"];
  const fileKey = key.filter((k) => !serverSet.includes(k));

  const steps: ReactNode[] = route
    ? [
        <>
          Open <Link to="/project-manager" className="docs-link">Project Manager</Link>. Click your
          project to select it, then click <B>Upload</B> on its card.
        </>,
        route.choose ? (
          <>
            Choose the <B>{route.tab}</B> tab, then <B>{route.choose}</B>.
          </>
        ) : (
          <>
            Choose the <B>{route.tab}</B> tab.
          </>
        ),
        ...(paired
          ? [
              <>
                Choose both files, the nodes and the edges, then click <B>Upload Network Data</B>.
                The rows are written at once: there is no review.
              </>,
            ]
          : direct
            ? [
                <>
                  Choose your file and click the green <B>Upload</B> button. The rows are written at
                  once: there is no review.
                </>,
              ]
            : [
                <>
                  Choose your file, look at the preview, and click the green <B>Upload</B> button.
                </>,
                <>
                  Read the review, then click <B>Promote N rows</B>. Nothing changes in your project
                  before that.
                </>,
              ]),
      ]
    : [];

  const facts: [string, ReactNode][] = [
    ["One row is", <Prose text={t.grain} />],
    ...(fileKey.length
      ? ([
          [
            "Two rows are the same when",
            <>
              {fileKey.map((k, i) => (
                <span key={k}>
                  {i > 0 && (i === fileKey.length - 1 ? " and " : ", ")}
                  <Term>{k}</Term>
                </span>
              ))}{" "}
              {fileKey.length === 1 ? "matches" : "match"}
            </>,
          ],
        ] as [string, ReactNode][])
      : []),
    [
      "Uploading again",
      direct ? (
        <Prose text={direct.again} />
      ) : (
        "Updates the rows that match and adds the new ones. Rows missing from the file stay as they are."
      ),
    ],
    [
      "Who may upload it",
      direct ? (
        "The project's owner, or an app admin of its organization"
      ) : (
        <>
          Anyone with the project role <Term>{t.governance?.minProjectRole ?? "editor"}</Term> or higher.{" "}
          <DocLink to="who-can-see-your-data">Who can see your data</DocLink>
        </>
      ),
    ],
  ];

  return (
    <section
      aria-label="Upload this file"
      className="grid grid-cols-1 overflow-hidden rounded-lg border border-border md:grid-cols-[minmax(0,1.3fr)_minmax(0,1fr)]"
    >
      <div className="space-y-3.5 p-4 md:p-5">
        <div className="text-[14px] font-semibold text-foreground">
          {route ? "Upload this file" : "There is no upload tab for this file"}
        </div>
        {route ? (
          <ol className="space-y-2">
            {steps.map((s, i) => (
              <li key={i} className="grid grid-cols-[18px_minmax(0,1fr)] gap-2 text-[13.5px] leading-[1.55] text-foreground">
                <span className="font-mono text-[12px] font-semibold tabular-nums text-gray-600">{i + 1}</span>
                <span>{s}</span>
              </li>
            ))}
          </ol>
        ) : (
          <p className="text-[13.5px] leading-[1.55] text-foreground">
            The upload panel in Project Manager offers no tab for it today. This page says what to do
            instead.
          </p>
        )}
        {asset.templateFile ? (
          <a
            href={asset.templateFile}
            download
            className={cn(
              "inline-flex h-11 items-center gap-2 rounded-md px-3.5 text-[13px] font-medium text-[#171717] md:h-9",
              TEMPLATE_BTN,
            )}
          >
            <Download className="h-4 w-4" aria-hidden />
            Download template
          </a>
        ) : (
          <p className="text-[13px] text-gray-600">
            There is no template: you start from your project's own list. See{" "}
            <a href="#template" className="docs-link">Get the file</a>.
          </p>
        )}
      </div>
      <dl className="divide-y divide-border border-t border-border bg-muted/50 md:border-l md:border-t-0">
        {facts.map(([k, v]) => (
          <div key={k} className="px-4 py-2.5">
            <dt className="docs-kicker">{k}</dt>
            <dd className="mt-0.5 text-[13px] leading-[1.5] text-foreground">{v}</dd>
          </div>
        ))}
      </dl>
    </section>
  );
}
